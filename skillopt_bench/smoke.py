from __future__ import annotations

import json
import tempfile
from pathlib import Path

from skillopt.engine.trainer import compute_score

from .adapter import BenchCompositionReplayAdapter


def main() -> None:
    root = Path(__file__).resolve().parents[1]
    adapter = BenchCompositionReplayAdapter(
        split_dir=str(root / "skillopt_bench/data"), repo_root=str(root),
    )
    adapter.setup({})
    skill = (root / "skillopt_bench/skills/quarantined/composition-author-v1.md").read_text()
    with tempfile.TemporaryDirectory() as output:
        rows = adapter.rollout(adapter.build_eval_env(0, "train", 42), skill, output)
    hard, soft = compute_score(rows)
    print(json.dumps({"skilloptImported": True, "rows": len(rows), "hard": hard, "soft": soft}))


if __name__ == "__main__":
    main()
