"""Single-host event ledger. Only the operator account can write state."""
import contextlib
import datetime as dt
import os
import secrets
import sqlite3
import subprocess
import tempfile
from pathlib import Path

from .compute import canonical, pack_from, parse, read, require, sha, token, definition, model_context, compute

VERSION = "1.0.0"
SCHEMA = """
CREATE TABLE settings(id INTEGER PRIMARY KEY CHECK(id=1), pack BLOB NOT NULL, reviewer BLOB NOT NULL);
CREATE TABLE history(seq INTEGER PRIMARY KEY, previous TEXT NOT NULL,
    body TEXT NOT NULL, digest TEXT NOT NULL UNIQUE);
CREATE TRIGGER no_edit BEFORE UPDATE ON history BEGIN SELECT RAISE(ABORT,'immutable'); END;
CREATE TRIGGER no_delete BEFORE DELETE ON history BEGIN SELECT RAISE(ABORT,'immutable'); END;
PRAGMA user_version=1;
"""


def write_new(path, data):
    with Path(path).open("xb") as f:
        f.write(data)
        f.flush()
        os.fsync(f.fileno())


def crypto(args, data):
    proc = subprocess.run(["openssl", *args], input=data, capture_output=True, timeout=15)
    require(proc.returncode == 0, "Reviewer key or signature rejected")
    return proc.stdout


def verify(pub, report, sig):
    with tempfile.TemporaryDirectory() as tmp:
        key, signature = Path(tmp)/"key.pem", Path(tmp)/"signature.bin"
        write_new(key, pub)
        write_new(signature, sig)
        crypto(["dgst", "-sha256", "-verify", str(key), "-signature", str(signature)], report)


def init(home, pack_file, public_key):
    raw = read(pack_file, 32768)
    pack_from(raw)
    key = read(public_key, 8192)
    require(key.startswith(b"-----BEGIN PUBLIC KEY-----") and b"PRIVATE" not in key)
    pub = crypto(["rsa", "-pubin", "-pubout"], key)
    details = crypto(["rsa", "-pubin", "-text", "-noout"], pub).splitlines()[0]
    require(any(n in details for n in (b"2048 bit", b"3072 bit", b"4096 bit")), "Unsupported RSA size")
    home.mkdir(mode=0o700, parents=True, exist_ok=False)
    db = sqlite3.connect(home/"ledger.db")
    (home/"ledger.db").chmod(0o600)
    try:
        db.executescript(SCHEMA)
        db.execute("INSERT INTO settings VALUES(1,?,?)", (raw, pub))
        db.commit()
    finally:
        db.close()


def stamp():
    return dt.datetime.now(dt.timezone.utc).isoformat(timespec="seconds")


def render(pack, digest, item):
    result = item["data"]
    spec = {m["id"]: m for m in pack["metrics"]}
    rows = sorted(result["metrics"], key=lambda row: row["id"] != item["focus"])
    first = rows[0]
    lines = [
        "# " + pack["title"], "",
        f"**{result['period']}** | Internal review | {pack['owner']}", "",
        f"**{spec[first['id']]['label']}** reached {first['actual']:,} against a target of "
        f"{first['target']:,}, a variance of {first['variance']:+,}.", "",
        "| Measure | Actual | Target | Actual less target |", "|---|---:|---:|---:|"]
    for row in rows:
        lines.append(f"| {spec[row['id']]['label']} | {row['actual']:,} | {row['target']:,} | {row['variance']:+,} |")
    lines.extend(["", "## Counting rules", "",
                  f"Each {pack['event']} belongs to one {pack['subject']}. "
                  "Only completed, non-test events qualify. All measures use the full reporting month.", ""])
    for m in pack["metrics"]:
        lines.append(f"- **{m['label']}**. {definition(m)}")
    lines.extend(["", "## Evidence", ""])
    for kind, label in [("actual", "Actuals"), ("plan", "Targets")]:
        src = result[kind]
        lines.append(f"- {label} from `{src['source']}` as of {src['as_of']}. SHA-256 `{src['sha256']}`")
    lines += ["", "## Review record", "", f"- Report `{item['id']}` prepared {item['time']}",
              f"- Policy and definitions `{pack['id']}` v{pack['version']} SHA-256 `{digest}`",
              f"- Runtime {VERSION}. Minimum cohort {pack['threshold']}.",
              "- A detached signature authorizes internal release of exactly these bytes.", ""]
    return "\n".join(lines).encode("utf8")


