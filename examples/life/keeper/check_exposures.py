"""Check exposure timing against the solved and registered Keeper drawings.

This reads the actual TNZ cell calls, including holds. It checks a generated,
untransformed scene. It does not simulate an edited camera, FX or peg motion.
"""
import argparse
from collections import Counter
import hashlib
import json
import math
from pathlib import Path
from xml.etree import ElementTree as ET

from xsheet import LEVELS


def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def calls(scene):
    tree = ET.parse(scene).getroot()
    count = int(tree.get('framecount', '0'))
    if tree.tag != 'tnz' or count < 1:
        raise ValueError('Choose a Keeper TNZ scene')
    levels = tree.findall('levelSet/levels/level')
    columns = tree.findall('xsheet/columns/levelColumn')
    if len(columns) != len(LEVELS) or len(levels) != len(LEVELS):
        raise ValueError('Check the eleven registered levels')
    refs = {}
    for lv in levels:
        name = lv.text.strip()
        src = lv.findtext('path', '').strip('" ')
        if name not in LEVELS or src != '+inputs/' + name + '..png' or lv.get('id') in refs:
            raise ValueError('Check the source for ' + name)
        refs[lv.get('id')] = name
    result = {}
    for name, column in zip(LEVELS, columns, strict=True):
        rows = []
        for cell in column.findall('cells/cell'):
            start, length = map(int, cell.text.split())
            ref = cell.find('level')
            if ref is None or refs.get(ref.get('id')) != name or start != len(rows):
                raise ValueError(f'Check the calls on {name} after row {len(rows)}')
            index, step = map(int, ref.tail.split())
            if not (0 < length <= count - start and index > 0 and index + step * (length - 1) > 0):
                raise ValueError(f'Invalid exposure on {name}')
            rows.extend(index + step * j for j in range(length))
        if len(rows) != count:
            raise ValueError('Incomplete column ' + name)
        result[name] = rows
    return result


def assess(row, mapping, records):
    # A hold of a complete pose keeps its own frame of reference. A hold
    # of a single layer can break the relationship to its partner.
    source = Counter(mapping.values()).most_common(1)[0][0]
    main = records[source]
    changed = {k: n for k, n in mapping.items() if n != source}
    new_art = [k for k, n in changed.items() if records[n]['made'][k] != main['made'][k]]
    faults = []
    people = ('Oru', 'Ama', 'Shadows', 'Landing')
    if any(records[mapping[k]]['actors'] for k in people) or main['actors']:
        separate = [k for k in new_art if k in people or
                    (k == 'Pip' and main['cut'] in ('door', 'offer', 'spark'))]
        if separate:
            faults.append(dict(kind='unverified pose', levels=separate,
                               reason='Recheck these layers together with the bodies, support and set.'))
    design = main.get('pip') or {}
    expected = design.get('miss', math.inf) <= 1e-7
    if expected:
        label = design['target']
        owner = {'tooth': 'Whale', 'jewel': 'Ama'}[label]
        bird = records[mapping['Pip']].get('pip') or {}
        other = records[mapping[owner]].get('pip') or {}
        tip, target = bird.get('tip'), other.get('goal')
        compatible = bird.get('target') == other.get('target') == label
        gap = math.dist(tip, target) if tip and target and compatible else None
        if gap is None or not math.isfinite(gap) or gap > .001:
            faults.append(dict(kind='lost contact', levels=['Pip', owner], part=label,
                               offsetAt1920=gap if gap is not None and math.isfinite(gap) else None))
        elif 'Pip' in new_art or owner in new_art:
            faults.append(dict(kind='unverified depth', levels=['Pip', owner], part=label,
                               reason='The projections meet. Check the mixed pose in 3D.'))
    elif 'Pip' in new_art and (records[mapping['Pip']].get('pip') or {}).get('miss', math.inf) <= 1e-7:
        faults.append(dict(kind='retimed approach', levels=['Pip'],
                           reason='A contact drawing moved into a free part of the flight.'))
    return dict(row=row, reference=source, mixed=changed, changedArt=new_art, contact=expected, faults=faults)


def verify(scene, folder=None):
    project = scene.parent.parent
    if folder is None:
        folder = project.parent / 'Performance' / 'Records'
        if not folder.is_dir():
            folder = project.parent / 'Records'
    sheet = calls(scene)
    records = {}
    seen = set()
    faults, mixed = [], []
    checked = 0
    for i, numbers in enumerate(zip(*sheet.values(), strict=True), 1):
        mapping = dict(zip(LEVELS, numbers, strict=True))
        for number in set(numbers):
            if number in records:
                continue
            record = json.loads((folder / f'{number:04}.json').read_bytes())
            if record['row'] != number:
                raise ValueError(f'Check the source record for drawing {number}')
            if record['actors']:
                contact = record.get('contact', {})
                if not (contact.get('ok') and contact.get('exact') and contact.get('environment')
                        and not contact.get('crossings') and not contact.get('problems')):
                    raise ValueError(f'No current contact record for drawing {number}')
            records[number] = record
        for label, number in mapping.items():
            key = (label, number)
            if key in seen:
                continue
            path = project / 'inputs' / f'{label}.{number:04}.png'
            if sha(path) != records[number]['made'][label]:
                raise ValueError(f'Recheck edited cel {path.name} before relying on its contact record')
            seen.add(key)
        entry = assess(i, mapping, records)
        if entry['faults']:
            faults.append(entry)
        if entry['mixed']:
            mixed.append(entry)
        checked += int(entry['contact'])
    return dict(scene=scene.name, sceneSHA256=sha(scene), ok=not faults, rows=len(sheet['Oru']),
                distinctSourceDrawings=len(records), verifiedCels=len(seen),
                beakContactRows=checked, mixedRows=mixed, faults=faults,
                scope='Registered TNZ calls and verified PNG files. Recheck camera, FX, peg edits and motion between new exposures separately.')


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('scene', type=Path)
    cli.add_argument('--records', type=Path, help='Directory with the numbered construction JSON records')
    cli.add_argument('--report', type=Path, help='New report file')
    options = cli.parse_args()
    result = verify(options.scene.resolve(), options.records)
    text = json.dumps(result, ensure_ascii=False, allow_nan=False, indent=2)
    if options.report:
        with options.report.open('x', encoding='utf8') as output:
            output.write(text + '\n')
    print(text)
    return 0 if result['ok'] else 1


if __name__ == '__main__':
    raise SystemExit(main())
