"""Check the generated OpenToonz sheet directly, without an editor session."""
import json
from pathlib import Path
import sys
import tempfile
from unittest import TestCase, main

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'examples/life/keeper'))
from check_exposures import LEVELS, assess, calls, verify, sha


def record(n, held=False):
    return dict(row=n, cut='spark', actors=[{'actor': 'ama'}],
                contact=dict(ok=True, exact=True, environment={'people': ['ama']},
                             crossings=[], problems=[]),
                pip=dict(target='jewel', goal=[20, 40], tip=[20 if held else 24, 40],
                         miss=0 if held else .1),
                made={k: k + str(n) for k in LEVELS})


def sheet():
    labels = ''.join(f'<level id="{i}">{name}<path>+inputs/{name}..png</path></level>'
                     for i, name in enumerate(LEVELS))
    cols = ''.join(f'<levelColumn><cells><cell>0 2<level id="{i}"/>1 1</cell></cells></levelColumn>'
                   for i in range(len(LEVELS)))
    return (f'<tnz framecount="2"><levelSet><levels>{labels}</levels></levelSet>'
            f'<xsheet><columns>{cols}</columns></xsheet></tnz>')


class Timing(TestCase):
    def setUp(self):
        self.cells = {k: 2 for k in LEVELS}
        self.records = {1: record(1), 2: record(2, True)}

    def test_complete_pose_can_hold(self):
        value = assess(5, self.cells, self.records)
        self.assertEqual(value['reference'], 2)
        self.assertEqual(value['faults'], [])
        self.assertTrue(value['contact'])

    def test_a_missed_beak_marks_the_actual_partner(self):
        self.cells['Pip'] = 1
        lost = next(k for k in assess(2, self.cells, self.records)['faults'] if k['kind'] == 'lost contact')
        self.assertEqual(lost['levels'], ['Pip', 'Ama'])
        self.assertEqual(lost['offsetAt1920'], 4)
        self.records[1]['pip']['tip'] = [20, 40]
        risks = [k['kind'] for k in assess(2, self.cells, self.records)['faults']]
        self.assertIn('unverified depth', risks)
        self.assertNotIn('lost contact', risks)

    def test_an_independent_actor_hold_requires_review(self):
        self.cells['Oru'] = 1
        risks = assess(2, self.cells, self.records)['faults']
        self.assertEqual([x['kind'] for x in risks], ['unverified pose'])
        self.records[1]['made']['Oru'] = self.records[2]['made']['Oru']
        self.assertEqual(assess(2, self.cells, self.records)['faults'], [])

    def test_unchecked_replacement_or_edited_pixels_stop_the_check(self):
        with tempfile.TemporaryDirectory() as d:
            root = Path(d) / 'OpenToonz'
            root.mkdir()
            (root.parent / 'Records').mkdir()
            for k in ('inputs', 'scenes'):
                (root / k).mkdir()
            scene = root / 'scenes' / 'Example.tnz'
            scene.write_text(sheet())
            self.assertEqual(calls(scene)['Ama'], [1, 2])
            for n, source in self.records.items():
                for part in LEVELS:
                    f = root / 'inputs' / f'{part}.{n:04}.png'
                    f.write_bytes((part + str(n)).encode())
                    source['made'][part] = sha(f)
                (root.parent / 'Records' / f'{n:04}.json').write_text(json.dumps(source))
            self.assertTrue(verify(scene)['ok'])
            self.assertTrue(verify(scene, root.parent / 'Records')['ok'])
            (root / 'inputs' / 'Oru.0002.png').write_bytes(b'changed')
            with self.assertRaisesRegex(ValueError, 'edited cel'):
                verify(scene)
            scene.write_text(sheet().replace('0 2<level id="1"', '0 2<level id="0"'))
            with self.assertRaisesRegex(ValueError, 'calls'):
                calls(scene)


if __name__ == '__main__':
    main()
