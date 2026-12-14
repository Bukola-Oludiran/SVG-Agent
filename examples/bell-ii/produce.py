"""Build a 24 fps film from two SVG-Agent lighting passes of the same valley."""

import json, math, sys, gzip
from copy import deepcopy
from pathlib import Path
from xml.etree import ElementTree as ET

from scipy.interpolate import PchipInterpolator

ET.register_namespace("", "http://www.w3.org/2000/svg")
here = Path(__file__).parent
boards = json.loads((here / "boards.json").read_text())
fps = 24
fade_start = 58.25
fade_end = 59.95


def save(path, value):
    path.write_text(json.dumps(value, separators=(",", ":")))


def crane(name, cap):
    # Each feather has its own edge. Wing strokes pivot around the breast.
    def wing(side, shade):
        tips = "".join(
            f'<path d="M{-25+i*4} -41 Q{-48+i*5} {-51-i*3} {-69+i*7} {-57-i*4} Q{-58+i*7} {-43-i*3} {-32+i*5} -24Z" fill="{shade}" stroke="#617193" stroke-width=".48"/>'
            for i in range(8)
        )
        veins = "".join(
            f'<path d="M-3 -7 Q{-11-i*3} -20 {-11-i*6} {-44+i*3}" stroke="#7791a6" fill="none" stroke-width=".8"/>'
            for i in range(5)
        )
        return f'<g id="{name}-{side}">{tips}<path d="M9 4Q10 -34 -17 -64Q-32 -58 -48 -36Q-37 -32 -31 -22Q-20 -4 0 6Z" fill="#eef8fd" stroke="{shade}" stroke-width="1.5"/>{veins}<path d="M7 2Q7 -32 -17 -64" stroke="#ffda91" stroke-width="2" fill="none"/></g>'

    return f"""<g id="{name}" data-motion-units="document" transform="translate(1060 660)">
    {wing('far','#536388')}
    <path d="M-12 3L-73 8L-82 6M-13 5L-65 12L-77 11" fill="none" stroke="#202544" stroke-width="2"/>
    <path d="M0 -5L-53 -3L-38 1L-50 6L-12 6Z" fill="#1a2446"/>
    <path d="M-42 1Q-8 -15 15 -5Q26 -1 42 -9Q54 -17 59 -9L82 -8L59 -5C44 -5 35 7 15 7Q-5 16 -42 1Z" fill="#fff9e8" stroke="#182144" stroke-width="1.6"/>
    <path d="M8 4Q27 4 44 -8L57 -9Q53 -4 44 -3Q27 9 8 7Z" fill="#1a2446"/>
    <path d="M43 -10Q53 -20 60 -9Z" fill="{cap}"/><circle cx="54" cy="-9" r="1.6" fill="#101428"/>
    <path d="M60 -9L82 -8L60 -6Z" fill="#ec974a"/>
    {wing('near','#121e45')}</g>"""


def weather():
    # Overlapping scallops and thin streaks move as a single bank across the cut.
    ridges = "".join(
        f'<ellipse cx="{135+180*(i%16)}" cy="{90+190*(i//16)}" rx="{147+i%5*22}" ry="{125+i%4*28}" fill="#bfd1eb" opacity=".17"/>'
        for i in range(96)
    )
    return f"""<g id="bank" data-motion-units="document">
    <path fill="url(#veil)" d="M0 -400H2850V2400H0Z"/>{ridges}</g>"""


