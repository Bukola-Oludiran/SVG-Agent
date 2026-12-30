"""The Bird Below. The station bed and the short reply use separate clocks.
All cues are original effects synthesized from noise, impacts and resonators.
The editor can move the reply without processing the bed again.
"""
from pathlib import Path
import argparse
import json
import runpy
import wave

import numpy as np
from scipy import signal

HERE = Path(__file__).resolve().parent
CAPTIONS = runpy.run_path(str(HERE/'captions.py'))
LAST, FPS, cues = (CAPTIONS[k] for k in ('LAST', 'FPS', 'cues'))
STATION = runpy.run_path(str(HERE.parent/'umbra'/'foley.py'))
SR, RIG, clock, smooth, contour, hz = (STATION[k] for k in ('SR', 'RIG', 'clock', 'smooth', 'contour', 'hz'))
SPF = SR // FPS
workshop = RIG['workshop']


def air(w):
    t = clock(LAST/FPS)
    f = 1+t*FPS
    above = smooth((219-f)/118) + smooth((f-1507)/116)*smooth((1794-f)/72)
    inside = smooth((f-291)/62)*smooth((1082-f)/72)
    fall = smooth((f-1134)/91)*smooth((1452-f)/133)
    stand = 1-.82*smooth((f-525)/41)*smooth((986-f)/67)
    rumble = w.air(t, 46, 83)*.021+w.air(t, 94, 126)*.0078+w.air(t, 176, 215)*.004
    broad = w.air(t, 69, 192)*.012+w.air(t, 273, 503)*.0068
    for side in range(2):
        pressure = .826+.081*w.air(t, .37, 1.91)
        draft = .013*w.air(t, 147, 416)+.00541*w.air(t, 593, 963)+.00227*w.air(t, 1316, 3664)
        low = (.21+.6*above)*rumble+.004*w.air(t, 62, 163)
        stream = (broad+draft)*pressure*(1-.71*inside+.572*fall)
        w.mix[:, side] += stand*(stream+low)


def feather(w, frame, wing):
    channel, little = wing
    gain = .652 if little else 1
    span = (.193 if little else .267) * w.rng.uniform(.91, 1.074)
    t = clock(span)
    u = t/t[-1]
    ratio = (1.67 if little else 1)*w.rng.uniform(.917, 1.143)
    rush = .053*w.air(t, 188*ratio, 608*ratio)+.0197*w.air(t, 1200*ratio, 3105*ratio)
    airfoil = hz(ratio*(384-179*u+6*w.air(t, 9, 73)))
    sweep = (.81+.227*np.cos(21*u))*rush+.0169*np.sin(airfoil)
    force = w.rng.uniform(.826, 1.04)*gain
    w.add(frame, contour(t, span*.369, span*.631)*sweep, force, channel)
    w.contact(frame+2.44, .123*force, channel, 'ratchet', ratio*1.1)


def fledgling(w, frame, placement):
    pan, gain, size = placement
    t = clock(.264)
    u = t/t[-1]
    bend = 1136-426*np.sin(7.71*u+.216)*np.exp(-1.12*u)+832*smooth((u-.371)*1.797)
    throat = hz(size*bend*(1+.013*w.air(t, 29, 69)+.032*np.sin(u*48.167)))
    reed = np.sin(throat+.137*np.sin(.941*throat))+.249*np.sin(2.049*throat)
    breath = .18*w.air(t, 883, 3472)+.065*w.air(t, 2614, 5321)
    catch = 1-.61*np.exp(-((u-.39)*11)**2)
    chirp = (reed+breath)*contour(t, .011, .123)*(.814+.093*w.air(t, 32, 71))*catch
    w.add(frame, chirp, .134*gain, pan)
    w.contact(frame+.487, .128*gain, pan, 'ratchet', 1.76*size)


