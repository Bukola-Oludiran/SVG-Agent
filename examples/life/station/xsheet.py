"""Build an OpenToonz Xsheet for a compact film or one editable range.

A full virtual scene needs a matching record for every drawing. A shot
uses actual PNGs and keeps source numbers on the levels, with local row
one mapped to the first exposure. Sound gets the same contiguous cut.
"""
import argparse
from hashlib import sha256
from importlib.util import module_from_spec, spec_from_file_location
import io
import json
from pathlib import Path
import struct
import wave
from xml.etree import ElementTree as ET

LAMP = ['Sky', 'Distance', 'Deck', 'Shadows', 'Hoist', 'Rear', 'Middle', 'Front', 'Crystal', 'Flight', 'Wind', 'Light']
STATION = ['Sky', 'City', 'Express', 'Viaduct', 'Iris', 'Shade',
           'Rear', 'Middle', 'Front', 'Pip', 'Rail', 'Light']
RETURN = ['Sky', 'Spires', 'Bridge', 'Gate', 'Shadows', 'Rear', 'Front', 'Light']


def native(agent):
    name = agent / 'acting.py'
    if name.is_symlink() or not name.is_file():
        raise ValueError('Set --agent to the trusted local OpenToonz agent folder')
    spec = spec_from_file_location('acting', name)
    module = module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def new(path, text):
    if path.is_symlink():
        raise ValueError(path)
    if path.exists() and path.is_file() and path.read_text() == text:
        return
    with path.open('x', encoding='utf8') as out:
        out.write(text)


def audio(src, dest, first, last):
    with wave.open(str(src), 'rb') as wav:
        rate = wav.getframerate()
        if (wav.getnchannels(), rate, wav.getsampwidth()) != (2, 48000, 2):
            raise ValueError('Expected 48 kHz stereo, 16 bit')
        begin = (first - 1) * rate // 30
        count = (last + 1 - first) * rate // 30
        if wav.getnframes() < begin + count:
            raise ValueError('The effects track ends early')
        wav.setpos(begin)
        raw = wav.readframes(count)
        if len(raw) != count * 4:
            raise ValueError('Incomplete effects track')
    result = io.BytesIO()
    with wave.open(result, 'wb') as clip:
        clip.setparams((2, 2, rate, count, 'NONE', 'not compressed'))
        clip.writeframes(raw)
    if dest.is_symlink() or not dest.exists() or dest.read_bytes() != result.getvalue():
        with dest.open('xb') as stream:
            stream.write(result.getvalue())


def record(root, t, camera, levels):
    path = root / 'records' / f'{t:04}.json'
    if path.is_symlink() or path.stat().st_size > 1048576:
        raise ValueError('Use original local records')
    row = json.loads(path.read_bytes())
    if ((row['t'], row['view'], row['quality']) != (t, camera, 'detailed') or
            set(row['layers']) != set(levels) or not row['pixel'] or row['pixel'] % 32):
        raise ValueError('Check camera or exposure ' + str(t))
    for name in levels:
        if len(bytes.fromhex(row['layers'][name]['png'])) != 32 or row['celBytes'][name] <= 0:
            raise ValueError('Missing virtual layer ' + name)
    return row['pixel'], row['take']


def timeline(camera):
    chapters = {'signal': 'farewell', 'shadow': 'umbra', 'glass': 'below'}
    if camera in chapters:
        folder = chapters[camera]
        chapter = Path(__file__).resolve().parents[1] / folder / 'chapter.json'
        info = json.loads(chapter.read_bytes())
        return LAMP, info['title'], info['range']['end']
    if camera == 'lamp':
        return LAMP, 'The Weight of a Star', 1440
    if camera == 'main':
        return STATION, 'The Last Passenger', 1110
    return RETURN, 'The Return Trip - ' + camera.capitalize(), 240


def assemble(folder, agent, camera, first, last, sound=None, virtual=False):
    levels, title, end = timeline(camera)
    if not 1 <= first <= last <= end:
        raise ValueError('Select an inclusive range of drawing numbers')
    root = folder / camera
    if root.is_symlink() or not root.is_dir():
        raise ValueError('The camera is missing')
    for name in ('records', 'inputs', 'scenes', 'extras', 'outputs', 'drawings', 'palettes', 'scripts'):
        if (root / name).is_symlink():
            raise ValueError('Use local project folders')
    acting = native(agent)
    numbers = list(range(first, last+1))
    if virtual:
        if first != 1 or last != end:
            raise ValueError('Use the complete timeline for a virtual scene')
        rows = {json.dumps(record(root, t, camera, levels), sort_keys=True) for t in numbers}
        if len(rows) != 1:
            raise ValueError('Different takes in the same timeline')
        w, take = json.loads(rows.pop())
        if take != json.loads((folder / 'Take.json').read_bytes()):
            raise ValueError('Different take in records')
        h = w * 9 // 16
        if (root / 'inputs').exists() and any((root / 'inputs').glob('*.png')):
            raise ValueError('Keep artist drawings separate from compact records')
    else:
        title += f' {first:04}-{last:04}'
        with (root / 'inputs' / f'Sky.{first:04}.png').open('rb') as stream:
            w, h = struct.unpack('>II', stream.read(24)[-8:])
    sheet = dict(version=1, width=w, height=h, fps=30, frames=len(numbers),
                 paper=[19, 20, 46, 255], columns={key: numbers for key in levels})
    if sound:
        (root / 'inputs').mkdir(exist_ok=True)
        audio(sound, root / 'inputs' / 'Zephyr.wav', first, last)
        sheet['sound'] = 'Zephyr'
    path = root / 'scenes' / (title + '.tnz')
    if virtual:
        for name in ('scenes','extras','outputs','drawings','palettes','scripts'):
            (root / name).mkdir(exist_ok=True)
        text = acting.scene_text(sheet)
        acting.audit(ET.fromstring(text), sheet)
        new(root / (root.name + '_otprj.xml'), acting.project_file(sheet))
        new(root / 'scenes' / 'scenes.xml',
            '<parentProject type="projectFolder">\n  ".."\n</parentProject>\n')
        new(path, text)
    else:
        acting.create(sheet, path)
    verification = acting.audit(ET.parse(path).getroot(), sheet)
    summary = dict(first=first, last=last, layers=levels, camera=camera, localRowOne=first,
                   scene=str(path.relative_to(folder)), sha256=sha256(path.read_bytes()).hexdigest(),
                   width=w, height=h, audio=sheet.get('sound'), audit=verification)
    new(root / 'extras' / 'Xsheet.json', json.dumps(sheet, separators=(',', ':'))+'\n')
    new(root / 'extras' / 'Timeline.json', json.dumps(summary, indent=2)+'\n')
    return summary


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('folder', type=Path)
    parser.add_argument('--agent', type=Path, required=True)
    parser.add_argument('--camera', choices=['main','lamp','signal','shadow','glass','river','tower','close'], default='main')
    parser.add_argument('--first', type=int, default=1)
    parser.add_argument('--last', type=int, required=True)
    parser.add_argument('--sound', type=Path)
    parser.add_argument('--virtual', action='store_true')
    args = parser.parse_args()
    print(json.dumps(assemble(args.folder.resolve(), args.agent.resolve(), args.camera,
                              args.first, args.last, args.sound, args.virtual)))
