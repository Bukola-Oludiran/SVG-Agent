"""The Wandering Bell II. Original stereo sound design and music, synthesized here."""

import json, sys, math
from pathlib import Path

import numpy as np
from scipy import signal
from scipy.io import wavfile

rng = np.random.default_rng(3506)
sr = 48000
n = 60 * sr
parts = {k: np.zeros((n, 2)) for k in ["score", "wind", "bell"]}
part = "score"


def add(start, m, pan=0):
    i = int(start * sr)
    t = np.clip((np.asarray(pan) + 1) * np.pi / 4, 0, 1.57)
    v = np.stack((m * np.cos(t), m * np.sin(t)), axis=1)
    parts[part][i : i + len(v)] += v[: n - i]


def T(d):
    return np.arange(int(d * sr)) / sr


def freq(m):
    return 440 * 2 ** ((m - 69) / 12)


def osc(p):
    return np.sin(2 * np.pi * p)


def noise(t, lo, hi):
    a = signal.sosfilt(
        signal.butter(3, [lo, hi], "band", fs=sr, output="sos"),
        rng.standard_normal(len(t)),
    )
    return a / np.std(a)


def env(t, a, d):
    return (1 - np.exp(-t / a)) * np.exp(-t / d)


def strike(start, m, amp, pan=0):
    global part
    part = "bell"
    t = T(10)
    f = freq(m)
    for i, (k, v, d) in enumerate(
        [
            (1, 0.71, 3.3),
            (1.006, 0.42, 2.9),
            (2.01, 0.35, 2.6),
            (2.77, 0.14, 1.3),
            (4.08, 0.14, 1.6),
            (5.46, 0.063, 0.92),
            (6.8, 0.07, 0.51),
            (9.14, 0.036, 0.36),
            (12.67, 0.026, 0.28),
        ]
    ):
        add(start, amp * v * osc(f * k * t) * env(t, 0.004, d), pan + (-1) ** i * 0.23)
    add(start, amp * 0.32 * noise(t, 90, 1600) * env(t, 0.002, 0.022), pan)
    part = "score"


def string(start, m, amp, pan):
    t = T(4)
    f = freq(m)
    wave = sum(
        osc(f * k * t * (1 + k * k * 0.000085) + 0.051 * k * (1 - np.exp(-t * 30)))
        * np.exp(-t * (1 + 0.39 * k))
        / k**1.33
        for k in range(1, 10)
    )
    add(
        start,
        amp
        * (
            wave * env(t, 0.006, 4) + 0.035 * noise(t, 500, 3400) * env(t, 0.001, 0.042)
        ),
        pan,
    )


def pad(start, m, d, amp):
    t = T(d)
    vol = np.sin(np.pi * t / d) ** 1.4
    for a in (-1, 1):
        p = t * freq(m) * (1 + 0.002 * a) + 0.014 * osc(4.23 * t) + rng.uniform()
        add(
            start,
            amp
            * vol
            * (osc(p) + 0.26 * osc(2 * p) + 0.12 * osc(3 * p) + 0.065 * osc(4 * p)),
            a * 0.6,
        )


def air(start, d, pan, s):
    global part
    part = "wind"
    t = T(d)
    add(
        start,
        noise(t, 90, 650) * s * np.sin(t * np.pi / d) ** 3
        + noise(t, 700, 4800) * s * 0.28 * np.sin(t * np.pi / d) ** 4,
        pan,
    )
    part = "score"


out = Path(sys.argv[1])
out.mkdir()
# Stereo wind and a slow harmonic response. The final cadence returns to D.
part = "wind"
t = T(60)
for side in (-0.8, 0.8):
    add(
        0,
        noise(t, 86, 377) * (0.012 + 0.005 * osc(0.17 * t))
        + noise(t, 1700, 6200) * 0.0028,
        side,
    )
part = "score"
for start, notes, volume in [
    (0, [38, 45, 52, 57], 0.044),
    (3.5, [38, 50, 57, 64], 0.063),
    (7, [34, 41, 53, 57, 65], 0.064),
    (11, [41, 48, 55, 57, 64], 0.067),
    (15, [36, 43, 50, 55, 64], 0.061),
    (18, [33, 45, 52], 0.038),
    (21, [34, 41, 50, 57], 0.076),
    (24, [29, 36, 48, 57, 60, 67], 0.086),
    (28, [36, 43, 50, 55, 64], 0.067),
    (31.5, [38, 45, 50, 53, 57, 62], 0.065),
    (35, [34, 41, 50, 57, 65], 0.07),
    (38.5, [36, 43, 50, 55, 64], 0.058),
    (42, [33, 45, 52, 59], 0.04),
    (45, [31, 38, 50, 58, 62], 0.067),
    (48.5, [34, 41, 50, 57, 60], 0.065),
    (52, [36, 43, 50, 55, 64], 0.052),
    (54, [38, 45, 50, 57, 64], 0.059),
]:
    for i, m in enumerate(notes):
        pad(start + 0.076 * i, m, 6.8, volume * 0.88**i)
