"""Original sound design for Exact Change. Python 3 with NumPy and SciPy."""

from pathlib import Path
import sys
import wave
import numpy as np
from scipy.signal import butter, sosfilt

out = Path(sys.argv[1])
out.mkdir(exist_ok=True, parents=True)
voices = (
    Path(__file__).resolve().parents[2]
    / "examples/performance/phase-7/exact-change/voice"
)
rate = 48000
N = 60 * rate
rng = np.random.default_rng(9027)
mix = np.zeros((N, 2), np.float32)
stems = {name: np.zeros_like(mix) for name in ("rain", "music", "foley", "dialogue")}


def put(f, x, vol, pan=0):
    a = round(f * 2000)
    b = min(N, a + len(x))
    stems[bus][a:b] += vol * x[: b - a, None] * np.sqrt([1 - pan, 1 + pan])


def tone(f, hz, length, gain, pan=0, to=None, decay=3, attack=0.009, bright=0):
    t = np.arange(int(length * rate)) / rate
    phase = 2 * np.pi * (hz * t + ((to or hz) - hz) * t**2 / (2 * length))
    sig = (
        np.sin(phase)
        + bright * np.sin(2.01 * phase)
        + bright * 0.44 * np.sin(3 * phase)
    ) * np.exp(-decay * t / length)
    put(
        f,
        sig * np.minimum(1, t / attack) * np.minimum(1, (length - t) / 0.016),
        gain,
        pan,
    )


def rustle(f, length, lo, hi, level, pan=0, fall=3):
    t = np.arange(int(length * rate)) / rate
    x = sosfilt(
        butter(2, (lo, hi), fs=rate, btype="bandpass", output="sos"),
        rng.normal(size=len(t)),
    )
    put(
        f,
        x
        / np.std(x)
        * np.minimum(1, t / 0.008)
        * np.minimum(1, (length - t) / 0.024)
        * np.exp(-fall * t / length),
        level,
        pan,
    )


bus = "rain"
for pan in [-0.93, 0.93]:
    rustle(0, 60, 340, 6900, 0.009, pan, 0)
    rustle(0, 60, 56, 177, 0.019, pan, 0)
for f in rng.uniform(0, 1439, 1104):
    rustle(f, 0.028, 1800, 6200, rng.uniform(0.004, 0.019), rng.uniform(-1, 1))
for f in (0, 794, 1320):
    rustle(f, 6 if not f else 2.72 if f == 794 else 5, 500, 5100, 0.022, 0, 0.25)
    for h in (49, 74, 98):
        tone(f, h, 5, 0.021, -0.3, h - 9, 0.45, 0.08, 0.3)

bus = "music"


# Syncopated thumb piano, hollow guitar double stops and a twelve-step bell.
def note(m):
    return 440 * 2 ** ((m - 69) / 12)


def pluck(f, m, g, p):
    tone(f, note(m), 0.39, g, p, bright=0.37, decay=5)
    tone(f, note(m) * 3.997, 0.091, g * 0.38, p, attack=0.002)


for bar in range(27):
    start = bar * 48
    if 745 <= start < 912 or start >= 1104:
        continue
    root, a, b, c = [
        (38, 66, 69, 73),
        (42, 69, 73, 76),
        (47, 71, 74, 78),
        (43, 67, 71, 74),
    ][bar % 4]
    g = 0.64 if 3 <= bar <= 6 or bar in [10, 15, 19, 21, 22] else 1
    for off in [0, 18, 30, 42]:
        tone(
            start + off,
            note(root + (7 if off == 30 else 0)),
            0.4,
            0.069 * g,
            -0.05,
            decay=2.8,
            bright=0.52,
        )
    for off in [0, 21, 30]:
        tone(start + off, 126, 0.155, 0.136 * g, 0, 44, 4, 0.002)
    for i in range(12):
        rustle(
            start + i * 4, 0.055, 5800, 11700, (0.031 if i % 3 == 2 else 0.012) * g, 0.5
        )
    for off in [12, 36]:
        rustle(start + off, 0.09, 520, 3700, 0.052 * g, -0.3, 4)
        tone(start + off, 338, 0.087, 0.055 * g, -0.32, 280, 3)
    for off in [6, 15, 27, 39]:
        for j, m in enumerate([a, c] if off != 27 else [b, c + 2]):
            pluck(start + off + j * 0.4, m, 0.036 * g, -0.46)
    if bar in [0, 1, 2, 7, 8, 11, 13, 20]:
        for i, off in enumerate([0, 9, 17, 23, 34]):
            pluck(start + off, [b, c, c + 4, a, c][i], 0.067 * g, 0.36)
for f, m in [
    (792, 30),
    (797, 29),
    (806, 28),
    (862, 33),
    (879, 35),
    (893, 37),
    (906, 38),
]:
    tone(f, note(m), 1, 0.083, 0, bright=0.48)
for j, m in enumerate([50, 57, 62, 66, 69, 73, 78]):
    tone(1040 + j * 3, note(m), 1.64, 0.047, 0.42 - j * 0.12, bright=0.25)
