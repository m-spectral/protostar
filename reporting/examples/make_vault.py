"""Generate an isolated demonstration export from the bundled synthetic fixture."""
import hashlib
import json
import os
from pathlib import Path
import sys


def generate(root):
    root.mkdir(mode=0o700)
    obj = json.loads(Path(__file__).with_name("events.json").read_text())
    manifest = {}
    for row in obj["records"]:
        fields = "\n".join(k+": "+json.dumps(v) for k,v in row.items())
        note = ("---\n"+fields+"\n---\n\nPrivate narrative is ignored.\n").encode()
        (root/(row["id"]+".md")).write_bytes(note)
        manifest[row["id"]] = hashlib.sha256(note).hexdigest()
    obj.update(records=manifest, source_id="synthetic_vault_export")
    (root/"manifest.json").write_text(json.dumps(obj,indent=2)+"\n")


if __name__ == "__main__":
    os.umask(0o077)
    generate(Path(sys.argv[1]))
