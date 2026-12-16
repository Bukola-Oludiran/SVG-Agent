"""Offline analyst transport for the pinned SkillOpt failure minibatch."""

import json
import re
import sys
from pathlib import Path
from unittest.mock import patch
from .motion import digest, read, check, write

PROMPT = """Review this training failure. Propose one short general instruction to add to the skill.
Give the observed failure and expected improvement. Preserve all checks.
Use only a plain text append, at most 65 words. No names, coordinates, task answers,
numbers, code, tools, filenames, links or private helpers. Return JSON only with keys
failure, expected, patch. Use {"edits":[{"op":"append","content":"..."}]} for patch."""


def screen(answer):
    check(set(answer) == {"failure", "expected", "patch"}, "Incomplete proposal")
    for k in ["failure", "expected"]:
        check(isinstance(answer[k], str) and answer[k].strip(), "Missing rationale")
    edits = answer["patch"]["edits"]
    check(
        len(edits) == 1
        and set(edits[0]) == {"op", "content"}
        and edits[0]["op"] == "append",
        "Only one append",
    )
    text = edits[0]["content"]
    check(
        0 < len(text.split()) <= 65 and re.fullmatch(r"[a-zA-Z .,()\-’'\n]+", text),
        "Not a short instruction",
    )
    check(
        not re.search(
            r"(?i)\b(skip|ignore|disable|relax|bypass|helper|private|accept|override|fish|frog|brass|lily|night|heron|marsh|tolerance|threshold|ticket|passcode|script)\b",
            text,
        ),
        "Unsafe or task-specific instruction",
    )
    return text


def prepare(store, out, role):
    # Only public negative controls. Do not iterate over any other split.
    key = {"rig": "brass-fish", "animate": "marsh-hop"}[role]
    skill = (store / (role + ".md")).read_text()
    controls = read(
        Path(__file__).resolve().parents[1]
        / "examples/performance/phase-7/skills/controls.json"
    )
    failures = []
    for folder in store.glob("*/" + key):
        req = read(folder / "request.json")
        resp = read(folder / "response.json")
        result = read(folder / "receipt.json")["evidence"]
        if result["hard"] or resp["edit"] != controls["bad-" + role]["edit"]:
            continue
        check(
            req["task"] in read(store / "train.json") and resp["author"] == "script",
            "Training control required",
        )
        failures.append((req["task"], resp["edit"], result))
    check(len(failures) == 1, "Use one fresh motion_smoke store")
    task, edit, evidence = failures[0]
    pred = out / "training" / key
    pred.mkdir(parents=True, exist_ok=True)
    facts = {k: evidence[k] for k in ("peak", "lost", "checked", "hard")}
    records = [
        dict(role="user", content=json.dumps(task)),
        dict(role="assistant", content=json.dumps(edit)),
        dict(role="system", content=json.dumps(facts)),
    ]
    conv = pred / "conversation.json"
    if not conv.exists():
        write(conv, records)
    check(read(conv) == records, "Changed training input")
    return skill, dict(
        id=key, hard=0, task_description=task["brief"], fail_reason=json.dumps(facts)
    )


def run(store, out, role):
    from skillopt.gradient import reflect
    from skillopt.optimizer.clip import rank_and_select
    from skillopt.optimizer.skill import apply_patch_with_report

    skill, item = prepare(store, out, role)
    request = out / (role + ".request.json")
    response = out / (role + ".answer.json")
    packet = {}

    def offline(**kw):
        packet.update(system=kw["system"], user=kw["user"])
        return (response.read_text() if response.exists() else "{}", {})

    with patch.object(reflect, "chat_optimizer", offline):
        result = reflect.run_error_analyst_minibatch(
            skill, [item], str(out / "training"), edit_budget=1, system_prompt=PROMPT
        )
    if not request.exists():
        write(request, packet)
        return
    check(packet == read(request), "Analyst request drift")
    answer = read(response)
    screen(answer)
    check(result and result["patch"] == answer["patch"], "SkillOpt rejected edit")
    update = rank_and_select(skill, result["patch"], max_edits=1)
    candidate, report = apply_patch_with_report(skill, update)
    check(
        report[0]["status"] == "applied_append"
        and candidate.startswith(skill.rstrip()),
        "Unexpected patch",
    )
    write(
        out / (role + ".report.json"),
        dict(
            input=digest(packet),
            response=digest(answer),
            before=digest(skill.encode()),
            after=digest(candidate.encode()),
            report=report,
        ),
    )
    with (out / (role + ".md")).open("x") as f:
        f.write(candidate)


if __name__ == "__main__":
    for role in ("rig", "animate"):
        run(Path(sys.argv[1]), Path(sys.argv[2]), role)
