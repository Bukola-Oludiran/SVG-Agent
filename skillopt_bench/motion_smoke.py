"""Offline M85.1 regression. No live authors, optimizer, scores or installation."""

import argparse
from pathlib import Path

from . import motion as m
from .test_motion import corpus


def smoke(root):
    fixtures = m.ROOT / "examples/performance/phase-7/skills"
    controls = m.read(fixtures / "controls.json")
    # The synthetic non-training records only exercise the split contract.
    # No private benchmark or optimizer is needed to reproduce the renderer cases.
    packs = corpus()
    packs["train"] = m.read(fixtures / "train.json")
    m.freeze(root, packs, "scripted control", 120)
    good = {}
    for name, edit in controls.items():
        role = name.removeprefix("bad-")
        negative = role != name
        raw = (root / (role + ".md")).read_bytes()
        candidate = raw + b"\nNegative control only.\n" if negative else None
        run = m.request(root, "train", role, candidate, "control")
        folder = next(run.glob("*/request.json")).parent
        ticket = m.read(folder / "request.json")["ticket"]
        m.write(
            folder / "response.json",
            dict(ticket=ticket, author="script", session=run.name, **edit),
        )
        m.capture(run)
        facts = m.receipt(folder)["evidence"]
        print(name, facts["checked"], facts["peak"], facts["lost"], flush=True)
        m.check(facts["hard"] != negative, "Unexpected result: " + name)
        if not negative:
            good[role] = run
            continue
        if role == "animate":
            m.check(
                facts["lost"] == [13, 14, 15, 16, 17] and facts["peak"] < 0.5,
                "Visibility regression",
            )
        else:
            m.check(facts["peak"] > 18, "Missed pivot regression")
        review = root / ("reject-" + role)
        review.mkdir()
        decision = m.decide(review, good[role], run)
        m.check(
            not decision["acceptedForRehearsal"]
            and (review / "selection.md").read_bytes() == raw,
            "Restore failure",
        )
    m.blind(root / "review", list(good.values()))
    print("Control checks passed. No independent score.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("root", type=Path)
    smoke(parser.parse_args().root)
