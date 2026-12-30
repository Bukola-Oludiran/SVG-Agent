"""Write optional captions as a sidecar. Keep one-based part frames and rebase each selected range."""
import argparse
from pathlib import Path
import runpy

SOUND = runpy.run_path(str(Path(__file__).with_name('foley.py')))
LAST = SOUND['STAGE']['FRAMES']
FPS = SOUND['STAGE']['FPS']
BEFORE = [
    (4, 37, '[A low call above a ticking clock.]'),
    (38, 86, '[A higher voice joins it.]'),
    (96, 134, '[Wind whistles. Pip chirps twice.]'),
    (145, 211, '[Wheels clatter along the rails.]'),
    (223, 273, '[A soft knock. Glass rings.]'),
    (305, 363, '[Cloth flutters in the wind.]'),
    (429, 476, '[The wind dies away.]'),
    (482, 534, '[A hinge creaks.]')
]
AFTER = [
    (795, 835, '[Glass chimes against brass.]'),
    (843, 894, '[A second chime.]'),
    (923, 982, '[Leather creaks. The lantern clicks.]'),
    (1000, 1041, '[A rush of air.]'),
    (1059, 1100, '[One clear note rings out.]'),
    (1112, 1152, '[A second note.]'),
    (1156, 1234, '[Two whistles recede into the wind.]'),
    (1296, 1369, '[A faint creak on the deck.]'),
    (1394, 1429, '[A distant high call.]'),
    (1430, 1481, '[A deeper call answers.]'),
    (1483, 1554, '[Little bells ripple under the calls.]'),
    (1582, 1618, '[A soft tap on brass.]'),
    (1621, 1675, '[Fabric beats in the wind.]'),
    (1686, 1738, '[A long, low call.]'),
    (1741, LAST, '[Pip chirps as the voices fade.]')
]


def cues(direction):
    (oru, offer), (ama, reply) = SOUND['lines'](direction)
    start, end = reply['words'].split('… ')
    speech = [(oru, oru + offer['frames']-1, 'Oru  ·  '+offer['words']),
              (ama, ama+35, 'Ama  ·  '+start+'…'),
              (ama+36, ama+reply['frames']-1, end)]
    return BEFORE + speech + AFTER


def stamp(frame):
    ms = round(frame*1000/FPS)
    minutes, rest = divmod(ms, 60000)
    return f'00:{minutes:02}:{rest//1000:02}.{rest%1000:03}'


def track(direction, first=1, last=LAST):
    if not 1 <= first <= last <= LAST:
        raise ValueError('Check exposure numbers')
    rows = ['WEBVTT']
    for a, b, caption in cues(direction):
        if b < first or a > last:
            continue
        start = stamp(max(first, a)-first)
        end = stamp(min(last, b)-first+1)
        rows.append(f'{start} --> {end}\n{caption}')
    return '\n\n'.join(rows)+'\n'


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('output', type=Path)
    p.add_argument('--take', type=Path, required=True)
    p.add_argument('--first', default=1, type=int)
    p.add_argument('--last', default=LAST, type=int)
    args = p.parse_args()
    text = track(SOUND['selected'](args.take), args.first, args.last)
    with args.output.open('x', encoding='utf-8') as stream:
        stream.write(text)


if __name__ == '__main__':
    main()
