"""Stereo effects for Two Lights for Goodbye. All cues use the same one-based frames as the picture."""
from pathlib import Path
import json
import runpy

import numpy as np
from scipy import signal

HERE = Path(__file__).resolve().parent
CHAPTER = json.loads((HERE / 'chapter.json').read_bytes())
RIG = runpy.run_path(str(HERE.parent / 'lantern' / 'foley.py'))
SR, FPS = RIG['SR'], CHAPTER['range']['fps']
FRAMES = CHAPTER['range']['end']
SAMPLES = SR * FRAMES // FPS
smooth, clock, contour = (RIG[k] for k in ('smooth', 'clock', 'contour'))


def wheels(w, cadence, gain):
    """Two bogies, irregular flange knocks and a short rattle of loose metal."""
    first, last, step = cadence
    u = first
    while u < last:
        f = gain(u)
        pan = -.43 + .23 * np.sin(.071 * u)
        w.contact(u, f, pan, 'heel', .687)
        w.contact(u+2.41, f*.843, pan+.16, 'heel', .819)
        w.contact(u+3.173, .587*f, pan, 'ratchet', 1.13)
        u += step + w.rng.uniform(-.41, .46)


def river(w):
    w.call(4, 2.633, .11, .61, gain=.492)
    w.call(37, 1.183, .66, .913, child=True, gain=.469)
    for f in (8, 22.91, 38, 52.92, 67.87, 82.92):
        w.contact(f, .194-.0012*f, .22+.007*f, 'ratchet', .813+.17*(f%2))
        w.contact(f+.634, .113, .29, 'latch', .641)
    w.gust(31, 94, .283, -.41, .79, 1.42, .46)
    w.gust(75, 143, .464, -.57, .29, .91, .53)
    w.pip(118, .26, .318)
    w.pip(125, -.13, .415)
    w.gust(128, 218, .362, .76, -.75, .614, .73)
    for f in np.arange(114, 209, 4.662):
        k = smooth((f-107)/58)
        w.rustle(f, f+3.89, .061+.266*k, .57-1.193*k)
    wheels(w, (152, 312, 10.875), lambda f: .254-.00103*(f-152))


def on_deck(w):
    w.knock(219.5, .196, .15, .826, leather=True)
    w.hinge(231, .27, .234, .52)
    w.glass(253, .197, .468, 1.272, .637)
    w.gust(282, 379, .195, .89, -.6, 1.171)
    w.rustle(304, 346, .181, -.119)
    w.contact(342.71, .091, .319, 'lens', 1.421)
    w.rustle(369, 417, .149, -.32)
    w.rustle(427, 449, .126, .54)
    w.contact(444, .063, .487, 'ratchet', .943)
    w.rustle(446, 480, .163, .229)
    w.hinge(484, .361, .127, .561, True)
    w.contact(535, .088, -.112, 'ratchet', .579)
    w.rustle(546, 570, .082, .134)
    w.rustle(643, 663, .048, -.22)
    w.rustle(774, 808, .121, .187)


def discovery(w):
    w.hinge(795, .42, .381, .418, True)
    w.glass(805.4, .343, .497, 1.271)
    w.contact(811, .139, -.301, 'lens', 1.46)
    w.rustle(818, 847, .209, -.22)
    w.glass(843.1, .349, .45, 1.143)
    w.contact(849.5, .113, -.244, 'lens', 1.672)
    w.contact(878.37, .139, .38, 'ratchet', 1.369)
    w.rustle(883, 909, .205, .274)
    w.gust(918, 959, .215, .496, -.821, 1.387)
    w.rustle(931, 962, .213, .39)
    w.knock(960, .234, .286, 1.243, leather=True)
    w.hinge(967, .632, .476, .283, True)
    w.gust(965, 1037, .397, .003, .526, .812, .614)
    w.contact(1007, .18, .333, 'latch', 1.128)
    w.glass(1031, .246, .514, .953)


def outgoing(w):
    for i, f in enumerate(CHAPTER['signals']):
        w.hinge(f-15, .308, .589, .376, True)
        w.contact(f-2.17, .338, .384, 'latch', .947)
        w.glass(f-.12, .549, .318, 1.07-.18*i)
        w.gust(f-7, f+21, .474, .336, .768, .82, .353)
        w.crossing(f+2, f+22, .334, .829, .491, .72-.11*i)
    w.crossing(1147, 1215, -.688, .69, .673, .812)
    w.crossing(1165, 1242, -.865, .717, .609, .628)
    w.glass(1225, .139, .583, 1.47, .644)
    w.glass(1247, .107, .663, 1.286, .614)
    w.rustle(1288, 1347, .121, .413)
    w.hinge(1328, .572, .082, .39)
    w.rustle(1344, 1387, .132, -.412)