class Ledger:
    def __init__(self, con):
        self.db = con
        require(con.execute("PRAGMA user_version").fetchone() == (1,), "Unsupported state version")
        raw, self.pub = con.execute("SELECT pack,reviewer FROM settings WHERE id=1").fetchone()
        self.pack, self.digest = pack_from(raw), sha(raw)
        self.head = sha(raw + b"\0" + self.pub)
        self.items = {}
        self.active = {}
        self.count = 0
        for seq, prev, body, digest in con.execute("SELECT * FROM history ORDER BY seq"):
            require(seq == self.count+1 and prev == self.head and sha((prev+body).encode()) == digest,
                    "Ledger integrity check failed")
            self.apply(parse(body.encode()))
            self.head, self.count = digest, seq

    def apply(self, event):
        rid, action = event["id"], event["action"]
        token(rid, r"[0-9a-f]{32}")
        if action == "draft":
            month = event["data"]["period"]
            require(month not in self.active and rid not in self.items,
                    "Month already pending or released")
            require(sha(event["report"].encode()) == event["report_sha"], "Report integrity failure")
            self.items[rid] = dict(event, status="pending")
            self.active[month] = rid
        else:
            item = self.pending(rid)
            if action == "withdraw":
                del self.active[item["data"]["period"]]
                item["status"] = "withdrawn"
            else:
                require(action == "approve")
                item.update(status="released", signature=event["signature"])

    def pending(self, rid):
        require(rid in self.items and self.items[rid]["status"] == "pending", "No such pending report")
        return self.items[rid]

    def record(self, event):
        self.apply(event)
        body = canonical(event)
        digest = sha((self.head+body).encode())
        self.db.execute("INSERT INTO history VALUES(?,?,?,?)", (self.count+1, self.head, body, digest))
        self.head, self.count = digest, self.count+1

    def draft(self, month, actuals, plan):
        require(month not in self.active, "Month already pending or released")
        data = compute(self.pack, month, actuals, plan)
        return self._prepare(data)

    def refocus(self, rid, focus):
        item = self.pending(rid)
        require(item["focus"] != focus, "Already selected")
        self.withdraw(rid)
        return self._prepare(item["data"], focus)

    def _prepare(self, data, focus=None):
        allowed = [m["id"] for m in model_context(self.pack, data)["metrics"]]
        if focus is None:
            focus = allowed[0]
        require(focus in allowed, "Invalid focus metric")
        rid = secrets.token_hex(16)
        event = dict(id=rid, action="draft", time=stamp(), focus=focus, data=data)
        result = render(self.pack, self.digest, event)
        event.update(report=result.decode(), report_sha=sha(result))
        self.record(event)
        return rid

    def approve(self, rid, sig):
        item = self.pending(rid)
        verify(self.pub, item["report"].encode(), sig)
        self.record(dict(id=rid, action="approve", time=stamp(), signature=sig.hex()))

    def withdraw(self, rid):
        self.record(dict(id=rid, action="withdraw", time=stamp()))

    def release(self, rid):
        require(rid in self.items and self.items[rid]["status"] == "released", "Approval required")
        item = self.items[rid]
        data, signature = item["report"].encode(), bytes.fromhex(item["signature"])
        verify(self.pub, data, signature)
        return data, signature

    def check(self):
        require(self.db.execute("PRAGMA integrity_check").fetchall() == [("ok",)], "Storage integrity failure")
        for rid, item in self.items.items():
            if item["status"] == "released":
                self.release(rid)
        return dict(head=self.head, events=self.count, pack=self.digest, reviewer=sha(self.pub),
                    reports={rid: item["status"] for rid, item in self.items.items()})


@contextlib.contextmanager
def session(home):
    require(home.stat().st_uid == os.geteuid() and not home.is_symlink()
            and home.stat().st_mode & 0o077 == 0, "Require an operator-owned private directory")
    path = home/"ledger.db"
    require(path.is_file() and not path.is_symlink() and path.stat().st_mode & 0o077 == 0,
            "Require a private ledger")
    db = sqlite3.connect(path.resolve().as_uri()+"?mode=rw", uri=True, timeout=10)
    try:
        with db:
            db.execute("PRAGMA synchronous=FULL")
            db.execute("BEGIN IMMEDIATE")
            yield Ledger(db)
    finally:
        db.close()
