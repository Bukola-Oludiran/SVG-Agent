"""Blind, paired review of the two-seed development trial. No installation."""

from statistics import mean
from .motion import shadow
from pathlib import Path
import secrets
import subprocess
from .motion import check, digest, read, write, ROOT, WEIGHTS, fingerprint
from .motion_trial import (
    ROLES,
    SEEDS,
    FAMILIES,
    CONDITIONS,
    BUDGET,
    INSTRUCTIONS,
    cases,
)


def collect(root):
    lock = read(root / "freeze.json")
    check(
        lock["engine"] == fingerprint()
        and lock["protocol"]
        == digest(Path(__file__).with_name("motion_trial.py").read_bytes()),
        "Engine or protocol drift",
    )
    check(lock["budget"] == BUDGET and lock["weights"] == WEIGHTS, "Scoring drift")
    for k, v in lock["skills"].items():
        check(v == digest((root / k).read_bytes()), "Skill drift")
    rows = {}
    sessions = set()
    tickets = set()
    builds = set()
    for seed in SEEDS:
        for mode in CONDITIONS:
            meta = read(root / f"{mode}-{seed}.json")
            name = meta["session"]
            check(
                name.isalnum()
                and name not in sessions
                and meta["freeze"] == digest(lock),
                "Repeated or mismatched session",
            )
            sessions.add(name)
            work = root / name
            req = read(work / "request.json")
            check(
                meta["request"] == digest(req)
                and req["cases"] == cases(seed)
                and req["instructions"] == INSTRUCTIONS,
                "Packet drift",
            )
            for role in ROLES:
                k = ("new" if mode in (role, "both") else "old") + "-" + role + ".md"
                check(
                    digest(req[role].encode()) == lock["skills"][k], "Wrong treatment"
                )
            submission = work / "answer.json"
            reply = read(submission)
            check(
                req["ticket"] == reply["ticket"] and req["ticket"] not in tickets,
                "Ticket mismatch",
            )
            tickets.add(req["ticket"])
            elapsed = submission.stat().st_mtime - meta["issued"]
            check(0 <= elapsed <= BUDGET, "Budget exceeded")
            folder = work / "render"
            m = read(folder / "results.json")
            check(m["answer"] == digest(submission.read_bytes()), "Changed answer")
            check(
                len(m["frames"]) == 48 and all(len(r) == 7 for r in m["frames"]),
                "Incomplete trace",
            )
            check(
                m["renderer"]
                == digest((ROOT / "scripts/performance/motion-trial.mts").read_bytes()),
                "Renderer drift",
            )
            builds.add((m["browser"], m["node"]))
            check(
                m["hashes"]
                == [digest((folder / f"{i}.png").read_bytes()) for i in range(48)],
                "Changed frames",
            )
            check([r["id"] for r in m["result"]] == list(FAMILIES), "Wrong cases")
            for r in m["result"]:
                check(
                    digest((folder / (r["id"] + ".film.json")).read_bytes())
                    == r["film"],
                    "Film drift",
                )
            rows[f"{mode}-{seed}"] = dict(
                session=name,
                seconds=round(elapsed, 3),
                repairs=reply["repairs"],
                request=meta["request"],
                answer=m["answer"],
                receipt=digest(m),
                result=m["result"],
            )
    check(len(builds) == 1, "Renderer mismatch")
    return dict(freeze=lock, renderer=list(builds.pop()), rows=rows)


def handout(root):
    evidence = collect(root)
    private = root / "key.json"
    work = root / "blind"
    work.mkdir()
    rng = secrets.SystemRandom()
    ids = [(s, i, f) for s in SEEDS for i, f in enumerate(FAMILIES)]
    rng.shuffle(ids)
    key = {}
    for index, (s, i, f) in enumerate(ids):
        order = list(CONDITIONS)
        rng.shuffle(order)
        label = f"clip{index + 1:02d}"
        key[label] = dict(seed=s, family=f, order=order)
        src = []
        filters = []
        for j, mode in enumerate(order):
            name = evidence["rows"][f"{mode}-{s}"]["session"]
            src += ["-framerate", "24", "-i", str(root / name / "render/%d.png")]
            filters.append(
                f"[{j}:v]crop=480:270:{480 * (i % 3)}:{270 * (i // 3)},split[v{j}][s{j}]"
            )
            filters.append(
                f"[s{j}]select='not(mod(n,4))',scale=160:90,tile=12x1[row{j}]"
            )
        filters += [
            "[v0][v1][v2][v3]xstack=inputs=4:layout=0_0|480_0|0_270|480_270[v]",
            "[row0][row1][row2][row3]vstack=inputs=4[s]",
        ]
        subprocess.run(
            [
                "ffmpeg",
                "-v",
                "error",
                *src,
                "-filter_complex",
                ";".join(filters),
                "-map",
                "[v]",
                "-pix_fmt",
                "yuv420p",
                "-crf",
                "16",
                "-movflags",
                "+faststart",
                str(work / (label + ".mp4")),
                "-map",
                "[s]",
                "-frames:v",
                "1",
                str(work / (label + ".png")),
            ],
            check=True,
        )
        key[label]["hashes"] = [
            digest((work / (label + ext)).read_bytes()) for ext in [".mp4", ".png"]
        ]
        print(label, f, flush=True)
    write(private, key)
    write(root / "evidence.json", evidence)
    write(work / "index.json", {k: v["family"] for k, v in key.items()})


VISUAL = tuple(k for k in WEIGHTS if k != "efficiency")


