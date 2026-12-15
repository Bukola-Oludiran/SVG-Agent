"""Rebuild the four original audio stems, mono guide and caption sheet."""

import json
import sys
from pathlib import Path
import numpy as np
from scipy.signal import butter, sosfilt, resample_poly
from scipy.io.wavfile import read, write

src = Path(__file__).resolve().parents[2] / "examples/pilot"
out = Path(sys.argv[1])
out.mkdir()
fs = 24000
rng = np.random.default_rng(5601)
stems = {
    k: np.zeros(fs * 300, dtype="float32")
    for k in ["Dialogue", "Music", "Effects", "Atmosphere"]
}


def put(k, s, x):
    a = round(s * fs)
    y = stems[k][a : a + len(x)]
    y += x[: len(y)]


def clock(d):
    return np.arange(round(d * fs)) / fs


def noise(d, lo, hi):
    t = clock(d)
    x = sosfilt(
        butter(2, [lo, hi], btype="bandpass", fs=fs, output="sos"),
        rng.normal(size=len(t)),
    )
    return x / (np.std(x) + 0.00001)


def fx(s, d, lo, hi, gain):
    t = clock(d)
    put(
        "Effects",
        s,
        noise(d, lo, hi) * gain * np.minimum(1, 120 * t) * np.exp(-t * 5 / d),
    )


def tone(k, s, d, f, g, fall=2, glide=0, attack=0.018):
    t = clock(d)
    u = 2 * np.pi * (t * f + 0.5 * t * t * glide / d + 0.0015 * f * np.sin(11 * t) / 11)
    x = (
        np.sin(u)
        + 0.32 * np.sin(2.003 * u)
        + 0.15 * np.sin(3 * u)
        + 0.085 * np.sin(5.02 * u)
    )
    x *= (
        g
        * np.exp(-t * fall / d)
        * np.minimum(t / attack, 1)
        * np.minimum((d - t) / min(d * 0.3, 0.35), 1)
    )
    put(k, s, x)


def ding(s, f, g=0.046, d=0.7):
    tone("Effects", s, d, f, g, 4, 0, 0.002)


