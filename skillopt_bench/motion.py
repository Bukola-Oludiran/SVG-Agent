"""Local motion evaluation. The custodian owns this process and the private store."""

from __future__ import annotations

import argparse
import base64
import hashlib
import json
import os
from pathlib import Path
import random
import re
import secrets
import subprocess
import time

ROOT = Path(__file__).resolve().parents[1]
ROLES = ("draw", "rig", "animate", "direct")
SPLITS = ("train", "validation", "sealed")
WEIGHTS = dict(acting=25, timing=20, drawing=20, physics=15, staging=10, efficiency=10)
PIN = "61735e3922efc2b90c6d6cab561e62e98452ca90"
LIMITS = json.loads((ROOT / "skillopt_bench/motion-contract.json").read_bytes())


def instructions(ensemble=False):
    fields = (
        "Supply exactly draw, rig, animate and direct in edit. Record handoffs in decisions."
        if ensemble
        else "Replace only scene[role]. Put its new value in edit."
    )
    return f"""{fields}
Send response.json with exactly ticket, author, session, decisions (nonempty list
of short production notes), corrections (list), and edit. No code.
Work at 480x270, 24 fps, frames 0 to {LIMITS["frames"] - 1} inclusive. Paint back, support then draw.
Each layer has 1 to {LIMITS["maxPaths"]} [unique-id,#rrggbb,path-data] entries. Use a lowercase
letter then up to 50 lowercase letters, digits or hyphens. Reserve subject, support
and back. Start each path with M or m. Use standard SVG path commands, decimal
numbers without exponents, spaces and commas. Limit each path to {LIMITS["maxPathLength"]} characters.
rig is the subject pivot [x,y]. animate contains x,y offsets and rotation in degrees
as [frame,value] keys. Positive motion y is UP. SVG points and camera y are down.
direct uses [frame,centerX,centerY,zoom] keys. Zoom range {LIMITS["minZoom"]} to {LIMITS["maxZoom"]} inclusive.
Limit absolute pivot, point, camera center, offset and rotation values to {LIMITS["maxMagnitude"]}.
Start each channel at frame 0. Use strictly increasing integer frames and sine.inOut.
Keep the subject tip visible throughout. Paint a solid square extending {LIMITS["inset"]} unit in each direction
around tip in draw and mark in support. Never place a landmark on an edge.
Keep mark in frame during contact.
Keep tip on mark in [start,end), tolerance {LIMITS["tolerance"]} screen px.
State visible decisions only. Report actual fixes and any limitations."""


RULES = instructions()


def check(ok, message):
    if not ok:
        raise ValueError(message)


def encode(obj):
    return json.dumps(obj, sort_keys=True, ensure_ascii=False, allow_nan=False).encode()


def digest(obj):
    return hashlib.sha256(obj if isinstance(obj, bytes) else encode(obj)).hexdigest()


def read(path):
    return json.loads(path.read_bytes())


def write(path, obj):
    with path.open("xb") as f:
        f.write(encode(obj))


def string(value):
    return isinstance(value, str) and bool(value.strip())


def fingerprint():
    # Include working bytes even when HEAD is clean or a file is untracked.
    files = [
        ROOT / p
        for p in (
            "package-lock.json",
            "scripts/performance/skill-capture.mts",
            "scripts/performance/switch.mts",
            "scripts/performance/skill-scene.mts",
            "scripts/performance/skill-check.mts",
            "skillopt_bench/motion-contract.json",
            "skillopt_bench/ensemble.py",
            "scripts/review/trace-cli.mts",
            "skillopt_bench/motion.py",
            "skillopt_bench/motion_adapter.py",
            "skillopt_bench/blind.html",
        )
    ]
    files += list((ROOT / "src").rglob("*.ts"))
    files += [
        f
        for f in (ROOT / "skills").glob("svg-agent-*/**/*")
        if f.is_file() and not f.name.startswith(".")
    ]
    return digest({str(p.relative_to(ROOT)): digest(p.read_bytes()) for p in files})


def partitions(packs):
    check(set(packs) == set(SPLITS), "Need three splits")
    seen = {}
    ids = set()
    for split, tasks in packs.items():
        check({t["role"] for t in tasks} == set(ROLES), "Need all four roles per split")
        for t in tasks:
            check(
                re.fullmatch("[a-z][a-z0-9-]{0,48}", t["id"]) and t["id"] not in ids,
                "Invalid or repeated id",
            )
            ids.add(t["id"])
            check(
                string(t["brief"]) and string(t["family"]) and string(t["source"]),
                "Missing lineage",
            )
            for field in ("family", "source", "scene"):
                value = t[field] if field == "scene" else t[field].strip().casefold()
                check(
                    seen.setdefault((field, digest(value)), split) == split,
                    "Split leakage: " + field,
                )


