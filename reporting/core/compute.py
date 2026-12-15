"""Strict input boundary, domain pack compiler and deterministic reporting."""
import datetime as dt
import hashlib
import json
import re
from collections import Counter
from pathlib import Path


class Stop(ValueError):
    """Safe-to-print rejection. Never include untrusted values."""


def require(pred, message="Input violates the contract"):
    if not pred:
        raise Stop(message)


def canonical(obj):
    return json.dumps(obj, sort_keys=True, ensure_ascii=True, separators=(",", ":"))


def sha(data):
    return hashlib.sha256(data).hexdigest()


def read(path, limit=16_000_000):
    with Path(path).open("rb") as f:
        data = f.read(limit + 1)
    require(len(data) <= limit, "File exceeds size limit")
    return data


def parse(data):
    def unique(pairs):
        obj = dict(pairs)
        require(len(obj) == len(pairs), "Duplicate JSON key")
        return obj
    try:
        return json.loads(data.decode("utf8"), object_pairs_hook=unique)
    except (UnicodeError, json.JSONDecodeError, RecursionError):
        raise Stop("Invalid JSON") from None


def keys(obj, expected):
    require(type(obj) is dict and set(obj) == set(expected), "Missing or unexpected field")


def token(value, pattern=r"[a-z][a-z0-9_]{0,47}"):
    require(type(value) is str and re.fullmatch(pattern, value), "Invalid field format")
    return value


def period(value):
    return token(value, r"20[0-9]{2}-(?:0[1-9]|1[0-2])")


def snapshot(path, month, allow_vault=False):
    if allow_vault and Path(path).is_dir():
        from .vault import load_export
        obj, data = load_export(Path(path))
    else:
        data = read(path)
        obj = parse(data)
    keys(obj, ["period", "source_id", "as_of", "complete", "records"])
    require(obj["period"] == period(month) and obj["complete"] is True,
            "Require an attested complete snapshot for this month")
    token(obj["source_id"], r"[A-Za-z0-9_-]{1,48}")
    stamp = token(obj["as_of"], r"[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}Z")
    moment = dt.datetime.strptime(stamp, "%Y-%m-%dT%H:%M:%SZ").replace(tzinfo=dt.timezone.utc)
    require(month < stamp[:7] and moment <= dt.datetime.now(dt.timezone.utc),
            "Require a closed month and a valid extraction time")
    return obj["records"], dict(source=obj["source_id"], as_of=stamp, sha256=sha(data))


def pack_from(raw):
    p = parse(raw)
    keys(p, ["id", "version", "title", "subject", "event", "owner", "threshold", "metrics"])
    token(p["id"])
    token(p["version"], r"[0-9]+\.[0-9]+\.[0-9]+")
    for k in ["title", "subject", "event", "owner"]:
        token(p[k], r"[A-Za-z][A-Za-z0-9 ]{0,70}")
    require(type(p["threshold"]) is int and 5 <= p["threshold"] <= 1000)
    require(type(p["metrics"]) is list and 1 <= len(p["metrics"]) <= 10)
    seen, labels = set(), set()
    for m in p["metrics"]:
        keys(m, ["id", "label", "op", "mode"])
        name = token(m["id"])
        token(m["label"], r"[A-Za-z][A-Za-z0-9 ]{0,70}")
        require(name not in seen, "Duplicate metric")
        require(m["label"].lower() not in labels, "Duplicate label")
        labels.add(m["label"].lower())
        seen.add(name)
        require(m["op"] in ("unique", "events", "repeat") and m["mode"] in ("all", "remote", "onsite"),
                "Unknown metric operation")
    return p


def events(records, month):
    require(type(records) is list and 0 < len(records) <= 100000)
    eligible, seen = [], set()
    for r in records:
        keys(r, ["id", "subject", "date", "status", "test", "mode"])
        for field in ["id", "subject"]:
            token(r[field], r"[A-Za-z0-9_-]{1,64}")
        require(r["id"] not in seen, "Duplicate event identifier")
        seen.add(r["id"])
        d = dt.date.fromisoformat(token(r["date"], r"[0-9]{4}-[0-9]{2}-[0-9]{2}"))
        require(d.isoformat()[:7] == month, "Event outside reporting month")
        require(r["mode"] in ("remote", "onsite") and r["status"] in ("completed", "cancelled"))
        require(type(r["test"]) is bool)
        if r["status"] == "completed" and not r["test"]:
            eligible.append((r["subject"], r["mode"]))
    return eligible


def compute(pack, month, actual_path, plan_path):
    records, actual = snapshot(actual_path, month, allow_vault=True)
    targets, plan = snapshot(plan_path, month)
    require(actual["source"] != plan["source"], "Separate actuals and plan sources required")
    keys(targets, [m["id"] for m in pack["metrics"]])
    rows = events(records, month)
    total = {s for s, mode in rows}
    out = []
    k = pack["threshold"]
    for m in pack["metrics"]:
        goal = targets[m["id"]]
        require(type(goal) is int and 0 <= goal <= 10**9)
        counts = Counter(s for s, mode in rows if m["mode"] in ("all", mode))
        group = {s for s, n in counts.items() if m["op"] != "repeat" or n >= 2}
        require(len(group) >= k and (group == total or len(total - group) >= k),
                "Report withheld by cohort policy")
        value = sum(counts.values()) if m["op"] == "events" else len(group)
        out.append(dict(id=m["id"], actual=value, target=goal, variance=value-goal))
    return dict(period=month, metrics=out, actual=actual, plan=plan)


def model_context(pack, result):
    # Only these fields may be passed to a planning model. No text from records.
    labels = {m["id"]: m["label"] for m in pack["metrics"]}
    metrics = [dict(row, label=labels[row["id"]]) for row in result["metrics"]]
    body = dict(period=result["period"], metrics=metrics,
                task="Select a single metric ID to lead the report. Return its ID only.")
    require(len(canonical(body).encode()) <= 2048, "Context budget exceeded")
    return body


def definition(m):
    op = {"unique": "Distinct subjects", "repeat": "Distinct subjects with at least two events",
          "events": "Count of events"}[m["op"]]
    scope = {"all": "across both delivery modes", "remote": "in remote delivery", "onsite": "in onsite delivery"}
    return op + " " + scope[m["mode"]] + " within the closed month."


def views(p, digest):
    docs = {}
    links = []
    for m in p["metrics"]:
        links.append("- [" + m["label"] + "](metrics/" + m["id"] + ".md)")
        docs["metrics/" + m["id"] + ".md"] = (
            f"---\ntype: metric\nid: {m['id']}\nversion: {p['version']}\n---\n"
            f"# {m['label']}\n\n{definition(m)} Include only completed, non-test events. "
            f"Owner is {p['owner']}.\n\n[Back to index](../Index.md)\n")
    docs["Index.md"] = (f"---\ntype: moc\n---\n# {p['title']}\n\n"
                        f"Pack {p['id']} {p['version']}\n\nSHA-256 `{digest}`\n\n"
                        f"Each {p['event']} refers to one {p['subject']}.\n\n"
                        + "\n".join(links) + "\n")
    return docs
