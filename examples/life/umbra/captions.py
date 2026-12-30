"""Cut the sound captions with the picture. Frame numbers start at one."""
import argparse
from pathlib import Path

CUES = [
    (1, 45, '[A distant call fades into the wind.]'),
    (49, 120, '[Wheels clatter over the rails.]'),
    (127, 193, '[Brakes squeal. Steam rushes out.]'),
    (198, 247, '[A heavy jolt. Glass rattles.]'),
    (264, 343, '[A clock ticks in the wind.]'),
    (375, 418, '[A latch clicks. Glass rings.]'),
    (426, 468, '[A second ring. A dull clank.]'),
    (469, 510, '[The hinges groan.]'),
    (513, 550, '[Pip chirps.]'),
    (554, 608, '[A soft rush of air.]'),
    (611, 651, '[The lantern creaks and rattles.]'),
    (663, 730, '[Air swishes past. Leather creaks.]'),
    (746, 774, '[Wings flutter.]'),
    (775, 811, '[One click. A spring snaps back.]'),
    (816, 855, '[A chirp trails away.]'),
    (908, 966, '[Fabric rustles. Bracelets clink.]'),
    (985, 1044, '[The glass rings longer this time.]'),
    (1050, 1136, '[Wings beat in the air.]'),
    (1140, 1208, '[The wingbeats slow.]'),
    (1244, 1270, '[A high, clear ping.]'),
    (1271, 1333, '[Clicks come faster and faster.]'),
    (1334, 1388, '[A deep thump. Hinges groan.]'),
    (1391, 1475, '[Six heavy bolts slide home.]'),
    (1476, 1536, '[A low chime echoes across the water.]'),
    (1545, 1611, '[Steam hisses. The wheels turn.]'),
    (1613, 1702, '[The train picks up speed.]'),
    (1705, 1757, '[A flutter over the fading wheels.]'),
    (1763, 1800, '[One chirp. Another answers.]')
]


def stamp(n):
    ms = round(n*1000/30)
    return f'00:{ms//60000:02}:{ms//1000%60:02}.{ms%1000:03}'


def track(first=1, last=1800):
    if not 1 <= first <= last <= 1800:
        raise ValueError('Check the caption range')
    rows = ['WEBVTT']
    shown = (cue for cue in CUES if cue[1] >= first and cue[0] <= last)
    for a, b, text in shown:
        start = stamp(max(a, first)-first)
        end = stamp(min(b, last)-first+1)
        rows.append(f'{start} --> {end}\n{text}')
    return '\n\n'.join(rows)+'\n'


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('out', type=Path)
    parser.add_argument('--first', default=1, type=int)
    parser.add_argument('--last', default=1800, type=int)
    args = parser.parse_args()
    text = track(args.first, args.last)
    with args.out.open('x', encoding='utf-8') as target:
        target.write(text)