def freeze(root, packs, model, budget):
    partitions(packs)
    check(string(model) and budget > 0, "Model and time budget required")
    root.mkdir(mode=0o700, parents=True)
    skills = {}
    for role in ROLES:
        raw = (ROOT / "skills" / ("svg-agent-" + role) / "SKILL.md").read_bytes()
        skills[role] = digest(raw)
        (root / (role + ".md")).write_bytes(raw)
    revision = subprocess.run(
        ["git", "rev-parse", "HEAD"],
        cwd=ROOT,
        text=True,
        capture_output=True,
        check=False,
    )
    for split in SPLITS:
        write(root / (split + ".json"), packs[split])
    policy = dict(
        version=LIMITS["version"],
        revision=revision.stdout.strip() or "snapshot",
        upstream=PIN,
        build=fingerprint(),
        weights=WEIGHTS,
        skills=skills,
        model=model,
        budgetSeconds=budget,
        splits={k: digest(v) for k, v in packs.items()},
    )
    write(root / "policy.json", policy)
    return policy


def context(root, split, role):
    policy = read(root / "policy.json")
    check(split in SPLITS and role in ROLES, "Unknown split or skill")
    check(
        policy["build"] == fingerprint() and policy["weights"] == WEIGHTS,
        "Build drift. Freeze again",
    )
    tasks = read(root / (split + ".json"))
    check(digest(tasks) == policy["splits"][split], "Split drift")
    return policy, [t for t in tasks if t["role"] == role]


def preflight(tasks, *, ensemble=False, response=None):
    """Use the capture schema before allocating a ticket or rendering a draft."""
    cases = [dict(task=t, ensemble=ensemble) for t in tasks]
    if response is not None:
        check(len(cases) == 1, "Expected a single response")
        cases[0]["edit"] = response["edit"]
    result = subprocess.run(
        ["node", "--import", "tsx", "scripts/performance/skill-check.mts"],
        input=encode(cases),
        cwd=ROOT,
        capture_output=True,
        timeout=60,
    )
    if result.returncode:
        if not result.stdout:
            raise RuntimeError(result.stderr.decode())
        issue = json.loads(result.stdout)
        kind = "Invalid fixture" if response is None else "Invalid edit"
        raise ValueError(f"{kind} {issue['id']}: {issue['details']}")


_ABSENT = object()


def check_draft(req, response=_ABSENT):
    check(req["limits"] == LIMITS, "Contract drift")
    if response is not _ABSENT:
        validate(req, response)
    else:
        response = None
    preflight(
        [req["task"]],
        ensemble="skills" in req,
        response=response,
    )


def request(root, split, role, skill=None, mode="assisted", selected=None):
    policy, tasks = context(root, split, role)
    baseline = (root / (role + ".md")).read_bytes()
    check(digest(baseline) == policy["skills"][role], "Baseline drift")
    raw = baseline if skill is None else skill
    check(
        string(raw.decode()) and mode in ("assisted", "independent", "control"),
        "Invalid skill or mode",
    )
    if selected is not None:
        check(split == "train", "Subsets only in training")
        tasks = [t for t in tasks if t["id"] in selected]
        check(
            tasks and {t["id"] for t in tasks} == set(selected),
            "Unknown training tasks",
        )
    uid = secrets.token_hex(16)
    run = root / uid
    if split == "sealed":
        lock = read(root / "lock.json")
        check(
            lock["policy"] == digest(policy)
            and lock["skills"][role] == digest(raw)
            and mode == "independent",
            "Final skill not locked",
        )
    preflight(tasks)
    if split == "sealed":
        write(root / (role + ".opened"), uid)
    run.mkdir()
    hashes = {}
    for task in tasks:
        folder = run / task["id"]
        folder.mkdir()
        req = dict(
            ticket=secrets.token_hex(24),
            task=task,
            skill=raw.decode(),
            instructions=RULES,
            limits=LIMITS,
            model=policy["model"],
            budgetSeconds=policy["budgetSeconds"],
        )
        write(folder / "request.json", req)
        hashes[task["id"]] = digest(req)
    write(
        run / "run.json",
        dict(
            id=uid,
            mode=mode,
            split=split,
            role=role,
            policy=digest(policy),
            skill=digest(raw),
            issued=time.time(),
            requests=hashes,
        ),
    )
    return run


