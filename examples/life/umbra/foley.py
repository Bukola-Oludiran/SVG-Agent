"""A stereo railway, one swinging lamp and the sounds of a clockwork bird."""
import argparse
import json
from pathlib import Path
import runpy

import numpy as np
from scipy import signal
from scipy.io import wavfile

HERE = Path(__file__).resolve().parent
CHAPTER = json.loads((HERE / 'chapter.json').read_bytes())
RIG = runpy.run_path(str(HERE.parent / 'lantern' / 'foley.py'))
SR, FPS, LAST = RIG['SR'], CHAPTER['range']['fps'], CHAPTER['range']['end']
SHOT = {page['part']: page['first'] for page in CHAPTER['shots']}
clock, smooth, contour, hz = (RIG[k] for k in ('clock', 'smooth', 'contour', 'hz'))
FLASHES = (390, 434)
STRIKES = (1258, 1276, 1292, 1306, 1318, 1328)
BOLTS = (1394, 1408, 1426, 1439, 1455, 1469)


def drift(w):
    """Wind through the open doors. The air falls away at the match."""
    t = clock(LAST / FPS)
    f = 1 + t * FPS
    running = smooth((202-f)/117) + smooth((f-1510)/158)*smooth((1791-f)/138)
    near = smooth((f-283)/42)*smooth((1320-f)/79)
    still = smooth((f-1176)/35)*smooth((1251-f)/14)
    hush = (1-.586*near)*(1-.932*still)
    speed = .874 + .12*w.air(t, .47, 1.85)
    motor = w.air(t, 52, 86)*.019 + w.air(t, 94, 123)*.011 + w.air(t, 168, 192)*.0047
    surf = w.air(t, 117, 347)*.0092
    for side in range(2):
        draft = .019*w.air(t, 56, 167) + .0101*w.air(t, 199, 652) + .00273*w.air(t, 827, 2372)
        low = (.25+.74*running)*motor + .0041*w.air(t, 93, 127)
        w.mix[:, side] += ((draft+surf)*speed + low)*hush


def flange(w, frame, controls):
    level, pan, ratio = controls
    t = clock(.367)
    hum = hz((162+53*np.exp(-t/.052)+.91*w.air(t, 4, 87))*ratio)
    ring = np.sin(hum)+.89*np.sin(4.617*hum)+.351*np.sin(9.718*hum)
    burr = w.air(t, 1007, 5313)*np.exp(-t/.013)*.172
    clank = .103*ring*np.exp(-t/.039)+burr
    w.add(frame, clank*contour(t, .00071, .061), level, pan)


def wheels(w, frames, level):
    for i, f in enumerate(frames):
        p = .77*np.sin(i*.764-.54)
        k = level*w.rng.uniform(.779, 1.09)
        flange(w, f, (k, p, .936))
        w.contact(f, k*.673, p, 'heel', .637)
        flange(w, f+2.84, (k*.786, p-.084, 1.11))
        w.contact(f+3.06, k*.647, p-.079, 'heel', .727)
        w.rustle(f, f+6.73, k*.263, p)


def steam(w, start, level):
    t = clock(2.737)
    env = contour(t, .197, 2.54)
    bend = 1-.8*smooth(t/2.57)
    jets = .062*w.air(t, 741, 4518)+.018*w.air(t, 4936, 8981)
    low = .11*w.air(t, 268, 886) + .061*w.air(t, 73, 170)
    w.add(start, env*(low+.76*jets)*(.68+.084*w.air(t, 8, 24)), level, .97*bend-.39)


def slow(w):
    t = clock(2.431)
    v = t/t[-1]
    drag = hz(329+392*v**.624+9*w.air(t, 2, 21))
    flange = np.sin(drag+1.22*np.sin(drag*2.711)) + np.sin(drag*1.03)*.44
    brake = .014*flange + .044*w.air(t, 464, 1496) + .034*w.air(t, 159, 718)
    w.add(125, brake*contour(t, 1.637, .81)*(.671+.09*w.air(t, 3, 19)), .88, -.24+.85*v)
    steam(w, 174, .446)
    w.gust(155, 224, .494, -.511, .561, .491, .63)
    w.knock(198.76, .535, .33, .697)
    w.knock(201.16, .273, -.54, 1.154, leather=True)
    w.hinge(209, .683, .471, -.25)
    w.contact(218, .233, .38, 'latch', .814)
    w.rustle(205, 245, .261, -.38)
    w.glass(224, .224, .47, 1.113, .427)


