"""The Wandering Bell. Original stereo sound design and music, synthesized here."""

from pathlib import Path
import numpy as np
from scipy import signal
from scipy.io import wavfile

rng = np.random.default_rng(628)
sr = 48000
n = 16 * sr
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


t = T(16)
part = "wind"
for p in [-0.7, 0.7]:
    add(
        0,
        0.018 * noise(t, 80, 370) * (0.72 + 0.24 * osc(t * 0.18))
        + 0.004 * noise(t, 1100, 5000),
        p,
    )
strike(0.32, 50, 0.35, -0.08)
strike(1.78, 62, 0.089, 0.17)
for a, notes, d, v in [
    (0, [38, 45, 57, 64], 6.6, 0.065),
    (3.6, [34, 41, 50, 57, 65], 5.9, 0.093),
    (6.5, [29, 36, 48, 57, 60, 67], 6.1, 0.092),
    (9.7, [36, 43, 50, 55, 64], 4.6, 0.071),
    (11.5, [38, 45, 50, 57, 64, 69], 5, 0.062),
]:
    for i, m in enumerate(notes):
        pad(a + 0.064 * i, m, d, v * (0.91**i))
for j, (a, m) in enumerate(
    [
        (2.23, 69),
        (2.64, 72),
        (3.06, 74),
        (3.96, 57),
        (4.78, 62),
        (5.21, 65),
        (5.43, 69),
        (5.92, 72),
        (6.4, 74),
        (7.29, 77),
        (7.48, 81),
        (8.4, 79),
        (8.78, 77),
        (9.34, 74),
        (10.29, 69),
        (10.53, 72),
        (10.79, 74),
        (11.14, 79),
        (11.68, 81),
        (12.3, 77),
        (12.76, 74),
        (13.41, 69),
        (13.63, 72),
        (13.86, 74),
    ]
):
    string(a, m, 0.14 if m > 70 else 0.18, (-1) ** j * 0.34)
strike(7.54, 41, 0.19)
strike(8.53, 77, 0.09, 0.39)
strike(13.86, 62, 0.17)
air(1.64, 2.7, -0.28, 0.031)
air(4.68, 4.2, 0.27, 0.046)
# Whale call under the camera move
t = T(4.22)
a = 2 * np.pi * t / 4.22
p = np.cumsum(82 + 25 * np.sin(0.84 * a - 1) + 1.3 * osc(0.9 * t)) / sr
add(
    4.16,
    0.11
    * (osc(p) + 0.34 * osc(2 * p) + 0.18 * osc(3 * p) + 0.04 * osc(5 * p))
    * np.sin(0.5 * a) ** 2,
    -0.09,
)
for start in [11.51, 12.38, 13.13, 13.97]:
    t = T(1.43)
    air(start, 1.43, np.linspace(-1, 1, len(t)), 0.033)
# Stereo hall
for j in range(2):
    t = T(3.2)
    ir = noise(t, 150, 4100) * env(t, 0.04, 0.52)
    ir /= np.linalg.norm(ir)
    for mix in parts.values():
        mix[:, j] += 0.27 * signal.fftconvolve(mix[:, j], ir)[:n]
# Share the original master envelope and soft-limiting gain across stems.
t = T(16)
dry = sum(parts.values())
master = dry * np.minimum(1, t / 0.22)[:, None] * np.minimum(1, (16 - t) / 1.4)[:, None]
master = np.tanh(master * 1.75)
master *= 0.88 / np.max(np.abs(master))
gain = np.divide(master, dry, out=np.zeros_like(master), where=dry != 0)
pcm = {k: np.rint(v * gain * 32767).astype("int32") for k, v in parts.items()}
pcm["score"] += (master * 32767).astype("int32") - sum(pcm.values())
for k, v in pcm.items():
    assert abs(v).max() < 32768
    with Path(k + ".wav").open("xb") as f:
        wavfile.write(f, sr, v.astype("int16"))
