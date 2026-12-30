"""Time the sound captions in the same inclusive frames as the drawing."""
import argparse
from pathlib import Path

CUES = [
    (4, 41, "[A distant clock ticks. A bell rings.]"),
    (43, 94, "[A deep call falls away in the wind.]"),
    (102, 146, "[Pip chirps twice. Metal wings whir.]"),
    (150, 194, "[A whistle sweeps past the train.]"),
    (198, 234, "[Two bright pings.]"),
    (248, 296, "[Cloth flutters in the wind.]"),
    (315, 379, "[A rushing whistle grows louder.]"),
    (384, 426, "[Glass rings. A low thud follows.]"),
    (435, 480, "[The metal catches groan.]"),
    (496, 527, "[A spring snaps. Air whistles.]"),
    (528, 568, "[Leather slaps brass. A boot hits the deck.]"),
    (571, 615, "[A scuff, then a second footfall.]"),
    (630, 682, "[A glove creaks over a muffled double beat.]"),
    (691, 736, "[A small cry comes from inside the glass.]"),
    (741, 789, "[A click. Bubbles pop.]"),
    (810, 899, "[A deeper call answers from far away.]"),
    (917, 957, "[Leather creaks. The deck groans.]"),
    (960, 1012, "[Wind rises over a quickening pulse.]"),
    (1014, 1059, "[The calf calls again.]"),
    (1063, 1101, "[A latch clicks. The glass sings out.]"),
    (1104, 1148, "[A high call trails off into the wind.]"),
    (1157, 1225, "[The adult whale answers.]"),
    (1234, 1302, "[Metal fins flutter beneath the calf’s call.]"),
    (1308, 1358, "[A low rumble. The clock ticks.]"),
    (1362, 1392, "[A soft tap. A whistle rises.]"),
    (1394, 1436, "[A bell rings over two fading calls.]"),
]


def stamp(n):
    ms = round(n*1000/30)
    return f'00:00:{ms//1000:02}.{ms%1000:03}'


def track(first=1, last=1440):
    if not 1 <= first <= last <= 1440:
        raise ValueError('Check exposure numbers')
    rows = ['WEBVTT']
    for a,b,caption in CUES:
        if b < first or a > last:
            continue
        start = stamp(max(a, first)-first)
        end = stamp(min(b, last)-first+1)
        rows.append(f'{start} --> {end}\n{caption}')
    return '\n\n'.join(rows)+'\n'


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('out', type=Path)
    parser.add_argument('--first', default=1, type=int)
    parser.add_argument('--last', default=1440, type=int)
    p = parser.parse_args()
    content = track(p.first, p.last)
    with p.out.open('x', encoding='utf-8') as stream:
        stream.write(content)