def arrive(w):
    w.call(1, 1.547, .221, .779, child=True, gain=.291)
    w.pip(13, -.712, .343)
    w.gust(6, 76, .483, -.16, -.81, 1.07)
    wheels(w, (5, 18, 30, 40, 48, 55, 62, 70, 79, 89, 101, 115, 134, 159, 188), .221)
    w.crossing(26, 66, .41, -.634, .449, .429)
    w.gust(67, 151, .46, .59, -.57, .682)
    slow(w)


def tick(w, frame, pan):
    w.contact(frame, .164, pan, 'ratchet', .715)
    w.contact(frame+.873, .121, pan+.062, 'key', .847)


def refusal(w):
    w.gust(241, 331, .233, .68, -.671, 1.468)
    for i, f in enumerate([264, 287, 310, 333]):
        tick(w, f, -.44+.221*i)
    w.knock(359, .127, -.138, 1.295, leather=True)
    w.rustle(351, 386, .237, .146)
    for i, f in enumerate(FLASHES):
        w.hinge(f-17, .443, .393, .39, rising=True)
        w.gust(f-14, f+19, .413, .43, -.314, .814)
        w.contact(f-1.69, .219, .377, 'latch')
        w.glass(f, .574, .29, 1.07-.18*i)
    w.contact(451.76, .391, -.024, 'latch', .724)
    w.hinge(457, 1.484, .519, -.346)
    w.knock(504, .336, -.423, .652)
    w.pip(513, .656, .408)


def pendulum(w):
    a = SHOT['swing']
    w.contact(a, .162, .493, 'ratchet', .743)
    w.hinge(a+1, .513, .269, .641, True)
    w.gust(a+8, a+68, .286, .739, -.658, .93)
    w.glass(a+28, .188, .101, 1.347, .643)
    w.hinge(a+73, .736, .372, -.54)
    w.contact(a+89, .256, -.268, 'key', .788)
    w.glass(a+96, .281, -.15, 1.347, .447)
    w.contact(a+104, .193, -.27, 'ratchet', .635)
    w.rustle(a+117, a+190, .272, -.469)
    w.gust(a+127, a+204, .252, -.63, .667, 1.121)
    w.glass(a+166, .144, .284, 1.347, .467)
    w.knock(a+183, .124, -.424, 1.481, leather=True)
    w.contact(a+196, .144, -.641, 'ratchet', .992)


def click(w, frame, pan):
    w.contact(frame-2.03, .126, pan, 'ratchet', 1.624)
    w.contact(frame-.08, .357, pan, 'latch', 1.029)
    w.contact(frame+.376, .262, pan, 'lens', .946)
    w.contact(frame+1.923, .156, pan, 'ratchet', .718)


def clue(w):
    w.crossing(745, 800, .877, -.82, .446, .784)
    for t in [755, 762.38, 769.67, 783, 792]:
        w.rustle(t, t+5.76, .218, .734-.045*(t-754))
    click(w, 775, -.423)
    w.contact(800, .219, -.393, 'latch', .678)
    w.pip(819, -.729, .207)
    w.rustle(834, 879, .324, -.39)
    w.knock(857, .121, -.517, 1.39, leather=True)
    tick(w, 891.26, -.367)
    w.hinge(924, .557, .301, -.452, True)
    w.contact(948.41, .098, -.316, 'lens', 1.086)
    w.rustle(956, 1008, .276, .482)
    w.hinge(968, .707, .387, .397)
    w.contact(989, .159, .566, 'latch')
    w.glass(1001, .476, .579, 1.051, 1.478)
    w.gust(976, 1053, .326, .564, .17, .914)


def entering(w):
    w.crossing(1027, 1097, .814, -.152, .318, .58)
    for i, t in enumerate((1039, 1051, 1063, 1076, 1088, 1101, 1114, 1126, 1138, 1151, 1165, 1181, 1197)):
        p = .614-.052*i
        gain = .208*(1-smooth((t-1156)/56))
        w.rustle(t, t+8, gain, p)
        w.contact(t+1.41, .38*gain, p, 'ratchet', .987)
        w.rustle(t+5.14, t+11.45, .54*gain, p+.04)
    w.pip(1061, .311, .312)
    w.gust(1127, 1186, .243, .517, -.61, 1.34)
    w.hinge(1155, .638, .372, -.17)
    w.contact(1193, .139, -.188, 'ratchet', .571)
    w.contact(1207, .095, -.064, 'key', .827)