def approach(w):
    STATION['wheels'](w, (4, 17, 29, 43, 56, 68, 81, 96, 114, 136, 163, 192), .242)
    STATION['slow'](w)
    w.gust(1, 96, .331, .71, -.428, 1.047)
    for f in (3, 16, 29):
        feather(w, f, (.273, False))
    w.rustle(32, 46, .49, .41)
    w.contact(42, .46, .47, 'ratchet', 1.39)
    feather(w, 65, (-.484, True))
    feather(w, 77, (-.671, True))
    w.gust(82, 197, .317, .82, -.671, .719)
    w.glass(158, .256, -.114, .783, .473)
    w.knock(200, .443, .218, .728, True)


def lantern(w):
    w.hinge(218, 1.437, .432, .13)
    w.contact(246, .229, .017, 'key', .807)
    w.rustle(259, 288, .38, .493)
    w.glass(290, .151, -.14, .883, .461)
    for f in (318, 331, 347, 362, 379):
        feather(w, f, (.691, False))
    w.contact(350, .11, .61, 'key', 1.83)
    w.contact(365, .088, -.445, 'ratchet', 1.42)
    w.pip(378, .618, .617)
    w.hinge(393, .639, .341, .315)
    w.rustle(405, 457, .382, -.133)
    w.rustle(445, 478, .296, .217)
    w.contact(464, .334, .392, 'heel', .943)
    w.glass(474, .283, .329, .733, 1.12)
    w.gust(487, 531, .171, .347, -.497, .869)


def behind_glass(w, c):
    w.rustle(527, 558, .139, .248)
    for f, gain in ((c['question'], .531), (c['again'], .749)):
        w.knock(f, gain*.663, -.179, 1.827, True)
        w.contact(f, gain*.448, -.295, 'lens', .649)
        w.glass(f+.141, gain*.374, -.281, .756, .454)
    w.rustle(630, 655, .176, .475)
    for f in (653, 674, 695, 716):
        w.contact(f, .097, -.461, 'ratchet', 1.15 if f%2 else .941)
        w.contact(f+.963, .048, -.32, 'ratchet', 1.739)
    w.gust(651, 725, .055, -.043, .31, 1.738)
    w.rustle(698, 728, .184, .56)


def open_lens(w, c):
    w.contact(907, .399, .409, 'ratchet', 1.339)
    w.contact(912, .305, -.28, 'latch', 1.214)
    f = c['open']
    w.contact(f, .478, -.061, 'latch', .942)
    w.hinge(f+.437, 2.719, .663, .14, True)
    for i, t in enumerate((0, 9, 17, 24, 30, 35, 39, 43, 47, 52, 58, 65, 74, 87)):
        w.contact(f+t, .25, .498*np.cos(i*.537), 'ratchet', 1.142+.097*np.sin(i*7))
    w.gust(943, 1041, .517, -.462, .613, .79)
    w.glass(993, .438, -.246, .949, .97)
    w.knock(1033, .494, .464, 1.388)
    w.contact(1042, .34, .328, 'key', 1.384)
    w.contact(1045, .272, .283, 'key', 1.658)
    w.rustle(1069, 1091, .23, .113)
    fledgling(w, 1101, (-.026, .793, 1.026))
    w.contact(1136, .371, .227, 'ratchet', .924)
    w.hinge(1137, .32, .478, .295)


def diving(w):
    w.gust(1141, 1247, .65, .368, -.686, 1.44)
    w.crossing(1147, 1209, .081, -.568, .392, 1.09)
    fledgling(w, 1161, (-.23, .388, .936))
    w.gust(1228, 1319, .562, -.67, .621, .667)
    w.crossing(1253, 1347, .883, -.748, .549, .837)
    for f in (1265, 1281, 1296, 1311, 1326, 1343, 1357, 1373):
        feather(w, f, (.722-(f-1265)*.0117, False))
    w.gust(1328, 1387, .422, -.171, .679, .788)
    feather(w, 1373, (.25, True))
    feather(w, 1389, (.239, True))
    w.rustle(1395, 1411, .418, .211)
    w.gust(1396, 1426, .577, .283, -.689, 1.39, .27)
    w.contact(1403, .487, .135, 'ratchet', .848)
    for f in (1402, 1422, 1442):
        feather(w, f, (.173, True))
    fledgling(w, 1442, (.063, .562, 1.023))