for a, phrase, beat, v in [
    (2, [57, 0, 62, 65, 69, 0, 72, 69], 0.55, 0.12),
    (7.8, [62, 0, 69, 72, 74, 0, 77, 76, 0, 72], 0.43, 0.16),
    (12.4, [69, 72, 74, 79, 0, 77, 74, 0, 69], 0.51, 0.14),
    (20.3, [57, 62, 65, 69, 72, 74, 0, 77, 0, 81], 0.61, 0.145),
    (26.6, [79, 77, 74, 0, 72, 69], 0.53, 0.14),
    (30.6, [62, 65, 69, 72, 74, 0, 69, 72, 77, 76, 0, 74], 0.34, 0.15),
    (35, [65, 69, 72, 77, 81, 0, 79, 77, 74, 0, 72, 0, 69], 0.42, 0.132),
    (44.3, [74, 0, 69, 0, 65, 67, 69], 0.57, 0.135),
    (48.9, [58, 65, 69, 72, 0, 76, 74, 0, 69, 0, 62], 0.52, 0.132),
    (55.5, [69, 0, 74], 0.62, 0.081),
]:
    for i, m in enumerate(phrase):
        if m:
            string(a + i * beat, m, v, (-1) ** i * 0.35)
for a, m, v in [
    (1, 50, 0.38),
    (2.5, 62, 0.105),
    (9.4, 74, 0.07),
    (24, 41, 0.245),
    (26, 65, 0.095),
    (35.95, 77, 0.08),
    (44.3, 50, 0.19),
    (54.5, 50, 0.34),
]:
    strike(a, m, v)
for a, d, v in [
    (8.1, 2.1, 0.03),
    (11.25, 1.35, 0.053),
    (21.6, 4.6, 0.032),
    (30.3, 4.5, 0.041),
    (39.8, 6.1, 0.056),
    (48.2, 3.9, 0.052),
]:
    air(a, d, np.linspace(-0.8, 0.8, len(T(d))), v)
for a, d, base in [(18.6, 6.7, 76), (41.5, 6, 93), (51, 5.8, 76)]:
    t = T(d)
    phase = np.cumsum(base + 22 * np.sin(5.3 * t / d - 1) + 1.4 * osc(0.74 * t)) / sr
    add(
        a,
        0.108
        * (osc(phase) + 0.36 * osc(phase * 2) + 0.16 * osc(phase * 3))
        * np.sin(math.pi * t / d) ** 2,
        -0.11,
    )
for j in range(2):
    t = T(3.2)
    ir = noise(t, 150, 4100) * env(t, 0.04, 0.52)
    ir /= np.linalg.norm(ir)
    for stem in parts.values():
        stem[:, j] += 0.27 * signal.fftconvolve(stem[:, j], ir)[:n]
t = T(60)
total = sum(parts.values())
gain = np.minimum(1, t / 0.45) * np.minimum(1, (60 - t) / 2.3)
gain *= 0.85 / np.max(np.abs(total * gain[:, None]))
for name, samples in parts.items():
    pcm = np.rint(samples * gain[:, None] * 32767)
    assert np.max(abs(pcm)) < 32767
    wavfile.write(out / (name + ".wav"), sr, pcm.astype("int16"))
cues = [
    ("Opening", 0),
    ("First bell", 1),
    ("Departure", 8),
    ("Lantern", 12),
    ("Awakening", 18),
    ("Blink", 19.5),
    ("Unveiling", 24),
    ("Crossing", 30),
    ("Overtake", 36),
    ("Moonwake", 43),
    ("Flyby", 49),
    ("Echo", 54),
    ("Final bell", 54.5),
]
recipe = dict(
    version=1,
    sampleRate=sr,
    sources=[
        dict(
            id=k,
            file=k + ".wav",
            terms="Original synthesized music and sound for The Wandering Bell II. No third-party recordings.",
        )
        for k in parts
    ],
    cues=[dict(id=k, frame=int(v * 24)) for k, v in cues],
    clips=[dict(id=k.title(), source=k, cue="Opening") for k in parts],
)
(out / "sound.json").write_text(json.dumps(recipe, indent=2))
