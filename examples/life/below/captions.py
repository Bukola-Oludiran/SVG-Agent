"""Sound captions for full scenes or inclusive excerpts of The Bird Below."""
from pathlib import Path
import argparse
import json

CHAPTER = json.loads(Path(__file__).with_name('chapter.json').read_bytes())
LAST = CHAPTER['range']['end']
FPS = CHAPTER['range']['fps']


def cues(take):
    if not isinstance(take, dict) or set(take) - {'answerDelay', 'performance'}:
        raise ValueError('Choose a below take')
    delay = take.get('answerDelay', 0)
    if take.get('performance', 'film') != 'film' or type(delay) is not int or not 0 <= delay <= 12:
        raise ValueError('Choose a film delay of 0 through 12')
    links = CHAPTER['cues']
    result = {}
    for key in links:
        resolve(key, (links, result, delay), set())
    return result


def resolve(key, data, seen):
    links, result, delay = data
    if key in result:
        return result[key]
    if key in seen or key not in links:
        raise ValueError('Check the cue links at ' + key)
    link = links[key]
    mark = link.get('at')
    if mark is None:
        mark = resolve(link['after'], data, seen | {key}) + link['offset']
    result[key] = mark + (delay if key == 'answer' else 0)
    return result[key]


def approach(c):
    return [
        (1, 63, '[Train wheels rattle. A pair of metal wings folds.]'),
        (65, 103, '[One more wingbeat.]'),
        (117, 199, '[Brakes squeal overhead. Steam hisses.]'),
        (218, 286, '[A lamp creaks in the wind.]'),
        (327, 392, '[Wings tick. Pip chirps.]'),
        (405, 482, '[A sleeve brushes the lamp.]'),
        (484, 551, '[Glass hums softly.]'),
        (c['question'], c['again']+25, '[Two muffled taps inside the glass.]'),
        (651, 711, '[The clock ticks.]'),
    ]


def events(c):
    return approach(c) + [
        (c['answer']+8, c['tap']-5, '[A glove creaks.]'),
        (c['tap'], c['second']+28, '[The key taps twice. Glass rings.]'),
        (c['reply'], c['settle'], '[A chirp from inside.]'),
        (904, c['open']-1, '[A catch clicks.]'),
        (c['open'], 1034, '[Gears turn. Air rushes in.]'),
        (1041, 1094, '[A small clink on the brass rail.]'),
        (1105, 1147, '[A tiny chirp. The rail slips.]'),
    ] + flight()


def flight():
    return [
        (1152, 1239, '[Wind whistles past.]'),
        (1259, 1344, '[Wings slice through the air.]'),
        (1372, 1449, '[A flutter, then a strong wingbeat.]'),
        (1474, 1547, '[Two small clicks. The lantern settles.]'),
        (1557, 1646, '[The wheels begin to turn.]'),
        (1651, 1715, '[The train fades into the wind.]'),
        (1725, 1759, '[Pip chirps twice.]'),
        (1764, LAST, '[A smaller bird answers.]'),
    ]


def stamp(frames):
    ms = round(frames*1000/FPS)
    return f'00:{ms//60000:02}:{ms//1000%60:02}.{ms%1000:03}'


def track(marks, first=1, last=LAST):
    if not 1 <= first <= last <= LAST:
        raise ValueError('Check the caption range')
    rows = ['WEBVTT']
    visible = (row for row in events(marks) if row[0] <= last and row[1] >= first)
    for a, b, text in visible:
        start = stamp(max(a, first)-first)
        end = stamp(min(b, last)-first+1)
        rows.append(f'{start} --> {end}\n{text}')
    return '\n\n'.join(rows)+'\n'


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('out', type=Path)
    parser.add_argument('--first', default=1, type=int)
    parser.add_argument('--last', default=LAST, type=int)
    parser.add_argument('--take', type=Path, required=True)
    args = parser.parse_args()
    marks = cues(json.loads(args.take.read_bytes()))
    with args.out.open('x', encoding='utf-8') as target:
        target.write(track(marks, args.first, args.last))


if __name__ == '__main__':
    main()