def verify(run):
    meta = read(run / "run.json")
    policy, tasks = context(run.parent, meta["split"], meta["role"])
    indexed = {t["id"]: t for t in tasks}
    check(meta["policy"] == digest(policy) and run.name == meta["id"], "Stale run")
    if meta["split"] != "train":
        check(set(meta["requests"]) == set(indexed), "Missing tasks")
    for key, expected in meta["requests"].items():
        req = read(run / key / "request.json")
        check(
            digest(req) == expected
            and req["task"] == indexed[key]
            and digest(req["skill"].encode()) == meta["skill"],
            "Request drift",
        )
    return meta


def validate(req, res):
    check(
        isinstance(res, dict)
        and set(res)
        == {"ticket", "author", "session", "decisions", "corrections", "edit"}
        and res["ticket"] == req["ticket"],
        "Stale or malformed response",
    )
    check(string(res["author"]) and string(res["session"]), "Missing provenance")
    for k in ("decisions", "corrections"):
        check(
            isinstance(res[k], list) and all(map(string, res[k])),
            "Invalid evidence log",
        )
    check(res["decisions"], "Missing decision")
    scene = req["task"]["scene"]
    original = (
        {k: scene[k] for k in ROLES} if "skills" in req else scene[req["task"]["role"]]
    )
    check(res["edit"] != original, "Unchanged answer")


def evidence(folder):
    trace = read(folder / "trace.json")
    metrics = trace["metrics"]
    take = trace["take"]
    film = (folder / "film.json").read_bytes()
    check(digest(film) == take["sourceHash"], "Film drift")
    frames = range(LIMITS["frames"])
    hashes = [digest((folder / f"{f}.png").read_bytes()) for f in frames]
    check(
        hashes == trace["hashes"]
        and [r["frame"] for r in take["frames"]] == list(frames),
        "Incomplete or changed frames",
    )
    req = read(folder / "request.json")
    a, b = req["task"]["scene"]["contact"]
    support_lost = [
        r["frame"]
        for r in take["frames"]
        if a <= r["frame"] < b
        and r["measurements"][0]["support"]["visibility"] not in ("visible", "overlap")
    ]
    lost = [
        r["frame"]
        for r in take["frames"]
        if r["measurements"][0]["subject"]["visibility"] not in ("visible", "overlap")
    ]
    ok = (
        not lost
        and not support_lost
        and metrics["ok"]
        and not trace["mismatch"]
        and not metrics["runs"]
        and metrics["checked"] == b - a
        and len(metrics["samples"]) == len(frames)
        and metrics["peak"] <= LIMITS["tolerance"]
    )
    return dict(
        hard=bool(ok),
        lost=lost,
        supportLost=support_lost,
        checked=metrics["checked"],
        peak=metrics.get("peak"),
        renderer=[trace["chromium"], trace["node"]],
        trace=digest(trace),
        film=take["sourceHash"],
        pixels=digest(hashes),
        response=digest(read(folder / "response.json")),
    )


def render(folder):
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
    return evidence(folder)


def capture(run):
    meta = verify(run)
    for key in meta["requests"]:
        folder = run / key
        req = read(folder / "request.json")
        answer = folder / "response.json"
        if (folder / "receipt.json").exists():
            receipt(folder)
            continue
        raw = answer.read_bytes()
        if meta["split"] == "sealed":
            # Bind even a malformed final submission. Dry runs use check_draft.
            attempt = folder / "attempt.json"
            if not attempt.exists():
                write(attempt, digest(raw))
            check(read(attempt) == digest(raw), "Sealed submission changed")
        response = json.loads(raw)
        check_draft(req, response)
        elapsed = answer.stat().st_mtime - meta["issued"]
        check(0 <= elapsed <= req["budgetSeconds"], "Response outside budget")
        before = digest(response)
        start = time.monotonic()
        row = render(folder)
        check(before == row["response"], "Answer changed while capturing")
        write(
            folder / "receipt.json",
            dict(evidence=row, elapsed=elapsed, render=time.monotonic() - start),
        )
    verify(run)


def receipt(folder):
    req, res = read(folder / "request.json"), read(folder / "response.json")
    validate(req, res)
    rec = read(folder / "receipt.json")
    check(rec["evidence"] == evidence(folder), "Capture drift")
    return rec