def project(path, layers):
    root = ET.fromstring(gzip.decompress(path.read_bytes()))
    elements = {e.get("id"): e for e in root.iter() if e.get("id")}
    for key in ["plane-flock", "plane-nearCranes", "plane-embers"]:
        root.remove(elements[key])
    root[0].append(
        ET.fromstring(
            '<linearGradient id="veil"><stop stop-color="#bbd6f5" stop-opacity="0"/><stop offset=".16" stop-color="#f2e6dc"/><stop offset=".84" stop-color="#a5bedc"/><stop offset="1" stop-color="#bad9f1" stop-opacity="0"/></linearGradient>'
        )
    )
    for name, cap in [("ember", "#e53223"), ("pearl", "#fba443")]:
        bird = ET.fromstring(crane(name, cap))
        if name == "ember":
            root.insert(list(root).index(elements["flightPath"]), bird)
        else:
            root.append(bird)
    # A separate near plane sweeps past the tracking camera.
    root.append(
        ET.fromstring(
            """<g id="watchlight" data-motion-units="document">
    <path d="M-44 -300H44V440Q45 472 390 430L366 458Q158 498 38 479L-41 478Q-175 499 -365 458L-390 430Q-47 470 -44 440Z" fill="#17223d" stroke="#7b3434" stroke-width="5"/>
    <path d="M-354 455Q0 503 354 455" stroke="#ffa454" stroke-width="4" fill="none"/>
    <path d="M-6 470H6V530H-6ZM-2 614H2L8 677H-8Z" fill="#862f2b"/>
    <path d="M0 469V525M0 607V656" stroke="#ffbb56" stroke-width="2" fill="none"/>
    <rect x="-37" y="519" width="74" height="97" rx="31" fill="url(#lantern-glow)" stroke="#321833" stroke-width="4"/>
    <path d="M-35 547H35M-37 557H37M-37 580H37M-34 590H34M-15 520Q-28 567 -15 613M15 520Q28 567 15 613" stroke="#bd4c2b" stroke-width="2" fill="none"/>
    <path d="M-22 520H22M-22 615H22" stroke="#221736" stroke-width="10"/>
    <circle cy="568" r="17" fill="#9f3927"/><path d="M0 554L4 564L14 568L4 572L0 582L-4 572L-14 568L-4 564Z" fill="#ffd478"/>
    </g>"""
        )
    )
    root[0].append(
        ET.fromstring(
            '<radialGradient id="lantern-glow"><stop stop-color="#fff8bf"/><stop offset=".6" stop-color="#ffb447"/><stop offset="1" stop-color="#f06936"/></radialGradient>'
        )
    )
    root.append(ET.fromstring(weather()))
    root.append(
        ET.fromstring(
            '<rect id="dusk" x="-300" y="-500" width="3000" height="3000" fill="#071129"/>'
        )
    )
    svg = ET.tostring(root, encoding="unicode")
    tracks = []

    def key(target, prop, values, pivot=None, ease="sine.inOut"):
        track = dict(
            id=target + "-" + prop,
            target=target,
            property=prop,
            keys=[dict(time=t, value=v, ease=ease) for t, v in values],
        )
        if pivot:
            track["pivot"] = dict(
                kind="point", space="document", x=pivot[0], y=pivot[1]
            )
        tracks.append(track)

    key("watchlight", "x", [(0, 2690), (10, 2690), (13.9, -670), (60, -670)])
    for t in layers:
        if "travel" in t:
            key(t["target"], "x", [(0, 0), (60, t["travel"])], ease="linear")
        else:
            tracks.append(t)
    # Linked tail, fluke, fins and carrier with a delayed response at the tip.
    for target, pivot, amp, period, lag in [
        ("peduncle", (741, 983), 10, 6.6, 0),
        ("flukes", (436, 929), 15, 6.6, 1.05),
        ("wing", (1166, 1053), 19, 7, 0.48),
        ("distantFin", (1262, 1116), 14, 7, 2.55),
    ]:
        key(
            target,
            "rotation",
            [
                (i / 8, round(amp * math.sin(math.tau * (i / 8 - lag) / period), 4))
                for i in range(481)
            ],
            pivot,
            "linear",
        )
    key(
        "leviathan",
        "rotation",
        [
            (0, 0),
            (9, 0),
            (16, -1),
            (19, 1),
            (22, -2),
            (27, 3),
            (31, -1),
            (36, 2),
            (42, -4),
            (47, 3),
            (52, -1),
            (56, 2),
            (60, -2),
        ],
        (1030, 960),
    )
    key(
        "leviathan",
        "y",
        [
            (0, 0),
            (5, 6),
            (9, -4),
            (14, 13),
            (18, 0),
            (20, 6),
            (25, 41),
            (29, -23),
            (34, 45),
            (38, -29),
            (44, 4),
            (47, 42),
            (51, -26),
            (54, 8),
            (58, 43),
            (60, 30),
        ],
    )
    key(
        "leviathan",
        "x",
        [
            (0, 0),
            (18, -8),
            (22, 5),
            (30, 35),
            (37, -62),
            (44, -21),
            (52, 40),
            (54, 52),
            (60, 279),
        ],
    )
    for axis in ["scaleX", "scaleY"]:
        key(
            "flightPath",
            axis,
            [
                (0, 0.94),
                (24, 0.94),
                (30, 0.86),
                (38, 0.84),
                (48, 0.84),
                (54, 0.78),
                (60, 0.48),
            ],
            (960, 960),
        )
    key(
        "iris",
        "scaleY",
        [
            (0, 1),
            (19.32, 1),
            (19.5, 0.04),
            (19.64, 0.05),
            (20, 1.12),
            (21, 1),
            (36, 1),
            (36.18, 0.06),
            (36.4, 1),
            (48, 1),
            (48.25, 0.06),
            (48.6, 1),
            (60, 1),
        ],
        (1321, 994),
    )
    key(
        "bonsho",
        "rotation",
        [
            (0, -4),
            (0.46, -14),
            (1, 18),
            (1.75, -15),
            (2.5, 12),
            (3.25, -10),
            (4, 8),
            (4.75, -6),
            (5.5, 5),
            (6.25, -4),
            (7, 3),
            (8, 0),
            (18, 3),
            (23, -6),
            (24, 12),
            (25, -9),
            (26, 7),
            (27, -4),
            (28, 2),
            (29, 0),
            (52, 0),
            (53.5, -12),
            (54.5, 16),
            (55.5, -11),
            (56.5, 8),
            (57.5, -5),
            (58.5, 3),
            (60, 0),
        ],
        (968, 613.51716),
    )
    for name, route, period in [
        (
            "ember",
            [
                (0, 1009, 252, 0.145),
                (8, 1039, 249, 0.145),
                (8.4, 1040, 251, 0.143),
                (9.4, 1084, 209, 0.23),
                (11.2, 1165, 149, 0.33),
                (13, 1267, 225, 0.43),
                (15, 1362, 240, 0.53),
                (18, 1507, 291, 0.69),
                (21, 1740, 380, 0.63),
                (25, 1710, 358, 0.32),
                (30, 1450, 409, 0.26),
                (34, 1412, 297, 0.37),
                (38, 1518, 362, 0.51),
                (42, 1660, 250, 0.58),
                (46, 1500, 335, 0.6),
                (48, 1460, 310, 0.93),
                (50, 1660, 379, 1.73),
                (52, 2290, 552, 2.8),
                (60, 3300, 500, 2),
            ],
            1.34,
        ),
        (
            "pearl",
            [
                (0, -440, 593, 0.7),
                (30, -210, 603, 0.68),
                (32, 477, 523, 0.91),
                (34, 1005, 414, 0.86),
                (36, 1420, 359, 0.73),
                (38, 1632, 268, 0.51),
                (41, 1790, 308, 0.46),
                (45, 1635, 256, 0.34),
                (49, 1642, 222, 0.31),
                (53, 1700, 299, 0.28),
                (56, 1630, 352, 0.22),
                (60, 1510, 378, 0.13),
            ],
            1.63,
        ),
    ]:
        pivot = (1060, 660)
        for j, prop in enumerate(["x", "y", "scaleX", "scaleY"]):
            values = [
                (t, (x - 1060, 240 - y, size, size)[j]) for t, x, y, size in route
            ]
            curve = PchipInterpolator(*zip(*values))
            key(
                name,
                prop,
                [(i / 12, round(float(curve(i / 12)), 5)) for i in range(721)],
                pivot if j >= 2 else None,
                "linear",
            )
        for side, delay in [("near", 0), ("far", 0.13)]:
            for prop in ("scaleY", "rotation"):

                def beat(t):
                    phase = math.tau * (t - delay) / period + 0.6 * math.sin(t * 1.3)
                    if prop == "rotation":
                        return (-24 if side == "far" else 8) + 9 * math.sin(phase)
                    return (0.12 + 0.86 * math.cos(phase)) * (
                        0.74 if side == "far" else 1
                    )

                key(
                    name + "-" + side,
                    prop,
                    [(i / 16, round(beat(i / 16), 4)) for i in range(961)],
                    pivot,
                    "linear",
                )
    key("bank", "x", [(0, 2400), (40.6, 2400), (43, -425), (45.4, -3350), (60, -3350)])
    key("dusk", "opacity", [(0, 0), (fade_start, 0), (fade_end, 0.96)])
    return dict(
        version=1,
        source=dict(kind="svg", text=svg),
        asset=dict(kind="svg", source=svg),
        motion=dict(version=1, seed=628, previewDuration=60, tracks=tracks),
    )


