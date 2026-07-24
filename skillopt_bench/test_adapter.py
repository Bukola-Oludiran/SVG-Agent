from __future__ import annotations

import tempfile
import unittest
from pathlib import Path

from skillopt_bench.adapter import BenchCompositionReplayAdapter


class BenchCompositionReplayTest(unittest.TestCase):
    def test_frozen_trajectories_score_without_promoting(self) -> None:
        root = Path(__file__).resolve().parents[1]
        adapter = BenchCompositionReplayAdapter(
            split_dir=str(root / "skillopt_bench/data"), repo_root=str(root),
        )
        adapter.setup({})
        scores: list[float] = []
        with tempfile.TemporaryDirectory() as output:
            for split in ("train", "val", "test"):
                rows = adapter.rollout(
                    adapter.build_eval_env(0, split, 42),
                    "candidate skill cannot change replay evidence",
                    str(Path(output) / split),
                )
                self.assertEqual(rows[0]["hard"], 0)
                scores.append(rows[0]["soft"])
                self.assertTrue((Path(output) / split / "predictions" / rows[0]["id"] / "conversation.json").exists())
        self.assertEqual(scores, sorted(scores))
        self.assertEqual(scores, [0.3338, 0.442267, 0.6112])


if __name__ == "__main__":
    unittest.main()
