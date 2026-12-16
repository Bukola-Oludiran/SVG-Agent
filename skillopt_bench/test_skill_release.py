from unittest import TestCase
from tempfile import TemporaryDirectory
from pathlib import Path

from .motion import read, freeze, ROLES
from .ensemble import issue, efficiency
from .skill_release import CASES, replay, assess


class ReleaseTests(TestCase):
    def setUp(self):
        self.record = read(CASES / "decision.json")

    def test_record(self):
        self.assertEqual(replay(self.record), dict(selection="incumbent", passed=False))

    def test_no_automatic_success_for_a_missing_render(self):
        row = self.record["held"]["direct"]
        row["scores"] = {}
        with self.assertRaises(ValueError):
            assess(self.record["held"])

    def test_missing_or_mismatched_skill(self):
        self.record["held"]["animate"]["skill"] = ""
        with self.assertRaises(ValueError):
            replay(self.record)

    def test_reused_session(self):
        draw = self.record["trials"]["draw"]
        draw["proposal"]["session"] = draw["incumbent"]["session"]
        with self.assertRaises(ValueError):
            replay(self.record)

    def test_rating_drift(self):
        self.record["trials"]["draw"]["incumbent"]["points"] = 100
        with self.assertRaises(ValueError):
            replay(self.record)

    def test_reject_changed_policy(self):
        self.record["rules"] = ""
        with self.assertRaises(ValueError):
            replay(self.record)

    def test_quantization(self):
        self.assertEqual(
            [efficiency(n, 480) for n in (0, 95, 96, 479, 480)], [5, 5, 4, 1, 0]
        )

    def test_separate_ensemble_family(self):
        with TemporaryDirectory() as temp:
            root = Path(temp)
            store = root / "store"
            packs = {}
            for split in ("train", "validation", "sealed"):
                tasks = []
                for role in ROLES:
                    label = split + "-" + role
                    tasks.append(
                        dict(
                            id=label,
                            family=label,
                            source=label,
                            brief="Test",
                            role=role,
                            scene=dict(test=label),
                        )
                    )
                packs[split] = tasks
            freeze(store, packs, "fixture", 480)
            skills = {r: "example" for r in ROLES}
            case = read(CASES / "ensemble.json")
            with self.assertRaises(ValueError):
                issue(root / "copy", store, {**case, "family": " SEALED-DRAW "}, skills)
            with self.assertRaisesRegex(ValueError, "support.mark"):
                issue(root / "old", store, case, skills)
            self.assertFalse((root / "old").exists())
            case = read(CASES.parent / "reliability/ensemble.json")
            issue(root / "fresh", store, case, skills)
            self.assertEqual(read(root / "fresh/request.json")["skills"], skills)
