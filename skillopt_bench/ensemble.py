"""Compare four instruction files on one co-authored Film v1 shot.

Use motion.freeze, request and capture for per-role trials. The ensemble
accepts only the four editable fields. It shares their capture and gate.
"""

import secrets
import subprocess
import time

from .motion import (
    ROOT,
    ROLES,
    RULES,
    WEIGHTS,
    check,
    digest,
    evidence,
    fingerprint,
    gate,
    read,
    validate,
    write,
)


def issue(root, store, case, skills):
    policy = read(store / "policy.json")
    check(policy["build"] == fingerprint(), "Build drift")
    for split in ("train", "validation", "sealed"):
        tasks = read(store / (split + ".json"))
        check(digest(tasks) == policy["splits"][split], "Split drift")
        for task in tasks:
            for field in ("id", "family", "source", "scene"):
                a, b = task[field], case[field]
                if field != "scene":
                    a, b = a.strip().casefold(), b.strip().casefold()
                check(a != b, "Reused case")
    check(
        case["role"] == "draw"
        and set(skills) == set(ROLES)
        and all(isinstance(x, str) and x.strip() for x in skills.values()),
        "Need the four roles",
    )
    root.mkdir()
    request = dict(
        ticket=secrets.token_hex(24),
        task=case,
        skills=skills,
        model=policy["model"],
        budgetSeconds=policy["budgetSeconds"],
        instructions="Use all four roles. In edit supply an object with exactly draw, rig, animate, direct. Record handoffs in decisions. "
        + RULES[RULES.index("Send response") :].replace(
            "replacement\nvalue of scene[role]", "four replacement scene fields"
        ),
    )
    write(root / "request.json", request)
    write(
        root / "run.json",
        dict(
            issued=time.time(),
            request=digest(request),
            policy=digest(policy),
            build=policy["build"],
        ),
    )


def capture(root):
    req = read(root / "request.json")
    meta = read(root / "run.json")
    check(
        meta["request"] == digest(req) and meta["build"] == fingerprint(),
        "Ensemble drift",
    )
    answer = root / "response.json"
    row = read(answer)
    validate(req, row)
    check(set(row["edit"]) == set(ROLES), "Expected all roles")
    elapsed = answer.stat().st_mtime - meta["issued"]
    check(0 <= elapsed <= req["budgetSeconds"], "Response outside budget")
    # Run the same renderer after binding the four decisions to the fixed scene.
    folder = root / "render"
    folder.mkdir()
    task = req["task"]
    scene = {**task["scene"], **row["edit"]}
    write(folder / "request.json", dict(task={**task, "scene": scene}))
    write(folder / "response.json", dict(edit=scene["draw"]))
    start = time.monotonic()
    subprocess.run(
        [
            "node",
            "--import",
            "tsx",
            "scripts/performance/skill-capture.mts",
            str(folder.resolve()),
        ],
        cwd=ROOT,
        check=True,
        timeout=120,
    )
    write(
        root / "receipt.json",
        dict(
            evidence=evidence(folder),
            response=digest(row),
            elapsed=elapsed,
            render=time.monotonic() - start,
        ),
    )


def efficiency(elapsed, budget):
    return max(0, 5 - int(5 * elapsed / budget))


def decision(before, after, rows):
    check(len(rows) == 2, "Two rated clips required")
    versions, pair = [], []
    for root, review in zip([before, after], rows):
        req = read(root / "request.json")
        meta = read(root / "run.json")
        answer = read(root / "response.json")
        validate(req, answer)
        rec = read(root / "receipt.json")
        check(
            meta["request"] == digest(req) and digest(answer) == rec["response"],
            "Stale submission",
        )
        check(meta["build"] == fingerprint(), "Changed renderer")
        check(set(answer["edit"]) == set(ROLES), "Expected all roles")
        scene = {**req["task"]["scene"], **answer["edit"]}
        check(
            read(root / "render/request.json")
            == dict(task={**req["task"], "scene": scene})
            and read(root / "render/response.json") == dict(edit=scene["draw"]),
            "Wrong captured edit",
        )
        check(rec["evidence"] == evidence(root / "render"), "Stale capture")
        check(
            review["reading"].strip()
            and review["reviewer"].strip()
            and review["reviewer"].casefold().strip()
            != answer["author"].casefold().strip(),
            "Missing blind review",
        )
        if review["uncertain"] is not False:
            return "Unresolved review"
        scores = {
            **review["scores"],
            "efficiency": efficiency(rec["elapsed"], req["budgetSeconds"]),
        }
        check(
            scores.keys() == WEIGHTS.keys()
            and all(type(v) is int and 0 <= v <= 5 for v in scores.values()),
            "Invalid score",
        )
        versions.append(
            dict(
                id=req["ticket"],
                mode="independent",
                split="validation",
                role="ensemble",
                skill=digest(req["skills"]),
                requests=["ensemble"],
                policy=digest(
                    [meta["policy"], req["model"], req["budgetSeconds"], req["task"]]
                ),
            )
        )
        pair.append({**rec["evidence"], "scores": scores, "session": answer["session"]})
    return gate(*versions, [pair])
