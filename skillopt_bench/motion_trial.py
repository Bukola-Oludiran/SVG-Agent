"""M89.1 development trial. Keep operator receipts separate from the blind handout."""

import secrets
import time
from pathlib import Path
from .motion import check, digest, read, write, ROOT, fingerprint, WEIGHTS
from .motion_patch import screen

ROLES = ("rig", "animate")
CONDITIONS = ("base", "rig", "animate", "both")
SEEDS = (17, 53)
FAMILIES = ("pickup", "light", "heavy", "walk", "press", "overlap", "camera")
BUDGET = 300
INSTRUCTIONS = """Direct seven 2-second studies of a little mechanical mail runner. Author the pivot and timing for each. Use both supplied skill texts as guidance. Only the response below is available. No other tools or deliverables are required. Do not read external materials or run a renderer. You can use arithmetic or local Python. Give an appealing readable pose before, through and after each action. Keep the little runner on screen and away from the top edge.
Each scene is 480 by 270, frames 0 through 47, at 24 fps. The body is drawn inside translated SVG art at rest. Its rivet coordinate is in that art before translation. Supply the rotation pivot in DOCUMENT coordinates. Rotate the shell about its rivet. The parent carriage moves by MotionSpec x and y offsets from rest. Positive motion y goes UP. SVG y and world y go DOWN. Angles are clockwise degrees. A fixed articulated pickup fork follows the carriage without rotating. Its hand is at the authored reach to the right of the rivet. The engine supplies feet, eye, fork, props, camera and follower pin. The last channel rotates the loose signal flag relative to the body.
Targets below give required rivet positions in WORLD coordinates, also during a camera move. A contact is [frame,x,y]. Across consecutive targets in a contact block match the moving support exactly. All channels interpolate with sine.inOut between keys. You may key channels independently. Do not break a contact with an extra interpolated key. Tolerance is half a screen pixel. Target frames outside contact are free. Start every shot at the rest position, zero tilt and flag. Include a readable tilt of at least six degrees in each shot and a still ending from frame 40 through 47. Keep the entire shell in view. Keep the body near its support while the fork engages. Walking legs are automatic. A second long hold may be required. For similar cargo shots make the difference visible before lift-off.
Write answer.json with exactly {"ticket":string,"shots":[{"id":string,"pivot":[x,y],"x":[[frame,value],...],"y":[...],"tilt":[...],"flag":[...]}],"repairs":[short strings describing actual revisions, empty if none],"notes":short production summary}. Each of the four channels needs 1 to 15 keys starting at frame zero in strictly increasing order. Last value holds. Travel limits are 210 horizontally, 90 vertically, 28 degrees for tilt, 48 for the flag. Each shot has one independent pivot. Use only JSON. One submission, no external help or preview."""