def caption(t):
    return "%02d:%02d:%02d,%03d" % (0, t // 60, t % 60, round(t * 1000) % 1000)


data = {r["at"]: r for r in json.loads((src / "timings.json").read_text())}
rows = [
    s.split(maxsplit=5)
    for s in (src / "script.txt").read_text().splitlines()
    if s and s[0] != "#"
]
cues = []
subs = []
for i, row in enumerate(rows):
    s = int(row[0])
    who = row[4]
    if who == "-":
        continue
    key = 220 if s in [255, 259] else s
    v = data[key]
    sr, x = read(src / f"{key}.wav")
    assert sr == fs and row[5] == v["words"]
    x = x / 32768
    d = len(x) / fs
    end = int(rows[i + 1][0])
    offset = round(min(0.48, (end - s - d) * 0.35) * 24) / 24
    assert offset >= 0 and d + offset <= end - s
    t = s + offset
    x = x * 0.089 / np.sqrt(np.mean(x * x))
    x = 0.69 * np.tanh(x / 0.69)
    if who in ("D", "J") or s >= 255 and s <= 259:
        x = sosfilt(butter(2, [265, 3550], btype="bandpass", fs=fs, output="sos"), x)
        fx(t - 0.06, 0.12, 1000, 6400, 0.034)
        fx(t + d, 0.18, 900, 7100, 0.023)
        x = x + 0.003 * noise(d, 180, 6000)
    if who == "B":
        x += np.r_[np.zeros(217), x[:-217] * 0.12]
    if key == 220 and s != 220:
        for delay in [0.21, 0.45, 0.69]:
            put("Dialogue", t + delay, x * (0.22 if delay < 0.4 else 0.09))
        if s == 259:
            for j in [1, 2]:
                put("Dialogue", t + 4 * j, x * (0.14 if j == 1 else 0.33))
    put("Dialogue", t, x)
    cues.append({**v, "at": s, "delay": offset, "end": t + d})
    name = dict(N="Nell", B="Bix", J="June", D="Dad")[who]
    sub = name + ": " + v["words"]
    if len(sub) > 46:
        mid = min(
            [a for a, c in enumerate(sub) if c == " "],
            key=lambda a: abs(a - len(sub) / 2),
        )
        sub = sub[:mid] + "\n" + sub[mid + 1 :]
    subs.append((t, min(end - 0.03, t + max(d + 0.19, 1.05)), sub))
    print(s, round(t, 2), round(d, 2), name, v["words"])
# The horn fades behind June at 263. Caption the last clear repetition.
subs.append((267.4, 269.65, "[Nell on the horn] Light’s on, June. I’ll wait up."))
(out / "captions.srt").write_text(
    "\n".join(
        f"{i+1}\n{caption(a)} --> {caption(b)}\n{c}\n"
        for i, (a, b, c) in enumerate(sorted(subs))
    )
)
(out / "cues.json").write_text(json.dumps(cues, ensure_ascii=False))
# Surf, roof wind and close rain. Continuous through picture edits.
for sec in range(0, 300, 10):
    t = clock(11)
    z = sec + t
    storm = np.interp(
        z,
        [0, 54, 63, 150, 221, 230, 246, 262, 270, 300],
        [0, 0, 1, 0.64, 0.5, 1.7, 2, 1, 0.1, 0],
    )
    ocean = (0.007 + 0.003 * np.cos(z * 1.32) + storm * 0.006) * noise(11, 55, 430)
    air = (0.002 + 0.005 * storm) * noise(11, 2200, 7600)
    put("Atmosphere", sec, (ocean + air) * np.clip(np.minimum(t, 11 - t), 0, 1))
for s in list(range(6, 54)) + list(range(110, 220)) + list(range(274, 295)):
    fx(s, 0.09, 670, 3600, 0.012)
    ding(s, 1250 if s % 2 else 960, 0.014, 0.08)
for s in [
    22.7,
    24.2,
    38.3,
    46,
    65,
    79,
    82.55,
    85,
    95,
    96,
    100,
    114,
    118,
    120.3,
    140,
    151,
    202,
    217.7,
    224.3,
    248.6,
    250.2,
    251,
    254.5,
    281,
]:
    fx(s, 0.25, 140, 2400, 0.042)
    ding(s + 0.055, 580, 0.04, 0.22)
for s in [60, 63.2, 77, 86, 157.5, 229, 236, 240.5, 245]:
    fx(s, 3, 34, 117, 0.068)
    fx(s, 0.7, 80, 2800, 0.035)
for s in [1.6, 54, 60, 98.3, 228, 234, 239, 244, 248, 255, 259, 263, 267, 295]:
    if s in [228, 234, 239, 244, 248]:
        t = clock(1.4)
        put("Effects", s, noise(1.4, 240, 1460) * 0.031 * np.sin(t / 1.4 * np.pi) ** 2)
        tone("Effects", s, 1.15, 360, 0.044, 1, -200 if s == 239 else 290, 0.24)
    elif s == 98.3:
        for f in [159, 181]:
            tone("Effects", s, 1.5, f, 0.091, 1, -104)
        fx(99.75, 0.5, 240, 560, 0.07)
    else:
        for f in [131, 196]:
            tone("Effects", s, 1.85, f, 0.044, 1, -3, 0.12)
for s in [
    38.5,
    43,
    216.9,
    219,
    223.5,
    227,
    248.8,
    252.7,
    269.6,
    279.8,
    280.2,
    280.6,
    290.4,
    293.2,
]:
    ding(s, 659)
    ding(s + 0.105, 989, 0.034)


# A six-beat waltz. The storm compresses the same melody into triplets.
def note(s, m, level, d=2.1, soft=False):
    f = 440 * 2 ** ((m - 69) / 12)
    tone("Music", s, d, f, level, 2.4 if soft else 5, 0, 0.28 if soft else 0.006)
    if not soft:
        tone("Music", s + 0.22, d, f * 1.002, level * 0.15, 4)


for start, n, step, level, move in [
    (0, 11, 0.5, 0.7, 0),
    (45, 6, 0.5, 0.9, 0),
    (63, 18, 0.5, 0.52, -3),
    (119, 6, 0.67, 0.42, -5),
    (156, 10, 0.65, 0.54, -5),
    (193, 6, 0.65, 0.57, 0),
    (224, 16, 0.32, 0.95, -3),
    (255, 5, 0.54, 0.66, 0),
    (271, 7, 0.5, 0.55, 0),
    (292, 3, 0.44, 1, 0),
]:
    for bar in range(n):
        beat = start + bar * 6 * step
        chord = [
            (50, 57, 66, 69),
            (47, 54, 62, 69),
            (43, 50, 59, 66),
            (45, 52, 61, 64),
        ][bar % 4]
        for k, m in enumerate(chord):
            note(
                beat + 0.04 * k,
                m + move,
                (0.043 if k == 0 else 0.018) * level,
                step * 7,
                True,
            )
        for j, k in enumerate([0, 2, 1, 3, 2, 1]):
            if j in (0, 1, 4) or start == 224:
                note(beat + j * step, chord[k] + move + 12, 0.026 * level, 1.5)
        if bar % 4 in (0, 1) or start == 224:
            for j, m in enumerate([[78, 81, 85, 81], [76, 74, 69, 71]][bar % 2]):
                note(beat + step * [0, 2, 3, 5][j], m + move, 0.035 * level, 2.3)
        if start == 224:
            for j in [0, 3]:
                tone("Music", beat + j * step, 0.47, 90, 0.094, 4, -54, 0.005)
                fx(beat + j * step, 0.09, 1600, 5500, 0.02)
for m in (50, 57, 66, 74, 81):
    note(298, m, 0.044, 2.3, True)
master = sum(stems.values())
gain = 0.80 / max(abs(master).max(), 0.87, *(abs(v).max() for v in stems.values()))
for name, x in [*stems.items(), ("mix", master)]:
    x = x * gain
    x[-fs:] *= np.linspace(1, 0, fs)
    y = resample_poly(x, 2, 1)
    print(name, gain, np.max(abs(y)), flush=True)
    assert np.max(abs(y)) < 1
    write(out / (name + ".wav"), 48000, np.round(y * 32767).astype("int16"))
