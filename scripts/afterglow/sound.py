"""Afterglow. Synthesize the original score and a Film v1 sound recipe.

Usage: python3 scripts/afterglow/sound.py TAKE NEW_AUDIO_DIR
Dependencies: Python 3, NumPy and SciPy. No recordings, network or soundfonts.
"""

import json
import sys
import wave
from pathlib import Path

import numpy as np
from scipy.signal import butter, sosfilt, fftconvolve

take, dest = map(Path, sys.argv[1:])
report = json.loads((take / "report.json").read_text())
lens = json.loads((take / "poses.json").read_text())["cameras"]
assert report["frames"] == len(lens) == 288 and not report["errors"]
events = {e["id"]: e for e in report["events"]}
dest.mkdir()
sr = 48000
size = sr // 24
rng = np.random.default_rng(41612)
tau = np.pi * 2
sources = {}
clips, cues = [], []


def write_to(name, frames=288):
    global bus
    bus = np.zeros((size * frames, 2))
    sources[name] = bus


def cue(name, frame, source, gain=1, pan=0):
    cues.append(dict(id=name, frame=frame))
    clips.append(
        dict(id=name, source=source, cue=name, pan=round(pan, 4), gain=round(gain, 4))
    )


def times(duration):
    return np.arange(round(sr * duration)) / sr


def place(f, signal, gain, pan=0):
    i = round(f * size)
    count = min(len(bus) - i, len(signal))
    if count < 1:
        return
    p = np.clip(pan, -1, 1)
    bus[i : i + count] += (signal[:count] * gain)[:, None] * np.sqrt([1 - p, 1 + p])


def fade(t, attack=0.003, release=0.026):
    return np.clip(t / attack, 0, 1) * np.clip((t[-1] - t) / release, 0, 1)


def noise(t, lo, hi, order=2):
    x = sosfilt(
        butter(order, (lo, hi), btype="bandpass", output="sos", fs=sr),
        rng.normal(size=len(t)),
    )
    return x / max(np.std(x), 0.0001)


def note(midi):
    return 440 * 2 ** ((midi - 69) / 12)


def pluck(f, midi, gain, pan, sec=0.48, material="silk"):
    # A string, a hollow key and the bass each excite different modes.
    t = times(sec)
    a = tau * note(midi) * t
    bite = noise(t, 1460, 4280) * 0.106 * np.exp(-160 * t)
    modes = {
        "silk": [
            (1, 1, 4.8),
            (2.001, 0.51, 7),
            (3.003, 0.31, 9),
            (4.008, 0.18, 15),
            (5.016, 0.12, 22),
            (6.033, 0.09, 20),
        ],
        "wood": [(1, 1, 4), (2.038, 0.16, 14), (3.984, 0.41, 13), (8.91, 0.097, 30)],
        "bass": [
            (1, 1, 3.6),
            (1.997, 0.58, 6),
            (3.001, 0.36, 8),
            (4.025, 0.19, 15),
            (5.048, 0.075, 17),
            (7.075, 0.09, 18),
        ],
    }[material]
    for n, weight, damp in modes:
        p = n * a + 0.12 * n * (1 - np.exp(-90 * t))
        bite += weight * np.sin(p) * np.exp(-damp * t / sec)
    place(f, bite * fade(t, 0.0028), gain, pan)


def bell(f, midi, gain, pan, sec=1.43):
    t = times(sec)
    a = tau * note(midi) * t
    x = sum(
        g * np.sin(a * m) * np.exp(-d * t / sec)
        for m, g, d in [
            (1, 1, 4),
            (1.0019, 0.37, 4),
            (2.002, 0.225, 6),
            (2.714, 0.076, 10),
            (4.018, 0.15, 15),
            (6.21, 0.04, 30),
        ]
    )
    place(f, x * fade(t, 0.0017), gain, pan)


def reed(f, midi, frames, gain, pan=0.06, slide=0.14):
    t = times(frames / 24)
    vibrato = 0.0035 * np.sin(tau * 5.35 * t) * np.minimum(1, t * 5)
    pitch = note(midi) * (1 + vibrato - slide * np.exp(-64 * t))
    a = tau * np.cumsum(pitch) / sr
    air = 0.021 * noise(t, 1100, 3530)
    x = (
        np.sin(a)
        + 0.21 * np.sin(a * 2)
        + 0.122 * np.sin(a * 3)
        + 0.035 * np.sin(a * 5)
        + air
    )
    place(f, x * fade(t, 0.029, 0.05) * (1 - 0.33 * t / t[-1]), gain, pan)


