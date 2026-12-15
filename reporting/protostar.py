#!/usr/bin/env python3
"""Operator console for a single deployment. Never expose as an agent tool."""
import argparse
import os
import sqlite3
import subprocess
import sys
from pathlib import Path

from core.compute import Stop, canonical, read, views, model_context, parse, require
from core.state import init, session, write_new


def cli():
    os.umask(0o077)
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--home", type=Path, required=True)
    sub = parser.add_subparsers(dest="cmd", required=True)
    commands = {"init": "pack reviewer_public", "compile": "directory", "check": "",
                "context": "id", "refocus": "id metric", "draft": "month actuals plan",
                "review": "id file", "approve": "id signature", "withdraw": "id",
                "export": "id directory", "backup": "file", "audit": ""}
    for name, fields in commands.items():
        command = sub.add_parser(name)
        for arg in fields.split():
            command.add_argument(arg)
    a = parser.parse_args()
    if a.cmd == "init":
        init(a.home, a.pack, a.reviewer_public)
        return
    if a.cmd == "backup":
        # A database read lock for backup is obtained on a separate connection.
        with session(a.home) as state:
            state.check()
            write_new(a.file, b"")
            copy = sqlite3.connect(a.file)
            source = sqlite3.connect((a.home/"ledger.db").resolve().as_uri()+"?mode=ro", uri=True)
            try:
                source.backup(copy)
                require(copy.execute("PRAGMA integrity_check").fetchall() == [("ok",)])
            finally:
                source.close()
                copy.close()
        return
    result = None
    with session(a.home) as s:
        if a.cmd == "check":
            result = canonical(s.check())
        elif a.cmd == "compile":
            root = Path(a.directory)
            root.mkdir(mode=0o700)
            for path, content in views(s.pack, s.digest).items():
                (root/path).parent.mkdir(exist_ok=True)
                write_new(root/path, content.encode())
        elif a.cmd == "context":
            result = canonical(model_context(s.pack, s.pending(a.id)["data"]))
        elif a.cmd == "draft":
            result = s.draft(a.month, a.actuals, a.plan)
        elif a.cmd == "refocus":
            result = s.refocus(a.id, a.metric)
        elif a.cmd == "review":
            write_new(a.file, s.pending(a.id)["report"].encode())
        elif a.cmd == "approve":
            s.approve(a.id, read(a.signature, 1024))
        elif a.cmd == "withdraw":
            s.withdraw(a.id)
        elif a.cmd == "export":
            report, sig = s.release(a.id)
            root = Path(a.directory)
            root.mkdir(mode=0o700)
            write_new(root/"report.sig", sig)
            write_new(root/"report.md", report)
        elif a.cmd == "audit":
            s.check()
            for seq, prev, body, digest in s.db.execute("SELECT * FROM history ORDER BY seq"):
                event = parse(body.encode())
                print(canonical(dict(seq=seq, time=event["time"], action=event["action"],
                                     id=event["id"], digest=digest)))
    if result is not None:
        print(result)


if __name__ == "__main__":
    try:
        cli()
    except Stop as e:
        sys.exit("Stopped. " + str(e))
    except (OSError, ValueError, KeyError, TypeError, sqlite3.Error, subprocess.SubprocessError, OverflowError):
        sys.exit("Stopped. Check input, permissions, ledger health and OpenSSL. No release confirmed.")