def blind(out, runs):
    out.mkdir()
    mapping, clips = {}, []
    for run in runs:
        meta = verify(run)
        check(
            run.parent.resolve() == out.parent.resolve(),
            "Keep review in the same store",
        )
        for key in meta["requests"]:
            folder = run / key
            rec = receipt(folder)
            code = secrets.token_hex(8)
            mapping[code] = [run.name, key, digest(rec), digest(meta)]
            res = read(folder / "response.json")
            clips.append(
                dict(
                    code=code,
                    seconds=(
                        round(rec["elapsed"], 1)
                        if meta["mode"] == "independent"
                        else None
                    ),
                    fixes=len(res["corrections"]),
                    frames=[
                        base64.b64encode((folder / f"{f}.png").read_bytes()).decode()
                        for f in range(LIMITS["frames"])
                    ],
                )
            )
    random.SystemRandom().shuffle(clips)
    token = secrets.token_hex(16)
    payload = dict(token=token, clips=clips, weights=WEIGHTS)
    template = Path(__file__).with_name("blind.html").read_text()
    (out / "review.html").write_text(
        template.replace("__PACK__", encode(payload).decode())
    )
    write(out / "private.json", dict(token=token, mapping=mapping))


def ratings(out, runs):
    sealed = read(out / "private.json")
    ballot = read(out / "ballot.json")
    check(
        ballot["token"] == sealed["token"]
        and string(ballot["reviewer"])
        and ballot["independent"] is True,
        "Missing independent review",
    )
    check(set(ballot["answers"]) == set(sealed["mapping"]), "Incomplete review")
    records = {}
    paths = {r.name: r for r in runs}
    metas = {r.name: verify(r) for r in runs}
    for code, (uid, key, receipt_hash, run_hash) in sealed["mapping"].items():
        folder = paths[uid] / key
        check(
            digest(metas[uid]) == run_hash and digest(receipt(folder)) == receipt_hash,
            "Stale evidence",
        )
        check(
            ballot["reviewer"].strip().casefold()
            != read(folder / "response.json")["author"].strip().casefold(),
            "Self review",
        )
        row = ballot["answers"][code]
        check(string(row["reading"]) and row["uncertain"] is False, "Unresolved review")
        scores = row["scores"]
        check(
            set(scores) == set(WEIGHTS)
            and all(type(v) is int and 0 <= v <= 5 for v in scores.values()),
            "All six ratings must be integers from 0 to 5",
        )
        records[uid, key] = row
    check(
        set(records) == {(uid, k) for uid, m in metas.items() for k in m["requests"]},
        "Unmatched review",
    )
    return records


def score(row):
    return sum(row["scores"][k] * w for k, w in WEIGHTS.items()) / 500


def gate(a, b, rows, *, archived_m94=False):
    # Only matched, independently authored validation trials can select a sandbox candidate.
    if a["mode"] != "independent" or b["mode"] != "independent":
        return "Assisted or replay evidence"
    if a["split"] != "validation" or b["split"] != "validation":
        return "Requires validation"
    if (
        a["policy"] != b["policy"]
        or a["role"] != b["role"]
        or set(a["requests"]) != set(b["requests"])
    ):
        return "Unmatched inputs"
    if a["skill"] == b["skill"] or a["id"] == b["id"] or not rows:
        return "No fresh candidate"
    gain = 0
    for old, new in rows:
        if not old["hard"] or not new["hard"]:
            return "Technical failure"
        if old["renderer"] != new["renderer"] or old["session"] == new["session"]:
            return "Unmatched renderer or reused session"
        if old["film"] == new["film"]:
            return "Unchanged render source"
        if not archived_m94 and old["pixels"] == new["pixels"]:
            return "Unchanged pixels"
        if any(new["scores"][k] < old["scores"][k] for k in WEIGHTS):
            return "Regression"
        # Queue time can affect elapsed scores. Require a visual improvement.
        gain += sum(
            (new["scores"][k] - old["scores"][k]) * w
            for k, w in WEIGHTS.items()
            if archived_m94 or k != "efficiency"
        )
    return None if gain > 0 else "No gain"


