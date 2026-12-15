"""Read only the certified staging export. Leave the live vault alone."""
from .compute import keys, read, require, sha, token, parse


def load_export(root):
    require(not root.is_symlink(), "Invalid staging directory")
    manifest = root/"manifest.json"
    require(manifest.is_file() and not manifest.is_symlink(), "Missing manifest")
    raw = read(manifest)
    obj = parse(raw)
    keys(obj, ["period", "source_id", "as_of", "complete", "records"])
    refs = obj["records"]
    require(type(refs) is dict and 0 < len(refs) <= 10000, "Invalid manifest")
    require(all(token(i, r"[A-Za-z0-9_-]{1,64}") for i in refs))
    names = {i+".md" for i in refs}
    require(len({s.lower() for s in names}) == len(names))
    require({p.name for p in root.iterdir()} == names | {"manifest.json"},
            "Manifest does not match staging directory")
    records, size = [], 0
    for identifier, digest in refs.items():
        note = root/(identifier+".md")
        require(note.is_file() and not note.is_symlink(), "Invalid note")
        data = read(note, 65536)
        require(sha(data) == digest, "Note differs from manifest")
        size += len(data)
        require(size <= 16_000_000, "Staging export too large")
        # Intentionally tiny YAML subset. Bodies and all nested structures are excluded.
        lines = data.splitlines()
        require(lines and lines[0] == b"---" and b"---" in lines[1:], "Missing frontmatter")
        row = {}
        for line in lines[1:lines.index(b"---", 1)]:
            key, sep, value = line.partition(b": ")
            name = token(key.decode("ascii"))
            require(sep and name not in row, "Invalid note key")
            row[name] = parse(value)
        require(row.get("id") == identifier, "Mismatched note ID")
        records.append(row)
    obj["records"] = records
    return obj, raw