def strings(f, chord, frames, gain):
    t = times(frames / 24)
    w = np.maximum(0, np.sin(np.pi * t / t[-1])) ** 0.8
    for i, m in enumerate(chord):
        for k in (-1, 0, 1):
            hz = note(m) * (1 + 0.004 * k)
            p = rng.uniform(0, tau)
            a = tau * hz * t + 0.14 * np.sin(tau * (4.8 + rng.random()) * t + p)
            x = sum(np.sin(a * j + p * j) / j**1.4 for j in range(1, 8))
            place(f, x * w, gain * (0.7 if k else 1), k * 0.58 + i * 0.06 - 0.13)


def space(seconds, amount):
    # A few early reflections and a diffuse stereo tail. Stop before the cut to silence.
    dry = bus.copy()
    t = times(seconds)
    for k in range(2):
        ir = noise(t, 160, 4300) * np.exp(-6.04 * t / seconds)
        ir[: round(0.026 * sr)] = 0
        ir /= np.linalg.norm(ir)
        wet = fftconvolve(0.62 * dry[:, k] + 0.38 * dry[:, 1 - k], ir)
        bus[:, k] += amount * wet[: len(bus)]
        for delay, level in [
            (0.031 + 0.009 * k, 0.34),
            (0.066 - 0.014 * k, 0.27),
            (0.093 + 0.013 * k, 0.21),
        ]:
            d = round(delay * sr)
            bus[d:, k] += level * amount * dry[:-d, 1 - k]


def brush(f, sec, lo, hi, gain, pan, decay=7):
    t = times(sec)
    place(
        f,
        noise(t, lo, hi) * np.exp(-decay * t / sec) * fade(t, 0.001, 0.015),
        gain,
        pan,
    )


def tap(f, hz, gain, pan, sec=0.14):
    t = times(sec)
    a = tau * hz * (t + 0.0036 * (1 - np.exp(-134 * t)))
    x = np.sin(a) + 0.28 * np.sin(a * 1.73) + 0.12 * np.sin(a * 2.5)
    place(f, x * np.exp(-5.46 * t / sec) * fade(t, 0.0016), gain, pan)


# A three-note question in six-eight. A running footfall takes about a dotted quarter.
write_to("score")
cue("first-light", 0, "score")
for f, m, g in [(1, 78, 0.091), (8, 81, 0.082), (13, 83, 0.098), (20, 76, 0.051)]:
    bell(f, m, g, 0.33, 1.36)
    pluck(f + 0.1, m - 12, g, -0.34, 0.8)
strings(0, [50, 61, 64, 69], 35, 0.022)
# Bass, a plucked counterfigure on the left and light wooden keys on the right.
bars = [
    (25, 35, [62, 66, 69, 73]),
    (37, 35, [62, 66, 71, 74]),
    (49, 31, [59, 62, 66, 69]),
    (61, 33, [57, 64, 69, 73]),
    (73, 33, [61, 64, 71, 76]),
    (85, 38, [57, 62, 66, 73]),
    (97, 35, [59, 62, 66, 71]),
    (109, 40, [59, 64, 67, 74]),
    (121, 30, [58, 61, 64, 70]),
    (133, 35, [59, 62, 66, 73]),
    (145, 31, [59, 62, 66, 71]),
    (157, 33, [61, 64, 69, 71]),
    (169, 35, [62, 66, 71, 73]),
    (181, 33, [61, 64, 69, 76]),
    (194, 31, [59, 62, 66, 69]),
]
for i, (f, root, chord) in enumerate(bars):
    a, b, c, d = chord
    g = 0.64 if i in (4, 8, 13) else 1
    pluck(f, root, 0.182 * g, -0.04, 0.68, "bass")
    pluck(f, a, 0.111 * g, -0.44, 0.45, "silk")
    if f == 194:
        pluck(f + 0.24, c, 0.096, 0.38, 0.85, "wood")
        break
    pluck(f + 4.05, b, 0.096 * g, 0.33, 0.49, "wood")
    pluck(f + 7.87, c, 0.078 * g, -0.49, 0.38)
    if i in (1, 2, 5, 9, 11):
        pluck(f + 6, root + 12, 0.084, 0.13, 0.33, "bass")
    if i % 2:
        pluck(f + 10, d, 0.074 * g, 0.48, 0.34, "wood")
    if g > 0.9:
        tap(f, 86, 0.11, 0.04, 0.21)
        for j in [2, 4, 8, 10]:
            brush(f + j, 0.101, 4360, 9840, (0.011 if j == 8 else 0.006), 0.42)
        tap(f + 8, 463, 0.042, -0.34, 0.09)

