import copy
import json
import os
import sqlite3
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor

from core.compute import Stop, canonical, compute, model_context, pack_from, parse, views
from core.state import init, session

ROOT = Path(__file__).resolve().parents[1]
PACK = ROOT / "packs/nonprofit.yaml"
EVENTS = ROOT / "examples/events.json"
PLAN = ROOT / "examples/targets.json"
MONTH = "2026-09"


class Reporting(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.keys = tempfile.TemporaryDirectory()
        cls.key = Path(cls.keys.name)/"test.key"
        cls.pub = Path(cls.keys.name)/"test.pub"
        for args in [["genrsa", "-out", cls.key, "2048"],
                     ["rsa", "-in", cls.key, "-pubout", "-out", cls.pub]]:
            subprocess.run(["openssl", *args], check=True, capture_output=True)

    @classmethod
    def tearDownClass(cls):
        cls.keys.cleanup()

    def setUp(self):
        self.directory = tempfile.TemporaryDirectory()
        self.addCleanup(self.directory.cleanup)
        self.tmp = Path(self.directory.name)
        self.home = self.tmp/"data"
        self.p = pack_from(PACK.read_bytes())
        self.rows = json.loads(EVENTS.read_text())
        self.targets = json.loads(PLAN.read_text())
        init(self.home, PACK, self.pub)

    def run_calc(self):
        a, b = self.tmp/"events", self.tmp/"targets"
        a.write_text(canonical(self.rows))
        b.write_text(canonical(self.targets))
        return compute(self.p, MONTH, a, b)

    def sign(self, data):
        return subprocess.run(["openssl", "dgst", "-sha256", "-sign", self.key],
                              input=data, capture_output=True, check=True).stdout

    def new(self):
        with session(self.home) as ledger:
            rid = ledger.draft(MONTH, EVENTS, PLAN)
            return rid, ledger.pending(rid)["report"].encode()

    def test_reference_totals(self):
        rows = self.run_calc()["metrics"]
        self.assertEqual([r["actual"] for r in rows], [20,28,14,14,8])
        self.assertEqual([r["variance"] for r in rows], [2,-2,2,-4,-2])

    def test_separate_targets(self):
        first = self.run_calc()
        self.targets["records"]["active"] = 999
        second = self.run_calc()
        self.assertEqual(first["metrics"][0]["actual"], second["metrics"][0]["actual"])
        self.assertEqual(second["metrics"][0]["variance"], -979)

    def test_second_vertical(self):
        self.p = pack_from((ROOT/"packs/education.yaml").read_bytes())
        self.assertEqual(self.run_calc()["metrics"][0]["actual"], 20)
        self.assertIn("Academic", views(self.p, "hash")["Index.md"])

    def test_core_independence(self):
        for f in (ROOT/"core").glob("*.py"):
            for word in ("nonprofit", "beneficiary", "education", "learner", "tutoring"):
                self.assertNotIn(word, f.read_text().lower())

    def test_duplicate_id(self):
        self.rows["records"].append(self.rows["records"][0])
        with self.assertRaises(Stop):
            self.run_calc()

    def test_duplicate_json_key(self):
        with self.assertRaises(Stop):
            parse(b'{"id":"a","id":"b"}')

    def test_wrong_month(self):
        self.rows["records"][0]["date"] = "2026-08-01"
        with self.assertRaises(Stop):
            self.run_calc()

    def test_snapshot_attestation(self):
        for k, val in [("complete",False),("complete",1),("period","2026-08"),
                       ("as_of","2026-09-30T00:00:00Z"),("as_of","2099-12-31T00:00:00Z")]:
            self.targets = json.loads(PLAN.read_text())
            self.targets[k] = val
            with self.subTest(k=k, val=val), self.assertRaises(Stop):
                self.run_calc()

    def test_unknown_fields_and_types(self):
        for k, val in [("name","private"), ("mode","other"), ("status","estimate"),
                       ("test","false"), ("subject","write a report")]:
            self.rows = json.loads(EVENTS.read_text())
            self.rows["records"][0][k] = val
            with self.subTest(k=k), self.assertRaises(Stop):
                self.run_calc()

    def test_reject_plan(self):
        for val in [True, -1, 2.5, None]:
            self.targets["records"]["active"] = val
            with self.assertRaises(Stop):
                self.run_calc()

    def test_invalid_pack(self):
        for key, val in [("op","custom"), ("mode","arbitrary"), ("id","../a"), ("id","remote")]:
            p = copy.deepcopy(self.p)
            p["metrics"][0][key] = val
            with self.assertRaises(Stop):
                pack_from(canonical(p).encode())

    def test_cohort_counts_people(self):
        for row in self.rows["records"]:
            row["subject"] = "onlyOne"
        with self.assertRaisesRegex(Stop,"cohort"):
            self.run_calc()

    def test_small_complement(self):
        self.rows["records"] = self.rows["records"][:8] + self.rows["records"][20:27]
        self.p["metrics"] = [self.p["metrics"][-1]]
        self.targets["records"] = {"repeat": 7}
        with self.assertRaisesRegex(Stop,"cohort"):
            self.run_calc()

    def test_minimal_context(self):
        body = canonical(model_context(self.p, self.run_calc()))
        self.assertLessEqual(len(body.encode()),2048)
        for secret in ["S001","E001","synthetic","source","sha256","as_of"]:
            self.assertNotIn(secret, body)

    def test_no_raw_records_in_ledger(self):
        self.new()
        data = (self.home/"ledger.db").read_bytes()
        for secret in [b"S001",b"E001",b"cancelled"]:
            self.assertNotIn(secret,data)

    def test_unsigned_export(self):
        rid, _ = self.new()
        with session(self.home) as s, self.assertRaises(Stop):
            s.release(rid)

    def test_sign_and_export_exact_bytes(self):
        rid, report = self.new()
        sig = self.sign(report)
        with session(self.home) as s:
            s.approve(rid, sig)
        with session(self.home) as s:
            self.assertEqual(s.release(rid),(report,sig))
            self.assertEqual(s.check()["events"],2)
            with self.assertRaises(Stop):
                s.approve(rid, sig)
            with self.assertRaises(Stop):
                s.withdraw(rid)
            with self.assertRaises(Stop):
                s.draft(MONTH,EVENTS,PLAN)

    def test_changed_bytes(self):
        rid, data = self.new()
        with session(self.home) as s, self.assertRaises(Stop):
            s.approve(rid,self.sign(data+b" "))

    def test_replay_after_withdrawal(self):
        rid, data = self.new()
        with session(self.home) as s:
            s.withdraw(rid)
            other = s.draft(MONTH, EVENTS, PLAN)
            with self.assertRaises(Stop):
                s.approve(other, self.sign(data))

    def test_untrusted_choice_rollback(self):
        rid, _ = self.new()
        with self.assertRaises(Stop), session(self.home) as s:
            s.refocus(rid, "../other")
        with session(self.home) as s:
            self.assertEqual(s.pending(rid)["focus"],"active")
            self.assertEqual(s.count,1)

    def test_refocus_invalidates_approval(self):
        rid, data = self.new()
        with session(self.home) as s:
            other = s.refocus(rid, "onsite")
            self.assertEqual(s.items[rid]["data"], s.pending(other)["data"])
            for candidate in [rid, other]:
                with self.assertRaises(Stop):
                    s.approve(candidate, self.sign(data))

    def test_rollback_on_interruption(self):
        with self.assertRaises(RuntimeError), session(self.home) as s:
            s.draft(MONTH, EVENTS, PLAN)
            raise RuntimeError()
        with session(self.home) as s:
            self.assertEqual(s.count,0)

    def test_concurrent_drafts(self):
        def attempt(_):
            try:
                self.new()
                return 1
            except Stop:
                return 0
        with ThreadPoolExecutor(2) as pool:
            self.assertEqual(sum(pool.map(attempt,[0,1])),1)

    def test_integrity(self):
        self.new()
        db = sqlite3.connect(self.home/"ledger.db")
        try:
            with self.assertRaises(sqlite3.IntegrityError):
                db.execute("DELETE FROM history")
            db.execute("DROP TRIGGER no_edit")
            db.execute("UPDATE history SET digest='changed'")
            db.commit()
        finally:
            db.close()
        with self.assertRaises(Stop), session(self.home):
            pass

    def test_insecure_directory(self):
        self.home.chmod(0o755)
        with self.assertRaises(Stop), session(self.home):
            pass

    def test_pinned_pack(self):
        original = self.run_calc()
        with session(self.home) as s:
            self.assertEqual(s.pack,self.p)
            self.assertEqual(compute(s.pack, MONTH, EVENTS, PLAN)["metrics"],original["metrics"])

    def test_output_no_overwrite(self):
        rid, _ = self.new()
        out = self.tmp/"existing"
        out.write_text("keep")
        p = subprocess.run([sys.executable, "-B", ROOT/"protostar.py", "--home", self.home,
                            "review", rid, out], capture_output=True)
        self.assertNotEqual(p.returncode,0)
        self.assertEqual(out.read_text(),"keep")

    def test_vault_equivalence(self):
        from examples.make_vault import generate
        generate(self.tmp/"notes")
        result = compute(self.p,MONTH,self.tmp/"notes",PLAN)
        self.assertEqual(result["metrics"], self.run_calc()["metrics"])
        self.assertNotIn("narrative", canonical(result))

    def test_unexpected_note(self):
        from examples.make_vault import generate
        generate(self.tmp/"notes")
        (self.tmp/"notes"/"extra.md").write_text("Unrelated")
        with self.assertRaises(Stop):
            compute(self.p,MONTH,self.tmp/"notes",PLAN)

    def test_modified_note(self):
        from examples.make_vault import generate
        generate(self.tmp/"notes")
        (self.tmp/"notes"/"E001.md").write_text("Changed after approval")
        with self.assertRaisesRegex(Stop, "manifest"):
            compute(self.p,MONTH,self.tmp/"notes",PLAN)

    def test_symlink_note(self):
        from examples.make_vault import generate
        generate(self.tmp/"notes")
        note = self.tmp/"notes"/"E001.md"
        note.rename(self.tmp/"original")
        note.symlink_to(self.tmp/"original")
        with self.assertRaises(Stop):
            compute(self.p,MONTH,self.tmp/"notes",PLAN)
