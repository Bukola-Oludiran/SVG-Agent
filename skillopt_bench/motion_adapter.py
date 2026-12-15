"""SkillOpt EnvAdapter. Run on a trusted host with a private evaluation store."""

from pathlib import Path
import secrets
import time

from . import motion as m

try:
    from skillopt.envs.base import EnvAdapter
except ModuleNotFoundError as exc:
    if exc.name != "skillopt":
        raise
    # Exercise the exact transport without installing the optional trainer.
    EnvAdapter = object


class MotionAdapter(EnvAdapter):
    analyst_workers = 1
    failure_only = False

    def __init__(self, root, role, timeout=1800):
        self.root, self.role, self.timeout = Path(root), role, timeout

    def get_task_types(self):
        return [self.role]

    def build_train_env(self, batch_size, seed, **kwargs):
        _, tasks = m.context(self.root, "train", self.role)
        ids = [t["id"] for t in tasks]
        m.random.Random(seed).shuffle(ids)
        return ids[:batch_size]

    def build_eval_env(self, env_num, split, seed, **kwargs):
        m.check(
            split in ("validation", "val", "eval", "seen", "eval_seen", "valid_seen"),
            "No test access",
        )
        return ["@validation"]

    def wait(self, path):
        deadline = time.monotonic() + self.timeout
        while not path.is_file():
            if time.monotonic() > deadline:
                raise TimeoutError("No fresh response")
            time.sleep(0.25)

    def rollout(self, env_manager, skill_content, out_dir, **kwargs):
        validation = env_manager == ["@validation"]
        run = m.request(
            self.root,
            "validation" if validation else "train",
            self.role,
            skill_content.encode(),
            "independent",
            None if validation else env_manager,
        )
        keys = list(m.verify(run)["requests"])
        for key in keys:
            self.wait(run / key / "response.json")
        m.capture(run)
        review = self.root / ("blind-" + secrets.token_hex(16))
        m.blind(review, [run])
        self.wait(review / "ballot.json")
        votes = m.ratings(review, [run])
        rows = []
        for key in keys:
            folder = run / key
            evidence = m.receipt(folder)["evidence"]
            vote = votes[run.name, key]
            hard = int(evidence["hard"])
            row = dict(
                id=key, hard=hard, soft=hard * m.score(vote), task_type=self.role
            )
            if not validation:
                req = m.read(folder / "request.json")
                response = m.read(folder / "response.json")
                row.update(
                    task_description=req["task"]["brief"],
                    reading=vote["reading"],
                    scores=vote["scores"],
                    evidence=evidence,
                )
                dest = Path(out_dir) / "predictions" / key
                dest.mkdir(parents=True, exist_ok=True)
                m.write(
                    dest / "conversation.json",
                    [
                        dict(role="system", content=skill_content),
                        dict(role="user", content=m.encode(req["task"]).decode()),
                        dict(role="assistant", content=m.encode(response).decode()),
                    ],
                )
                m.write(dest / "result.json", row)
            rows.append(row)
        if validation:
            return [
                dict(
                    id="aggregate",
                    task_description="Private validation",
                    task_type=self.role,
                    hard=min(r["hard"] for r in rows),
                    soft=sum(r["soft"] for r in rows) / len(rows),
                )
            ]
        return rows