motif = [
    (25, 71, 5),
    (31, 74, 3),
    (35, 78, 4),
    (40, 81, 3),
    (44, 78, 4),
    (49, 76, 7),
    (57, 74, 4),
    (61, 73, 5),
    (67, 76, 4),
    (71, 81, 4),
    (75, 85, 8),
    (85, 86, 6),
    (93, 81, 4),
    (97, 78, 6),
    (105, 74, 3),
    (109, 76, 5),
    (115, 79, 4),
    (120, 82, 4),
    (125, 85, 5),
    (133, 83, 5),
    (139, 78, 3),
    (143, 76, 3),
    (146, 74, 5),
    (153, 79, 4),
    (158, 76, 5),
    (165, 73, 4),
    (170, 74, 4),
    (175, 78, 4),
    (179, 81, 4),
    (183, 88, 10),
]
for i, (f, m, d) in enumerate(motif):
    reed(f, m, d + 0.5, 0.093 if m < 80 else 0.073, 0.13, 0.056)
    if d >= 5:
        pluck(f + 0.18, m - 12, 0.069, -0.25, 0.34, "wood")
    if f in (67, 75, 85, 125, 175, 183):
        bell(f + 0.38, m, 0.033, 0.56, 0.94)
for f, chord, frames in [
    (42, [50, 59, 66, 71], 20),
    (60, [45, 61, 64, 71], 26),
    (77, [50, 57, 61, 66], 31),
    (104, [52, 59, 64, 67], 19),
    (118, [42, 58, 61, 64], 22),
    (140, [43, 59, 62, 66], 29),
    (161, [45, 57, 64, 69], 17),
    (170, [47, 62, 66, 73], 17),
    (181, [45, 61, 64, 69], 21),
    (190, [43, 59, 62, 66], 30),
]:
    strings(f, chord, frames, 0.023)
# The run stops. Leave room for the nose and the answering light.
pluck(204, 62, 0.087, -0.38, 0.87, "wood")
pluck(209, 69, 0.061, -0.19, 1.04)
bell(222, 88, 0.043, 0.26, 1.34)
pluck(231, 59, 0.068, -0.28, 0.64, "wood")
strings(218, [45, 57, 62, 64], 38, 0.017)
strings(239, [50, 57, 61, 66, 69], 51, 0.034)
strings(256, [38, 50, 64, 69, 74], 45, 0.021)
for i, m in enumerate([50, 57, 62, 66, 69, 73, 76, 78, 81, 85, 88, 90]):
    f = 238 + i * 2.47
    pluck(f, m, 0.106 - i * 0.003, -0.46 + i * 0.076, 1.12)
    if i in [6, 8, 11]:
        bell(f + 0.14, m, 0.056, 0.32, 1.6)
for f, m, d in [(245, 78, 6), (251, 81, 6), (257, 86, 19)]:
    reed(f, m, d, 0.065, 0.11, 0.017)
pluck(256, 38, 0.109, -0.02, 1.61, "bass")
space(1.35, 0.213)

write_to("harbour")
cue("wind-over-the-port", 0, "harbour")
t = times(12)
for k in (-1, 1):
    sea = noise(t, 73, 407, 3) * 0.011 + noise(t, 422, 3562) * 0.0048
    sea *= 0.82 + 0.19 * np.cos(t * 2.74 + k) + 0.12 * np.sin(t * 4.3 - k)
    place(0, sea, 0.92, k * 0.86)
    w = 0.48 + 0.19 * np.cos(1.06 * t + k * 0.76)
    place(0, noise(t, 840, 1750) * w, 0.006, k)