def shadow(out, baseline, candidate, reason):
    # Trial file only. The checkout and the installed skill are never destinations.
    active = out / "selection.md"
    with active.open("xb") as f:
        f.write(baseline)
    try:
        for name, raw in [("trial", candidate)] + (
            [("restore", baseline)] if reason else []
        ):
            tmp = out / (name + ".tmp")
            with tmp.open("xb") as f:
                f.write(raw)
            os.replace(tmp, active)
        check(
            active.read_bytes() == (baseline if reason else candidate),
            "Selection mismatch",
        )
    except BaseException:
        active.write_bytes(baseline)
        raise


def decide(out, before, after):
    check(
        out.parent.resolve() == before.parent.resolve() == after.parent.resolve(),
        "Mixed stores",
    )
    a, b = verify(before), verify(after)
    policy = read(out.parent / "policy.json")
    check(a["skill"] == policy["skills"][a["role"]], "Wrong incumbent")
    check(
        a["role"] == b["role"] and set(a["requests"]) == set(b["requests"]),
        "Different trials",
    )
    material = [
        (r / next(iter(a["requests"])) / "request.json") for r in (before, after)
    ]
    rows = []
    for key in a["requests"]:
        pair = []
        for r in (before, after):
            folder = r / key
            pair.append(
                dict(
                    **receipt(folder)["evidence"],
                    session=read(folder / "response.json")["session"],
                )
            )
        rows.append(pair)
    reason = (
        "Technical failure"
        if not all(item["hard"] for row in rows for item in row)
        else None
    )
    if not reason:
        votes = ratings(out, [before, after])
        for key, pair in zip(a["requests"], rows):
            for item, r in zip(pair, (before, after)):
                item["scores"] = votes[r.name, key]["scores"]
        reason = gate(a, b, rows)
    shadow(out, *(read(p)["skill"].encode() for p in material), reason)
    result = dict(
        acceptedForRehearsal=reason is None,
        reason=reason,
        selected=digest((out / "selection.md").read_bytes()),
        incumbent=a["skill"],
        candidate=b["skill"],
        runs=[a["id"], b["id"]],
        evidence=rows,
    )
    write(out / "decision.json", result)
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    subs = parser.add_subparsers(dest="op", required=True)
    p = subs.add_parser(
        "check", help="Check a request or draft without rendering or submitting"
    )
    p.add_argument("request", type=Path)
    p.add_argument("draft", type=Path, nargs="?")
    p = subs.add_parser("freeze")
    p.add_argument("root", type=Path)
    p.add_argument(
        "packs", type=Path, nargs=3, help="train, validation, sealed in order"
    )
    p.add_argument("--model", required=True)
    p.add_argument("--budget", type=int, default=1800)
    p = subs.add_parser("request")
    p.add_argument("root", type=Path)
    p.add_argument("split", choices=SPLITS)
    p.add_argument("role", choices=ROLES)
    p.add_argument("--skill", type=Path)
    p.add_argument(
        "--mode", choices=["control", "assisted", "independent"], default="assisted"
    )
    p = subs.add_parser("lock")
    p.add_argument("root", type=Path)
    p.add_argument("skills", nargs=4, type=Path, help="draw, rig, animate, direct")
    subs.add_parser("capture").add_argument("run", type=Path)
    for name, n in [("blind", "+"), ("decide", 2)]:
        p = subs.add_parser(name)
        p.add_argument("out", type=Path)
        p.add_argument("runs", type=Path, nargs=n)
    args = parser.parse_args()
    if args.op == "check":
        try:
            check_draft(read(args.request), read(args.draft) if args.draft else _ABSENT)
        except (KeyError, ValueError) as err:
            parser.error(str(err))
        print("Preflight passed. Capture still checks motion, visibility and contact.")
    elif args.op == "freeze":
        print(
            freeze(
                args.root,
                {k: read(v) for k, v in zip(SPLITS, args.packs)},
                args.model,
                args.budget,
            )
        )
    elif args.op == "request":
        print(
            request(
                args.root,
                args.split,
                args.role,
                args.skill.read_bytes() if args.skill else None,
                args.mode,
            )
        )
    elif args.op == "capture":
        capture(args.run)
    elif args.op == "lock":
        write(
            args.root / "lock.json",
            dict(
                policy=digest(read(args.root / "policy.json")),
                skills={k: digest(p.read_bytes()) for k, p in zip(ROLES, args.skills)},
            ),
        )
    elif args.op == "blind":
        blind(args.out, args.runs)
    else:
        print(decide(args.out, *args.runs)["reason"] or "Eligible for rehearsal only")


if __name__ == "__main__":
    main()
