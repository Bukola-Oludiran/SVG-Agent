from __future__ import annotations

import json
from pathlib import Path

from skillopt.datasets.base import BatchSpec, SplitDataLoader
from skillopt.envs.base import EnvAdapter


class BenchCompositionLoader(SplitDataLoader):
    def load_split_items(self, split_path: str) -> list[dict]:
        files = sorted(Path(split_path).glob("*.json"))
        if len(files) != 1:
            raise FileNotFoundError(f"Expected one JSON file in {split_path}")
        value = json.loads(files[0].read_text(encoding="utf-8"))
        if not isinstance(value, list):
            raise TypeError("Bench composition split must be a JSON array.")
        return value


def _artifact(root: Path, value: str) -> Path:
    path = (root / value).resolve()
    if not path.is_relative_to(root) or path.is_symlink():
        raise ValueError(f"Artifact path escapes the Bench repository: {value!r}")
    return path


def _score(item: dict, root: Path) -> tuple[int, float, dict]:
    report = json.loads(_artifact(root, item["blind_report"]).read_text(encoding="utf-8"))
    adjudication = json.loads(_artifact(root, item["adjudication"]).read_text(encoding="utf-8"))
    decision = json.loads(_artifact(root, item["decision"]).read_text(encoding="utf-8"))
    elements = adjudication["elementChecks"]
    relationships = adjudication["relationshipChecks"]
    element_ratio = sum(float(row["confidence"]) if row["recognized"] else 0 for row in elements) / max(len(elements), 1)
    relationship_ratio = sum(float(row["confidence"]) if row["visible"] else 0 for row in relationships) / max(len(relationships), 1)
    soft = (
        0.30 * float(report["recognizabilityConfidence"])
        + 0.15 * float(report["silhouetteCoherence"]) / 5
        + 0.15 * float(report["sceneCoherence"]) / 5
        + 0.20 * element_ratio
        + 0.20 * relationship_ratio
    )
    return int(bool(decision["accepted"])), round(soft, 6), {
        "blindReading": report["oneSentenceReading"],
        "visibleDefects": report["visibleDefects"],
        "findings": decision["findings"],
        "elementRecognition": element_ratio,
        "relationshipLegibility": relationship_ratio,
    }


class BenchCompositionReplayAdapter(EnvAdapter):
    """Provider-free trajectory replay.

    Replay is diagnostic only: it lets SkillOpt consume frozen author/judge trajectories and
    propose quarantined edits. Because replay cannot measure a candidate skill's causal effect,
    it must never promote `best_skill.md`; live author + fresh blind-judge rollouts are required.
    """

    def __init__(self, split_dir: str, repo_root: str = ".", seed: int = 42, limit: int = 0, **_: object) -> None:
        self.root = Path(repo_root).resolve()
        self.dataloader = BenchCompositionLoader(
            split_dir=split_dir, split_mode="split_dir", seed=seed, limit=limit,
        )

    def setup(self, cfg: dict) -> None:
        super().setup(cfg)
        self.dataloader.setup(cfg)

    def get_dataloader(self):
        return self.dataloader

    def build_env_from_batch(self, batch: BatchSpec, **kwargs):
        return list(batch.payload or [])

    def build_train_env(self, batch_size: int, seed: int, **kwargs):
        return self.build_env_from_batch(self.dataloader.build_train_batch(batch_size, seed, **kwargs))

    def build_eval_env(self, env_num: int, split: str, seed: int, **kwargs):
        return self.build_env_from_batch(self.dataloader.build_eval_batch(env_num, split, seed, **kwargs))

    def rollout(self, env_manager, skill_content: str, out_dir: str, **kwargs) -> list[dict]:
        output = Path(out_dir)
        results: list[dict] = []
        for item in env_manager:
            hard, soft, evidence = _score(item, self.root)
            task_id = str(item["id"])
            task_dir = output / "predictions" / task_id
            task_dir.mkdir(parents=True, exist_ok=True)
            conversation = [
                {"role": "system", "content": skill_content},
                {"role": "user", "content": item["task_description"]},
                {"role": "assistant", "content": json.dumps(evidence, ensure_ascii=False)},
            ]
            (task_dir / "conversation.json").write_text(
                json.dumps(conversation, ensure_ascii=False, indent=2), encoding="utf-8",
            )
            results.append({
                "id": task_id,
                "hard": hard,
                "soft": soft,
                "task_type": item.get("task_type", "surreal-assemblage"),
                "task_description": item["task_description"],
                **evidence,
            })
        return results

    def get_task_types(self) -> list[str]:
        return ["semantic-composition", "containment", "object-recognition"]