def unlock(w):
    w.contact(1244.21, .251, -.119, 'key', 1.47)
    w.glass(1251, .443, -.161, 1.187, 1.39)
    for i, f in enumerate(STRIKES):
        click(w, f, (-.63, 0, .63, .63, 0, -.63)[i])
    w.gust(1289, 1369, .308, .386, -.791, .615, .762)
    w.knock(1337.31, .554, -.108, .727)
    w.hinge(1331, .72, .633, -.49, True)
    w.crossing(1336, 1379, -.09, .703, .436, .362)


def lifting(w):
    for i, f in enumerate(BOLTS):
        p = (-1 if not i % 2 else 1)*(.873-i*.134)
        w.gust(f-47, f+6, .211, p, p*.72, .431)
        w.hinge(f-43, 1.297, .373, p, rising=True)
        w.knock(f-.12, .508, p, .761)
        w.contact(f+.183, .266, p, 'latch', .781)
        w.contact(f+3.38, .117, p, 'ratchet', .637)
    w.glass(1476, .459, 0, .646, 1.43)
    w.crossing(1471, 1507, 0, -.855, .433, .566)
    w.crossing(1474, 1509, 0, .81, .355, .417)
    w.rustle(1500, 1543, .217, -.478)
    w.hinge(1529, .321, .329, .237)
    w.knock(1551, .169, .39, 1.112, leather=True)


def answer(w):
    t = clock(.214)
    u = t/t[-1]
    slide = 982+728*np.sin(3.87*u**.61)-263*u
    ph = hz(slide+.062*slide*w.air(t, 37, 129))
    trill = np.sin(ph+.16*np.sin(ph*1.91))+.127*np.sin(ph*2.414)
    shell = .883*trill + .057*w.air(t, 1141, 4473)
    w.add(1786, shell*contour(t, .021, .132), .089, -.449)


def leave(w):
    steam(w, 1545, .364)
    wheels(w, (1552, 1581, 1604, 1623, 1638, 1651, 1663, 1674, 1684, 1694, 1703, 1711, 1719, 1726), .289)
    w.gust(1558, 1652, .429, .82, -.617, .71)
    w.crossing(1581, 1662, .841, -.824, .416, .394)
    w.gust(1637, 1733, .413, .541, -.769, 1.047)
    for t in (1706, 1718, 1729, 1741, 1755, 1771):
        w.rustle(t, t+7, .323, .843-(t-1700)*.011)
        w.contact(t, .117, .412, 'ratchet', 1.027)
    w.pip(1768, .44, .567)
    w.glass(1785, .41, -.422, 1.271, .315)
    answer(w)


def returns(w):
    mono = w.mix.mean(axis=1)
    for side in range(2):
        t = clock(1.45)
        tail = w.air(t, 137, 3464)*np.exp(-t/.29)*smooth((t-.062)/.086)
        tail /= np.linalg.norm(tail)
        w.mix[:, side] += .224*signal.fftconvolve(mono, tail)[:len(mono)]
        reflections(w.mix[:, side], mono, side)


def reflections(channel, mono, side):
    for delay, gain in ((.0191, .083), (.042, .061), (.108, .059), (.189, .042)):
        n = round(delay*SR*(1+.36*side))
        channel[n:] += gain*mono[:-n]


def mix():
    w = RIG['workshop'](LAST, 49833)
    for sound in (arrive, refusal, pendulum, clue, entering, unlock, lifting, leave, returns, drift):
        sound(w)
    dry = signal.sosfilt(signal.butter(2, 37, 'high', fs=SR, output='sos'), w.mix, axis=0)
    edge = contour(clock(LAST/FPS), .096, .249)
    out = .823*np.tanh(2.69*dry)*edge[:, None]
    if not np.all(np.isfinite(out)):
        raise ValueError('Invalid effect level')
    return np.rint(out*32767).astype('<i2')


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('output', type=Path)
    p.add_argument('--take', type=Path, required=True)
    args = p.parse_args()
    take = json.loads(args.take.read_bytes())
    if take not in ({}, {'performance': 'film'}):
        raise ValueError('Choose an umbra film take')
    with args.output.open('xb') as stream:
        wavfile.write(stream, SR, mix())


if __name__ == '__main__':
    main()
