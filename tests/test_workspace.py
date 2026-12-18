import hashlib
import json
import re
import unittest
from pathlib import Path
from urllib.parse import unquote

from reporting.core.compute import compute, pack_from

ROOT = Path(__file__).resolve().parents[1]
VAULT = ROOT / "workspace"
PILOT = ROOT / "reporting"


class NonprofitWorkspace(unittest.TestCase):
    def test_all_workflows_reachable_under_their_own_pillar(self):
        pages = list((VAULT / "workflows").glob("*.md"))
        pillars = list((VAULT / "pillars").glob("*.md"))
        self.assertEqual(len(pages), 18)
        self.assertEqual(len(pillars), 6)
        linked = []
        index = unquote((VAULT / "Index.md").read_text())
        for pillar in pillars:
            self.assertIn(f"](pillars/{pillar.name})", index)
            links = re.findall(r"\]\(\.\./workflows/([a-z-]+)\.md\)", pillar.read_text())
            self.assertEqual(len(links), 3, pillar.name)
            for key in links:
                page = (VAULT / "workflows" / (key + ".md")).read_text()
                self.assertIn(f"\npillar: {pillar.stem}\n", page)
                self.assertIn(f"\nid: {key}\n", page)
            linked.extend(links)
        self.assertCountEqual(linked, [p.stem for p in pages])

    def test_workflow_contracts_and_vocabulary(self):
        register = (VAULT / "guides/Evidence.md").read_text()
        for path in (VAULT / "workflows").glob("*.md"):
            with self.subTest(path=path.name):
                page = path.read_text()
                self.assertRegex(page, r"(?m)^reviewer: \S.+$")
                for section in ("Required evidence", "Procedure", "Deliverable", "Review decision"):
                    self.assertRegex(page, rf"(?m)^## {section}\n\n\S")
                declared = json.loads(re.search(r"(?m)^inputs: (.+)$", page)[1])
                evidence = re.findall(r"(?m)^- \*\*([a-z-]+)\*\* \((actual|projection)\)\. (.+)$", page)
                self.assertEqual(declared, [name for name, _, _ in evidence])
                self.assertGreaterEqual(len(set(declared)), 2)
                for name, basis, definition in evidence:
                    self.assertIn(f"| `{name}` | {basis} | {definition} |", register)

    def test_local_document_links(self):
        for path in ROOT.rglob("*.md"):
            if ".git" in path.parts or "node_modules" in path.parts:
                continue
            for target in re.findall(r"\]\(([^)]+)\)", path.read_text()):
                if "://" not in target and not target.startswith("#"):
                    local = path.parent / unquote(target.split("#")[0])
                    self.assertTrue(local.is_file(), f"{path.name} -> {target}")

    def test_board_evidence_and_reconciliation(self):
        example = VAULT / "examples"
        packet = (example / "Board-packet.md").read_text()
        for path in (example / "evidence").glob("*.md"):
            self.assertIn(hashlib.sha256(path.read_bytes()).hexdigest(), packet)
            self.assertIn(f"](evidence/{path.name})", packet)
        self.assertEqual(len(list((example / "evidence").glob("*.md"))), 3)
        pack = pack_from((PILOT / "packs/nonprofit.yaml").read_bytes())
        results = compute(pack, "2026-09", PILOT / "examples/events.json",
                          PILOT / "examples/targets.json")
        rows = re.findall(r"(?m)^\| ([a-z]+) \| (\d+) \| (\d+) \| (-?\d+) \|$",
                          (example / "evidence/Delivery.md").read_text())
        self.assertEqual([(key, int(a), int(t), int(v)) for key, a, t, v in rows],
                         [(m["id"], m["actual"], m["target"], m["variance"])
                          for m in results["metrics"]])
