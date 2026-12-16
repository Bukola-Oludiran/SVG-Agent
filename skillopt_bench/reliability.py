"""Re-render published M94.1 development cases. No tickets, ratings or promotion."""

import argparse
from pathlib import Path

from . import motion as m

CASES = m.ROOT / "examples/performance/phase-7/reliability"


def retake(out):
    # A separate, unscored edit after blind review. The foot appears to
    # touch two frames before the scheduled contact. Compare in document
    # coordinates so the camera move cannot masquerade as a foot slide.
    base = out / "ensemble"
    dest = out / "retake"
    dest.mkdir()
    req = m.read(base / "request.json")
    row = m.read(base / "response.json")
    x = row["edit"]["animate"]["x"]
    m.check(x[-2] == [24, 0], "Landing key changed")
    x[-2][0] = 21
    row.update(
        session="retake",
        decisions=["Stop horizontal travel before the toe reaches the lid."],
        corrections=["Move the horizontal arrival from frame 24 to 21."],
    )
    m.check_draft(req, row)
    m.write(dest / "request.json", req)
    m.write(dest / "response.json", row)
    observed = m.render(dest)
    m.write(dest / "evidence.json", observed)
    m.check(observed["hard"], "Retake failed")

    def drift(folder):
        frames = m.read(folder / "trace.json")["take"]["frames"]
        return max(
            abs(pair["subject"]["document"][0] - pair["support"]["document"][0])
            for frame in frames[22:25]
            for pair in frame["measurements"]
        )

    before, after = drift(base), drift(dest)
    m.check(
        before > 8 and after < 0.001, "Expected the early landing slide to disappear"
    )
    for i in (*range(15), *range(24, 32)):
        m.check(
            (base / f"{i}.png").read_bytes() == (dest / f"{i}.png").read_bytes(),
            f"Timing edit escaped its interval at {i}",
        )
    print(
        f"Unscored landing edit. Horizontal error on 22–24 fell from {before:.4f} to {after:.4f} drawing units."
    )


def replay(out):
    records = m.read(CASES / "record.json")
    m.check(records["limits"] == m.LIMITS, "Motion contract changed")
    out.mkdir(parents=True)
    for name in ("direct", "ensemble"):
        case = m.read(CASES / (name + ".json"))
        entry = records[name]
        m.check(m.digest(case) == entry["task"], "Changed case")
        request = dict(task=case, limits=m.LIMITS, ticket="public-replay")
        if name == "ensemble":
            request["skills"] = {k: "public replay" for k in m.ROLES}
        row = dict(
            ticket="public-replay", author="replay", session=name, **entry["answer"]
        )
        m.check_draft(request)
        m.check_draft(request, row)
        dest = out / name
        dest.mkdir()
        m.write(dest / "request.json", request)
        m.write(dest / "response.json", row)
        observed = m.render(dest)
        m.write(dest / "evidence.json", observed)
        expected = entry["evidence"]
        m.check(
            observed["hard"] and expected["hard"], "Failed contact, visibility or seek"
        )
        for field in ["checked", "film"]:
            m.check(observed[field] == expected[field], f"Changed {field}")
        same = observed["renderer"] == expected["renderer"]
        if same:
            m.check(observed["pixels"] == expected["pixels"], "Frame bytes changed")
        print(
            name,
            observed["checked"],
            "contacts. Peak",
            observed["peak"],
            "px.",
            "Matched PNGs." if same else "Different renderer. Compare PNGs manually.",
        )

    retake(out)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("out", type=Path)
    replay(parser.parse_args().out)
