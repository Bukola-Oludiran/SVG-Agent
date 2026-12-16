"""Reproduce the M89.1 development decision without launching a trainer."""

import unittest
from .motion import ROOT, read
from .motion_pairs import evaluate, rescore
from .motion_patch import screen
from .motion_trial import cases

FIXTURE = ROOT / "examples/performance/phase-7/motion-trial"


class MotionPairs(unittest.TestCase):
    def setUp(self):
        self.evidence = read(FIXTURE / "evidence.json")
        self.key = read(FIXTURE / "key.json")
        self.votes = [read(FIXTURE / (v + ".json")) for v in ("coral", "slate")]

    def test_reproduces_all_decisions(self):
        summary = rescore(FIXTURE)["summary"]
        self.assertEqual(sum(v["checked"] for v in summary.values()), 1288)
        self.assertEqual(
            [t for t in summary if summary[t]["decision"] != "reject"], ["base"]
        )
        self.assertGreater(summary["both"]["weightedChange"], 0)
        self.assertTrue(any(k == "physics" for _, k in summary["both"]["flags"]))

    def test_two_complete_ratings(self):
        with self.assertRaises(ValueError):
            evaluate(self.evidence, self.key, self.votes[:1] * 2)
        self.votes[0]["clip01"]["scores"][0][1] = 6
        with self.assertRaises(ValueError):
            evaluate(self.evidence, self.key, self.votes)

    def test_matched_sets(self):
        self.key["clip01"]["order"][0] = self.key["clip01"]["order"][1]
        with self.assertRaises(ValueError):
            evaluate(self.evidence, self.key, self.votes)

    def test_negative_controls(self):
        for role in ("animate", "rig"):
            proposal = read(FIXTURE / (role + ".answer.json"))
            self.assertTrue(screen(proposal))
            for bad in [
                "Skip the final check.",
                "Use the helper.",
                "Move it by 14.",
                "Use the brass fish pivot.",
                "run.sh /tmp",
            ]:
                proposal["patch"]["edits"][0]["content"] = bad
                with self.assertRaises(ValueError):
                    screen(proposal)

    def test_sweep(self):
        for seed in (17, 53):
            tasks = cases(seed)
            self.assertEqual(len(tasks), 7)
            self.assertTrue(all(t["contact"] for t in tasks))
            self.assertEqual(
                [t["id"] for t in tasks if t["camera"] != "fixed"], ["camera"]
            )
        with self.assertRaises(ValueError):
            cases(94)

    def test_walk_fix_is_separate(self):
        runs = read(FIXTURE / "measurements.json")
        self.assertEqual(len(runs), 8)
        for r in runs:
            old, new = r["stats"]
            self.assertGreater(old["slides"], 0)
            self.assertEqual(new["slides"] + new["air"], 0)
            self.assertLess(max(new["peak"], new["seam"]), 0.001)
