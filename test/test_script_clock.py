"""Run with python3 -B -m unittest discover -s test -p test_script_clock.py."""
import importlib.util
import json
import tempfile
import unittest
import wave
from pathlib import Path

script = Path(__file__).resolve().parents[1] / "skills/svg-agent-script/scripts/clock_script.py"
spec = importlib.util.spec_from_file_location("clock_script", script)
clock = importlib.util.module_from_spec(spec)
spec.loader.exec_module(clock)


class CaptionTest(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.base = Path(temp.name)
        with wave.open(str(self.base / "take.wav"), "wb") as f:
            f.setparams((1, 2, 24000, 0, "NONE", ""))
            f.writeframes(bytes(48000))
        self.line = dict(at=24, text="The fare. Each way.", who="Clerk", file="take.wav")
        self.plan = dict(title="Fare", fps=24, frames=84,
                         shots=[dict(id="desk", at=0, action="Offer."),
                                dict(id="eyes", at=33, action="Look.")],
                         lines=[self.line, dict(self.line, at=52, text="Fine.")])

    def test_split_preserves_performance(self):
        normal = clock.build(self.plan, self.base)
        self.assertNotIn("cues.json", normal)
        self.line["captionParts"] = [dict(offset=0, text="The fare."), dict(offset=12, text="Each way.")]
        split = clock.build(self.plan, self.base)
        self.assertEqual(json.loads(split["cues.json"]),
                         [[24, 36, "The fare."], [36, 48, "Each way."], [52, 76, "Fine."]])
        self.assertIn("2\n00:00:01,500 --> 00:00:02,000\nEach way.", split["dialogue.srt"])
        self.assertEqual(split["screenplay.md"], normal["screenplay.md"])
        data = json.loads(split["timeline.json"])
        del data["lines"][0]["captionParts"]
        self.assertEqual(data, json.loads(normal["timeline.json"]))
        self.line["at"] = 26
        moved = clock.build(self.plan, self.base)
        self.assertEqual(json.loads(moved["cues.json"])[1], [38, 50, "Each way."])

    def test_invalid_parts(self):
        for parts in ([], [None], [dict(offset=0, text="Wrong.")],
                      [dict(offset=False, text="The fare. Each way.")],
                      [dict(offset=1, text="The fare. Each way.")],
                      *([dict(offset=0, text="The fare."), dict(offset=n, text="Each way.")]
                        for n in (0, -1, 24, 25, 2.5, "12")),
                      [dict(offset=0, text="The fare."), dict(offset=12, text=" ")]):
            with self.subTest(parts=parts), self.assertRaisesRegex(ValueError, "captionParts"):
                clock.caption_spans(dict(self.line, captionParts=parts), 48, 1)

    def test_silent(self):
        out = clock.build(dict(self.plan, lines=[]), self.base)
        self.assertEqual(out["dialogue.srt"], "")
        self.assertEqual(json.loads(out["timeline.json"])["dialogueGaps"], [[0, 84]])

    def test_split_does_not_shorten_a_take(self):
        self.line["captionParts"] = [dict(offset=0, text="The fare."), dict(offset=5, text="Each way.")]
        self.plan["lines"][1]["at"] = 47
        with self.assertRaisesRegex(ValueError, "overlaps"):
            clock.build(self.plan, self.base)