def build(out):
    valley = json.loads((here / "valley.json").read_text())
    out.mkdir()
    film = dict(
        version=1,
        id="bell-ii",
        title="The Wandering Bell II",
        fps=fps,
        width=1920,
        height=1080,
        background="#0b132d",
        projects={},
        shots=[],
    )
    for name in ("amber", "indigo"):
        film["projects"][name] = project(here / (name + ".svgz"), valley["layers"])
        (out / (name + ".v1.svg")).write_text(film["projects"][name]["asset"]["source"])
        save(out / (name + ".motion.json"), film["projects"][name]["motion"])
    for i, (name, start, notes, poses) in enumerate(boards):
        frames = poses[-1][0] * fps
        curve = PchipInterpolator([t * fps for t, *_ in poses], [v for t, *v in poses])
        camera = [
            dict(frame=f, x=x, y=y, scale=z)
            for f, (x, y, z) in enumerate(curve(range(frames)))
        ]
        if name == "echo":
            # Carry the actual seeds and ages across the wide cut at 54 seconds.
            previous = film["shots"][-1]
            particles = deepcopy(previous["particles"])
            particles["frameOffset"] = previous["durationFrames"]
            particles["fadeOut"] = [
                round((t - start) * fps) for t in (fade_start, fade_end)
            ]
            for emitter in particles["emitters"]:
                emitter["birth"][1] += frames
        else:
            particles = deepcopy(valley["particles"])
            for e in particles["emitters"]:
                e["birth"][1] = frames
                e["seed"] += i
                e["count"] = max(1, e["count"] // (4 if i < 3 else 2))
                if i < 4 and e["id"] == "constellation":
                    e["color"] = "#fff0ae"
        shot = dict(
            id=name,
            project="amber" if i < 4 else "indigo",
            durationFrames=frames,
            motionStartFrame=start * fps,
            camera=camera,
            particles=particles,
            notes=notes + " Hard cut, zero overlap." if i < 5 else notes,
        )
        film["shots"].append(shot)
    save(out / "picture.json", film)


if __name__ == "__main__":
    build(Path(sys.argv[1]))