def evaluate(evidence, key, ballots):
    check(
        len(ballots) >= 2 and len({digest(b) for b in ballots}) == len(ballots),
        "Need separate reviews",
    )
    check(
        len(key) == len(SEEDS) * len(FAMILIES)
        and {(v["seed"], v["family"]) for v in key.values()}
        == {(s, f) for s in SEEDS for f in FAMILIES},
        "Unmatched studies",
    )
    for ballot in ballots:
        check(set(ballot) == set(key), "Incomplete ballot")
        for v in ballot.values():
            check(
                type(v["uncertain"]) is bool
                and all(
                    isinstance(v[k], str) and v[k].strip() for k in ("note", "reading")
                ),
                "Missing reading",
            )
            check(
                len(v["scores"]) == 4
                and all(
                    len(r) == 5 and all(type(n) is int and 0 <= n <= 5 for n in r)
                    for r in v["scores"]
                ),
                "Invalid visual ratings",
            )
    rows = evidence["rows"]
    scores = {}
    for label, scene in key.items():
        family, seed, order = scene["family"], scene["seed"], scene["order"]
        check(sorted(order) == sorted(CONDITIONS), "Unmatched treatments")
        scores[label] = {}
        for j, mode in enumerate(order):
            cell = rows[f"{mode}-{seed}"]
            r = cell["result"][FAMILIES.index(family)]
            check(r["id"] == family, "Wrong family")
            vectors = [v[label]["scores"][j] for v in ballots]
            dims = {k: mean(r[i] for r in vectors) for i, k in enumerate(VISUAL)}
            visual = sum(dims[k] * WEIGHTS[k] for k in VISUAL) / 4.5
            dims["efficiency"] = 5 * (1 - cell["seconds"] / BUDGET)
            total = sum(dims[k] * w for k, w in WEIGHTS.items()) / 5
            scores[label][mode] = dict(
                visual=round(visual, 3),
                weighted=round(total, 3),
                dimensions=dims,
                passed=r["passed"],
                film=r["film"],
            )
    summary = {}
    for mode in CONDITIONS:
        deltas = {}
        regressions = []
        for label, scene in key.items():
            base, trial = scores[label]["base"], scores[label][mode]
            if mode != "base":
                if trial["film"] == base["film"]:
                    regressions.append([label, "duplicate"])
                for k in WEIGHTS:
                    if trial["dimensions"][k] < base["dimensions"][k]:
                        regressions.append([label, k])
            for who in [trial, base]:
                if not who["passed"]:
                    regressions.append([label, "technical"])
            if any(v[label]["uncertain"] for v in ballots):
                regressions.append([label, "uncertain"])
            deltas.setdefault(scene["family"], {})[str(scene["seed"])] = round(
                trial["visual"] - base["visual"], 3
            )
        sessions = [rows[f"{mode}-{s}"] for s in SEEDS]
        tests = [r for v in sessions for r in v["result"]]
        change = round(
            mean(r[mode]["weighted"] - r["base"]["weighted"] for r in scores.values()),
            3,
        )
        summary[mode] = dict(
            visual=round(mean(r[mode]["visual"] for r in scores.values()), 3),
            weighted=round(mean(r[mode]["weighted"] for r in scores.values()), 3),
            weightedChange=change,
            visualDeltaBySeed=deltas,
            seconds=[v["seconds"] for v in sessions],
            repairs=sum(len(v["repairs"]) for v in sessions),
            checked=sum(v["checked"] for v in tests),
            contactMisses=sum(v["miss"] for v in tests),
            holdMisses=sum(v["holds"] for v in tests),
            lostFrames=sum(v["lost"] for v in tests),
            passed=sum(v["passed"] for v in tests),
            flags=regressions,
            decision="incumbent"
            if mode == "base"
            else "reject"
            if regressions or change <= 0
            else "rehearsal only",
        )
    return dict(
        summary=summary,
        scores=scores,
        reviewers=[digest(v) for v in ballots],
        key=digest(key),
        evidence=digest(evidence),
    )


def decide(root, out, reviewers):
    evidence = collect(root)
    check(evidence == read(root / "evidence.json"), "Capture changed")
    key = read(root / "key.json")
    for label, scene in key.items():
        check(label in {f"clip{i:02d}" for i in range(1, 15)}, "Invalid clip")
        check(
            scene["hashes"]
            == [
                digest((root / "blind" / (label + ext)).read_bytes())
                for ext in [".mp4", ".png"]
            ],
            "Changed review media",
        )
    results = evaluate(evidence, key, [read(p) for p in reviewers])
    out.mkdir()
    for mode in CONDITIONS[1:]:
        for role in ROLES:
            if mode not in (role, "both"):
                continue
            dest = out / (mode + "-" + role)
            dest.mkdir()
            raw = (root / ("old-" + role + ".md")).read_bytes()
            candidate = (root / ("new-" + role + ".md")).read_bytes()
            reason = results["summary"][mode]["decision"]
            shadow(dest, raw, candidate, reason if reason == "reject" else None)
            check(
                (dest / "selection.md").read_bytes()
                == (raw if reason == "reject" else candidate),
                "Rollback failed",
            )
    write(out / "decision.json", results)


def rescore(store):
    evidence = read(store / "evidence.json")
    results = evaluate(
        evidence,
        read(store / "key.json"),
        [read(store / (name + ".json")) for name in ("coral", "slate")],
    )
    check(results == read(store / "decision.json"), "Archived decision drift")
    return results


if __name__ == "__main__":
    import sys

    mode, store, *args = sys.argv[1:]
    if mode == "rescore":
        for name, summary in rescore(Path(store))["summary"].items():
            print(name, summary["visual"], summary["decision"])
    elif mode == "blind":
        handout(Path(store))
    elif mode == "decide":
        decide(Path(store), Path(args[0]), [Path(p) for p in args[1:]])
    else:
        raise ValueError("Use blind STORE or decide STORE OUT REVIEW REVIEW ...")