def cases(seed):
    check(seed in SEEDS, "Unknown seed")
    out = []
    for i, name in enumerate(FAMILIES):
        large = seed == 53
        x = 115 + (i * 17 + seed) % 34
        y = 151 if not large else 144
        # Proportions, moving supports and camera changes are separate interventions.
        h = (77 if large else 60) if name in ("pickup", "walk", "overlap") else 66
        dx = 22 + (i * 13 + seed) % 33
        dy = 12 + (i * 11 + seed) % 18
        shift = 12 if large else 0

        def q(f, u=0, v=0):
            return [f, x + u, y + v]

        carry = [q(15, 28, 20), q(24, 47, -6), q(36, 142, -6), q(40, 142, -6)]
        pan = [q(16, 44, 0), q(26, 74 + shift, -12), q(36, 107, 0)]
        press = [q(18, 67), q(23, 81), q(29, 81), q(33, 67)]
        actions = [
            (
                "Pick up a parcel from a low stand. Reach, dip, lift, settle. Make a clear upward arc after contact.",
                [q(15, 42, 26), q(26, 54, -23), q(36, 68, 0)],
                [],
            ),
            (
                "Carry an almost empty case. Show an easy lift and light anticipation.",
                carry,
                [],
            ),
            (
                "Same path with dense cargo. Brace and strain before frame fifteen. Sell weight with the torso and flag.",
                carry,
                [],
            ),
            (
                "Walk to the marker and stop. Cover the distance, brake, then hold. Let the flag catch up.",
                [q(32, 166), q(40, 166)],
                [[34, 47]],
            ),
            (
                "Reach and press a spring button. Stay pinned through compression, hold and return. Then withdraw.",
                press,
                [[23, 29]],
            ),
            (
                "Snap to attention and reverse. Keep the rivet planted. Stop the body on frame twenty six. The flag must travel visibly afterwards and settle by forty.",
                [q(0), q(40)],
                [],
            ),
            (
                "Catch a moving mail slot as the camera pans. Match it through the whole ride. End at the last stop.",
                pan,
                [],
            ),
        ]
        brief, contact, holds = actions[i]
        out.append(
            dict(
                id=name,
                brief=brief,
                rivet=[x - dx, y - dy],
                translation=[dx, dy],
                heightAboveRivet=h,
                halfWidth=36,
                reach=84,
                contact=contact,
                holdsInclusive=holds,
                camera="pan and zoom" if i == 6 else "fixed",
            )
        )
    return out


def freeze(store, patches):
    store.mkdir()
    lock = dict(
        engine=fingerprint(),
        protocol=digest(Path(__file__).read_bytes()),
        skills={},
        budget=BUDGET,
        seeds=SEEDS,
        weights=WEIGHTS,
    )
    for role in ROLES:
        original = (ROOT / f"skills/svg-agent-{role}/SKILL.md").read_bytes()
        candidate = (patches / (role + ".md")).read_bytes()
        answer = read(patches / (role + ".answer.json"))
        addition = screen(answer)
        report = read(patches / (role + ".report.json"))
        check(
            report["before"] == digest(original)
            and report["after"] == digest(candidate)
            and candidate.decode().strip()
            == original.decode().rstrip() + "\n\n" + addition,
            "Skill drift",
        )
        for name, text in [("old", original), ("new", candidate)]:
            filename = f"{name}-{role}.md"
            (store / filename).write_bytes(text)
            lock["skills"][filename] = digest(text)
    for seed in SEEDS:
        write(store / f"cases-{seed}.json", cases(seed))
    write(store / "freeze.json", lock)


def issue(store, seed, condition, session):
    check(condition in CONDITIONS and seed in SEEDS, "Unknown cell")
    lock = read(store / "freeze.json")
    check(
        fingerprint() == lock["engine"]
        and digest(Path(__file__).read_bytes()) == lock["protocol"],
        "Build drift",
    )
    check(read(store / f"cases-{seed}.json") == cases(seed), "Task drift")
    folder = store / session
    check(folder.parent == store and session.isalnum(), "Invalid session")
    folder.mkdir()
    packet = {
        "ticket": secrets.token_hex(20),
        "instructions": INSTRUCTIONS,
        "cases": cases(seed),
    }
    for role in ROLES:
        key = ("new" if condition in (role, "both") else "old") + "-" + role + ".md"
        raw = (store / key).read_bytes()
        check(digest(raw) == lock["skills"][key], "Skill drift")
        packet[role] = raw.decode()
    write(folder / "request.json", packet)
    write(
        store / f"{condition}-{seed}.json",
        dict(
            session=session,
            request=digest(packet),
            issued=time.time(),
            freeze=digest(lock),
        ),
    )


if __name__ == "__main__":
    import sys

    mode, store, *args = sys.argv[1:]
    if mode == "freeze":
        freeze(Path(store), Path(args[0]))
    elif mode == "issue":
        issue(Path(store), int(args[0]), args[1], args[2])
    else:
        raise ValueError(
            "Use freeze STORE PATCHES or issue STORE SEED CONDITION SESSION"
        )