def away(w):
    w.hinge(1465, .844, .323, -.342, True)
    for f in (1478, 1503):
        w.contact(f, .447, .378-(f-1478)*.027, 'ratchet', 1.727)
    w.rustle(1497, 1532, .411, .386)
    w.glass(1537, .28, -.397, .886, .749)
    STATION['steam'](w, 1553, .313)
    STATION['wheels'](w, (1564, 1589, 1609, 1625, 1638, 1650, 1661, 1672, 1682, 1691), .223)
    w.gust(1582, 1695, .388, .827, -.676, .942)
    w.gust(1667, 1768, .248, .783, -.857, 1.71)
    for f in (1633, 1648, 1662, 1675, 1688, 1702, 1729, 1743, 1758, 1776):
        feather(w, f, (.344-(f-1633)*.00278, False))
    for f in (1651, 1671, 1691, 1711, 1731, 1752, 1772):
        feather(w, f, (.699, True))
    w.pip(1725, -.056, .693)
    w.pip(1735, -.024, .581)
    fledgling(w, 1765, (.626, .76, 1.086))
    fledgling(w, 1775, (.509, .644, 1.13))


def finish(w, edges, gain):
    STATION['returns'](w)
    dry = signal.sosfilt(signal.butter(2, 37, 'high', fs=SR, output='sos'), w.mix, axis=0)
    envelope = contour(clock(len(dry)/SR), *edges)
    samples = gain*np.tanh(2.806*dry)*envelope[:, None]
    if not np.all(np.isfinite(samples)):
        raise ValueError('Invalid sound sample')
    return np.rint(samples*32767).astype('int32')


def background():
    w = workshop(LAST, 120517)
    marks = cues({})
    approach(w)
    lantern(w)
    behind_glass(w, marks)
    open_lens(w, marks)
    diving(w)
    away(w)
    air(w)
    return finish(w, (.046, .281), .808)


def answer(c):
    start = c['answer']
    tap, second = c['tap']-start+1, c['second']-start+1
    w = workshop(c['settle']-start, 213247)
    w.rustle(9, 29, .226, .427)
    w.hinge(17, .791, .213, .371)
    w.rustle(tap-14, tap-.212, .238, .198)
    w.rustle(second-11, second-.424, .182, .295)
    for f, energy in ((tap, .636), (second, .815)):
        w.contact(f, energy*.86, .263, 'key', 1.167)
        w.glass(f, energy, .065, 1.028, .787)
        w.knock(f+.037, .253, .171, 1.216)
    w.contact(second+4.2, .217, -.33, 'ratchet', .671)
    fledgling(w, c['reply']-start+1, (.215, .684, 1.063))
    return finish(w, (.026, .267), .772)


def mix(c, bed):
    data = bed.copy()
    pos = (c['answer']-1)*SPF
    stem = answer(c)
    data[pos:pos+len(stem)] += stem
    if abs(data).max() >= 31785:
        raise ValueError('Not enough headroom')
    return data.astype('<i2')


def print_wav(path, samples):
    with path.open('xb') as stream, wave.open(stream, 'wb') as writer:
        writer.setparams((2, 2, SR, len(samples), 'NONE', ''))
        writer.writeframes(samples.tobytes())


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('output', type=Path)
    parser.add_argument('--take', type=Path, required=True)
    args = parser.parse_args()
    c = cues(json.loads(args.take.read_bytes()))
    print_wav(args.output, mix(c, background()))


if __name__ == '__main__':
    main()