for j, m in enumerate([62, 66, 69, 73, 76, 74, 69, 71, 66, 62]):
    f = 1321 + [0, 6, 12, 21, 24, 39, 45, 55, 66, 84][j]
    pluck(f, m, 0.125, -0.32)
    tone(f, note(m - 24), 0.74, 0.081, 0.15, bright=0.38)
    rustle(f, 0.07, 2100, 6700, 0.032, 0.4)
for h in [146.83, 220, 293.66, 369.99, 554.36]:
    tone(1405, h, 1.36, 0.071, bright=0.36, decay=3)
bus = "foley"
for f in [16, 24, 1405]:
    for h in (357, 452):
        tone(f, h, 0.24, 0.071, 0.46, h - 9, 0.8, 0.02, 0.36)
for f in [36, 74, 794, 1337]:
    rustle(f, 0.52, 130, 1500, 0.051)
    tone(f, 154, 0.58, 0.047, 0, 53, 3, bright=0.4)
for j in range(9):
    tone(159 + 4 * j, 180 + 24 * j, 0.92, 0.04, 0.53, 490 + 81 * j, 2, 0.18, 0.21)
for f in [210, 224, 246, 312, 1286]:
    tone(f, 756, 0.29, 0.056, 0.4, 380, 5, bright=0.24)
for f in [370, 392, 422, 585, 1049, 1093]:
    for i, h in enumerate([1160, 1747, 2460, 3597]):
        tone(f + i * 0.3, h, 0.65, 0.075 / (i + 1), 0.1, decay=5, attack=0.002)
for f in [354, 401, 458, 549, 599, 634, 706, 735, 891, 1213]:
    rustle(f, 0.22, 310, 3200, 0.043, -0.32, 2)
for f, h in [
    (520, 815),
    (524, 1176),
    (587, 1176),
    (615, 698),
    (620, 933),
    (699, 540),
    (739, 540),
    (761, 260),
]:
    tone(f, h, 0.17, 0.084, 0.13, decay=1, attack=0.004, bright=0.25)
for f in [513, 615, 641, 689, 726, 751, 768, 900]:
    rustle(f, 0.17, 115, 860, 0.101)
    tone(f, 164, 0.22, 0.086, 0.02, 74, 4, bright=0.42)
for i in range(15):
    tone(643 + i * 3, 86 + i * 5, 0.184, 0.051, 0, 193, 2, bright=0.8)
    rustle(643 + i * 3, 0.084, 535, 1273, 0.032)
tone(768, 710, 0.56, 0.095, 0, 71, 0.6, 0.03, 0.24)
for f in [782, 798]:
    tone(f, 101, 0.88, 0.29, 0, 26, 4, 0.002, 0.6)
    rustle(f, 0.64, 44, 322, 0.16, 0, 6)
    rustle(f, 0.24, 990, 8100, 0.063, 0.22, 6)
for j in range(8):
    tone(797 + j * 4, 217 - 13 * j, 0.3, 0.046, 0.3, 152 - j * 11, 3, 0.01, 0.27)
for f in [826, 849, 916, 1344]:
    tone(f, 226, 0.37, 0.047, 0.27, 57, 3, bright=0.55)
for f in [959, 972, 980, 998, 1006, 1014, 1025, 1035]:
    rustle(f, 0.27, 700, 6550, 0.063, rng.uniform(-0.5, 0.5))
    rustle(f, 0.17, 143, 990, 0.073, 0)
tone(1277, 244, 0.14, 0.037, 0.52, 111, 2, bright=0.36)
bus = "dialogue"
for key, start, pan in [
    ("route", 153, -0.13),
    ("exact", 273, 0.23),
    ("line", 1218, -0.12),
]:
    with wave.open(str(voices / (key + ".wav")), "rb") as src:
        assert src.getframerate() == rate and src.getnchannels() == 1
        a = (
            np.frombuffer(src.readframes(src.getnframes()), dtype="<i2").astype(float)
            / 32768
        )
    if key == "exact":
        a = a * (1 + 0.19 * np.sin(2 * np.pi * 31 * np.arange(len(a)) / rate))
        put(start + 1.5, a, 0.075, -0.21)
    put(start, a, 0.71, pan)


def save(name, a):
    with wave.open(str(out / (name + ".wav")), "wb") as dst:
        dst.setparams((2, 2, rate, N, "NONE", ""))
        dst.writeframes(np.rint(a * 32767).astype("<i2").tobytes())


factor = min(1, 0.94 / np.max(np.abs(sum(stems.values()))))
for key, a in stems.items():
    a *= factor
    a[-8000:] *= np.linspace(1, 0, 8000)[:, None]
    mix += a
    save(key, a)
save("mix", mix)
print("Stereo peak", np.max(np.abs(mix)))
(out / "captions.srt").write_text("""1
00:00:06,375 --> 00:00:08,166
Last stop. Yaba!

2
00:00:11,375 --> 00:00:13,208
Exact change, please.

3
00:00:50,750 --> 00:00:52,708
You get smaller one?
""")
