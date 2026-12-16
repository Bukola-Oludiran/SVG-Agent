"""Apply an isolated, four-role SkillOpt proposal and verify an evaluation record."""

from pathlib import Path
from shutil import copytree
import argparse

from .motion import ROOT, ROLES, WEIGHTS, check, digest, read, write, score, gate
from .motion_patch import screen

CASES = ROOT / "examples/performance/phase-7/retakes"


def propose(source, output):
    # Same offline optimizer primitives as M89.1. No external model calls.
    from skillopt.optimizer.skill import apply_patch_with_report
    from skillopt.optimizer.clip import rank_and_select

    patches = read(CASES / "patches.json")
    check(set(patches) == set(ROLES), "Incomplete bundle")
    check(
        not output.resolve().is_relative_to(source.resolve()), "Keep proposals separate"
    )
    output.mkdir()
    report = {}
    for role in ROLES:
        p = patches[role]
        name = "svg-agent-" + role
        old = (source / name / "SKILL.md").read_text()
        patch = {"edits": [{"op": "append", "content": p["content"]}]}
        screen(dict(failure=p["evidence"], expected="Improve " + role, patch=patch))
        candidate, applied = apply_patch_with_report(
            old, rank_and_select(old, patch, max_edits=1)
        )
        check(
            applied[0]["status"] == "applied_append"
            and candidate.startswith(old.rstrip()),
            "Unexpected update",
        )
        copytree(source / name, output / name)
        path = output / name / "SKILL.md"
        path.write_text(candidate)
        report[role] = dict(
            input=digest(old.encode()),
            output=digest(candidate.encode()),
            report=applied,
        )
    write(output / "application.json", report)


def assess(rows):
    check(set(rows) == set(ROLES), "Missing held role")
    ok = True
    for row in rows.values():
        if "renderError" in row:
            check(
                row["renderError"].strip()
                and row["evidence"]["hard"] is False
                and "scores" not in row,
                "Invalid failed render",
            )
            ok = False
            continue
        check(
            row["reading"].strip() and type(row["uncertain"]) is bool,
            "Incomplete review",
        )
        rating = row["scores"]
        check(
            set(rating) == set(WEIGHTS) - {"efficiency"}
            and all(type(n) is int and 0 <= n <= 5 for n in rating.values()),
            "Invalid rating",
        )
        if (
            row["uncertain"]
            or row["evidence"]["hard"] is not True
            or min(rating.values()) < 3
        ):
            ok = False
    return ok


def replay(record):
    # Replay the published decision, never resubmit exposed cases.
    check(
        record["rules"] == digest((CASES / "rules.txt").read_bytes()), "Rules changed"
    )
    check(
        record["budgetSeconds"] == 480 and record["model"] == "Codex-GPT6",
        "Trial contract drift",
    )
    results = record["trials"]
    check(set(results) == set(ROLES) | {"ensemble"}, "Missing matched pair")
    sessions = set()
    for role, entry in results.items():
        pair = [entry["incumbent"], entry["proposal"]]
        for row in pair:
            check(row["session"] not in sessions, "Reused session")
            sessions.add(row["session"])
            scores = row["scores"]
            check(
                scores.keys() == WEIGHTS.keys()
                and all(type(v) is int and 0 <= v <= 5 for v in scores.values()),
                "Invalid score",
            )
            check(row["points"] == round(score(row) * 100, 2), "Score drift")
        a, b = entry["runs"]
        check(a["role"] == role and b["role"] == role, "Wrong role")
        for run, row in zip((a, b), pair):
            check(
                run["skill"] and 0 <= row["seconds"] <= record["budgetSeconds"],
                "Invalid trial budget",
            )
            check(
                row["scores"]["efficiency"]
                == max(0, 5 - int(5 * row["seconds"] / record["budgetSeconds"])),
                "Invalid efficiency",
            )
        reason = (
            "Unresolved review"
            if any(r["uncertain"] for r in pair)
            else gate(a, b, [pair], archived_m94=True)
        )
        check(reason == entry["reason"], "Verdict drift for " + role)
    selected = "incumbent" if any(t["reason"] for t in results.values()) else "proposal"
    check(record["selection"] == selected, "Wrong selection")
    for role in ROLES:
        ix = 0 if selected == "incumbent" else 1
        check(
            record["locked"][role] == results[role]["runs"][ix]["skill"],
            "Unbound skill",
        )
        check(
            record["held"][role]["skill"] == record["locked"][role], "Held skill drift"
        )
    ok = assess(record["held"])
    check(ok == record["passed"], "Held verdict drift")
    return {"selection": selected if ok else "incumbent", "passed": ok}


if __name__ == "__main__":
    cli = argparse.ArgumentParser()
    commands = cli.add_subparsers(dest="action", required=True)
    build = commands.add_parser("propose")
    build.add_argument("source", type=Path)
    build.add_argument("output", type=Path)
    commands.add_parser("replay")
    args = cli.parse_args()
    if args.action == "propose":
        propose(args.source, args.output)
    else:
        print(replay(read(CASES / "decision.json")))