def incoming(w):
    w.contact(1395.77, .179, .212, 'lens', 1.56)
    w.call(1394, 1.579, .191, .489, child=True, gain=.50)
    w.contact(1431, .283, -.218, 'lens', .97)
    w.call(1429.81, 3.771, -.371, -.074, gain=.642)
    w.gust(1456, 1525, .341, -.631, .84, .781, .499)
    w.glass(1482, .428, -.428, .67, 1.526)
    for start, stop in ((1481, 1510), (1511, 1542)):
        for f in np.sort(w.rng.uniform(start, stop, 20)):
            q = (f - 1481)/61
            side = -.36 + w.rng.choice([-1, 1])*q*.343
            w.contact(f, .086 - .036*q, side, 'key', w.rng.uniform(.73, 2.66))
    w.call(1512.39, 1.581, .716, .836, True, .498)
    w.gust(1530, 1587, .167, .661, -.497, 1.053)


def salute(w):
    w.rustle(1580, 1596, .145, .052)
    w.knock(1591.72, .137, -.196, .946, leather=True)
    w.gust(1596, 1617, .319, .062, -.331, 1.638, .47)
    for f, pan in ((1618, -.313), (1633, .067), (1647, -.287), (1661, .038), (1677, -.27)):
        amount = .082 + .022 * np.sin(.37*f)
        w.rustle(f-10, f+4, amount, pan)
        w.contact(f+.116, .039, pan, 'ratchet', 2.191)
        if pan < 0:
            w.contact(f+.714, amount*.29, pan, 'key', 1.76+.33*pan)
    w.call(1686, 2.861, -.18, .436, gain=.393)
    w.call(1741, 1.321, .572, .82, child=True, gain=.318)
    w.gust(1681, 1792, .222, .8, -.682, 1.275, .382)
    w.pip(1736, .316, .217)
    w.pip(1745, .069, .243)
    wheels(w, (1713, 1784, 9.254), lambda f: .094*smooth((1798-f)/67))


def ambience(w):
    t = clock(FRAMES/FPS)
    frame = 1+t*FPS
    deck = smooth((frame-154)/104)*smooth((1709-frame)/74)
    hushed = smooth((frame-350)/110)*smooth((819-frame)/54)
    waiting = smooth((frame-1211)/59)*smooth((1432-frame)/83)
    pressure = (1-.57*hushed-.791*waiting)*(1-.638*deck)
    gusts = .918+.12*w.air(t, .77, 2.631)+.077*w.air(t, .4, 1.4)
    axle = w.air(t, 53, 88)*.014 + w.air(t, 107, 128)*.006
    for side in range(2):
        wind = .0132*w.air(t, 88, 258)+.0062*w.air(t, 264, 827)+.00127*w.air(t, 1390, 3519)
        rail = .0061*w.air(t, 179, 226)+.0086*w.air(t, 92, 117)+axle
        w.mix[:, side] += pressure*gusts*wind + deck*rail*(1-.81*waiting-.39*hushed)


def echoes(w):
    dry = w.mix.mean(axis=1)
    for side in range(2):
        tail = clock(1.296)
        impulse = w.air(tail, 197, 4713)*np.exp(-tail/.231)*smooth((tail-.04)/.063)
        impulse /= np.linalg.norm(impulse)
        w.mix[:, side] += .183*signal.fftconvolve(dry, impulse)[:SAMPLES]
        for dt, level in ((.0273, .087), (.0629, .052), (.1714, .042)):
            delay = round((1+side*.219)*dt*SR)
            w.mix[delay:, side] += level * dry[:-delay]


def atmosphere():
    w = RIG['workshop'](FRAMES, 19472055)
    for render in (river, on_deck, discovery, outgoing, incoming, salute, echoes, ambience):
        render(w)
    sound = signal.sosfilt(signal.butter(2, 36, btype='high', fs=SR, output='sos'), w.mix, axis=0)
    return sound * contour(clock(FRAMES/FPS), .153, 1.38)[:, None]