for f in (3, 76, 238):
    for h in (113, 169.47, 225.94):
        u = times(2.9)
        place(f, np.sin(tau * (h * u - 0.75 * u**2)) * fade(u, 0.41, 1.6), 0.008, -0.68)
for f, k, pan in [
    (4, 1, -0.82),
    (9.8, 0.91, -0.72),
    (105, 1.26, 0.78),
    (109, 1.13, 0.68),
]:
    u = times(0.36)
    hz = np.interp(u, [0, 0.058, 0.12, 0.23, 0.36], [873, 1354, 1253, 1142, 755]) * k
    p = tau * np.cumsum(hz) / sr
    place(f, (np.sin(p) + 0.33 * np.sin(2.006 * p)) * fade(u, 0.045, 0.21), 0.012, pan)
for f in (3, 18, 72, 182, 249):
    brush(f, 1.45, 610, 5020, 0.009, rng.uniform(-1, 1), 2.4)
space(1.15, 0.195)

write_to("moth")
cue("embers", 0, "moth")
for f, m, pan in [
    (3, 95, 0.61),
    (19, 90, 0.29),
    (24, 98, 0.42),
    (67, 93, 0.47),
    (77, 100, 0.49),
    (121, 94, 0.27),
    (173, 98, 0.41),
    (193, 95, 0.62),
    (208, 93, 0.59),
    (214, 97, 0.28),
    (219, 100, 0.19),
    (223, 105, 0.13),
    (238, 93, 0.14),
    (242, 100, 0.31),
    (253, 102, 0.4),
    (265, 105, 0.72),
]:
    bell(f, m, 0.012 if f <= 200 else 0.021, pan, 0.51)
for a, b, pan in [(0, 27, 0.44), (207, 222, 0.35), (236, 250, 0.16)]:
    u = times((b - a) / 24)
    wings = (0.5 + 0.5 * np.sin(tau * 8.3 * u)) ** 3
    place(a, noise(u, 1630, 5330) * fade(u, 0.06, 0.10) * wings, 0.011, pan)
space(1.2, 0.37)

# Synthesize short local effects. Keep their event names and timings editable.
for i in range(4):
    write_to("tile" + str(i), 7)
    tap(0, 149 + 11 * i, 0.135, 0, 0.102)
    tap(0, 369 + 27 * i, 0.072, 0, 0.086)
    tap(0.14, 1084 - 41 * i, 0.032, 0, 0.065)
    brush(0, 0.071, 310, 1990, 0.08, 0, 4.2)
    brush(0.1, 0.065, 2250, 6580, 0.039, 0)
    space(0.22, 0.18)

write_to("land", 15)
tap(0, 92, 0.262, 0, 0.248)
tap(0.029, 146, 0.116, 0, 0.19)
brush(0.027, 0.21, 126, 630, 0.108, 0, 6.4)
brush(0.08, 0.13, 1510, 2800, 0.088, -0.22)
brush(0.31, 0.19, 740, 6620, 0.047, 0.18)
for i in range(8):
    tap(
        0.6 + i**1.21 * 0.37,
        rng.uniform(440, 1850),
        0.021 / (1 + 0.16 * i),
        rng.uniform(-0.5, 0.5),
        0.077,
    )
space(0.5, 0.21)

write_to("scrape", 12)
for i in range(5):
    brush(i * 0.51, 0.155, 900 + i * 119, 4070 + i * 61, 0.044, 0)
    tap(i * 0.29, 2300 - 340 * i, 0.019, 0, 0.122)
space(0.38, 0.27)

write_to("leap", 22)
u = times(0.88)
air = noise(u, 123, 517) * 0.073 + noise(u, 560, 4510) * 0.017
air *= np.exp(-(((u - 0.235) / 0.122) ** 2)) + 0.44 * np.exp(
    -(((u - 0.41) / 0.18) ** 2)
)
place(0, air * fade(u, 0.03, 0.07), 1)
tap(1.9, 126, 0.069, 0, 0.114)
brush(2, 0.15, 615, 4360, 0.043, 0)
space(0.45, 0.23)

write_to("tag", 12)
for f, h, g in [
    (0, 2602, 0.028),
    (0.3, 3750, 0.015),
    (0.7, 4790, 0.009),
    (1.65, 2781, 0.015),
]:
    u = times(0.29)
    place(f, np.sin(tau * h * u) * np.exp(-27 * u) * fade(u, 0.0009), g)
space(0.39, 0.219)

write_to("touch", 16)
u = times(0.21)
phase = tau * np.cumsum(np.interp(u, [0, 0.043, 0.21], [820, 1450, 1018])) / sr
place(0, np.sin(phase) * fade(u, 0.004, 0.07) * np.exp(-22 * u), 0.074)
brush(0.03, 0.13, 1520, 6890, 0.023, 0)
space(0.55, 0.308)
cue("nose", 222, "touch", 1, 0.15)

write_to("lanterns", 52)
for i in range(39):
    f = rng.uniform(2, 41)
    bell(
        f,
        rng.choice([78, 81, 85, 88, 90, 93, 97]),
        rng.uniform(0.003, 0.016),
        rng.uniform(-1, 1),
        0.95,
    )
u = times(2.1)
place(
    0, (noise(u, 80, 244) * 0.026 + noise(u, 622, 3290) * 0.009) * fade(u, 1, 1.07), 1
)
space(0.91, 0.27)
cue("reveal", 236, "lanterns")

for i, p in enumerate(report["plants"]):
    f = p["start"]
    if f == 0:
        continue
    centre = lens[f]
    pan = np.clip((p["point"][0] - centre["x"]) * centre["scale"] / 960, -0.83, 0.83)
    vol = 0.72 if p["foot"] in ["fore", "rear"] else 0.34
    if 59 <= f <= 64 or 111 <= f <= 115 or 165 <= f <= 171:
        vol *= 0.54
    if p["wall"] or f > 198:
        vol *= 0.76
    cue("paw-" + str(i), f, "tile" + str(i % 4), vol, pan)
for name, e in events.items():
    off, land = e["off"], e["land"]
    cue(name + "-push", off - 2, "leap", 0.9, -0.33)
    cue(name + "-impact", land, "land", 0.63 if name == "wall" else 0.97, 0.32)
    cue(name + "-collar", land + 1, "tag", 1, 0.24)
    if name == "wall":
        cue("scramble", land + 2, "scrape", 1, -0.06)
for i, frame in enumerate([9, 27, 46, 61, 92, 109, 145, 166, 205, 233, 246]):
    cue("bell-" + str(i), frame, "tag", 0.73, -0.16)

# Apply one gain to the sources. This preserves balance and leaves AAC headroom.
full = np.zeros((288 * size, 2))
for name, bus in sources.items():
    bus[-96:] *= np.linspace(1, 0, 96)[:, None]
    if len(bus) == len(full):
        bus[:480] *= np.linspace(0, 1, 480)[:, None]
        bus[-31000:] *= np.sin(np.linspace(np.pi / 2, 0, 31000))[:, None] ** 2
for q, c in zip(cues, clips, strict=True):
    start = q["frame"] * size
    b = sources[c["source"]][: len(full) - start]
    p = c["pan"]
    full[start : start + len(b)] += b * c["gain"] * np.minimum(1, [1 - p, 1 + p])
if not np.all(np.isfinite(full)) or np.std(full) < 0.01:
    raise ValueError("Failed to synthesize an audible score")
scale = 0.82 / max(
    np.max(np.abs(full)), max(np.max(np.abs(x)) for x in sources.values())
)
recipe = {"version": 1, "sampleRate": sr, "cues": cues, "clips": clips, "sources": []}
for name, bus in sources.items():
    with wave.open(str(dest / (name + ".wav")), "wb") as stream:
        stream.setparams((2, 2, sr, 0, "NONE", "not compressed"))
        stream.writeframes(np.round(bus * scale * 32767).astype("<i2").tobytes())
    recipe["sources"].append(
        dict(
            id=name,
            file=name + ".wav",
            terms="Original synthesis for Afterglow. Generated locally by sound.py.",
        )
    )
(dest / "recipe.json").write_text(json.dumps(recipe, indent=2) + "\n")
print(
    len(cues),
    "cues,",
    len(sources),
    "sources. Stereo peak",
    round(scale * np.max(np.abs(full)), 3),
)
