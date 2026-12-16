"""M94.1 contract tests use the real renderer schema without opening Chromium."""

from pathlib import Path
from tempfile import TemporaryDirectory
from unittest import TestCase

from . import motion as m
from .test_motion import corpus

CASES = m.ROOT / "examples/performance/phase-7/reliability"


class Reliability(TestCase):
    def setUp(self):
        self.direct = m.read(CASES / "direct.json")
        self.group = m.read(CASES / "ensemble.json")
        tmp = TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.store = Path(tmp.name) / "private"

    def sealed(self):
        packs = corpus()
        packs["sealed"][-1] = self.direct
        policy = m.freeze(self.store, packs, "test", 480)
        m.write(
            self.store / "lock.json",
            dict(policy=m.digest(policy), skills=policy["skills"]),
        )
        return m.request(self.store, "sealed", "direct", mode="independent")

    def test_bad_art_does_not_open_sealed_case(self):
        # The subject covers the point. Background and foreground cannot rescue support.
        self.direct["scene"]["support"] = [["tile", "#123456", "M0 0H100V100H0Z"]]
        with self.assertRaisesRegex(ValueError, "Invalid fixture.*support.mark"):
            self.sealed()
        self.assertFalse((self.store / "direct.opened").exists())
        self.assertFalse(list(self.store.glob("*/request.json")))
        self.assertFalse(any(p.is_dir() for p in self.store.iterdir()))

    def test_published_limits_and_dry_run(self):
        run = self.sealed()
        folder = run / self.direct["id"]
        req = m.read(folder / "request.json")
        self.assertEqual(req["limits"], m.LIMITS)
        self.assertIn("Zoom range 1 to 3 inclusive", req["instructions"])
        row = dict(
            ticket=req["ticket"],
            author="test",
            session="one",
            decisions=["hold"],
            corrections=[],
            edit=[[0, 130, 160, 3], [31, 130, 160, 1]],
        )
        m.check_draft(req, row)
        row["edit"][0][-1] = 3.01
        with self.assertRaisesRegex(ValueError, r"Invalid edit.*direct\.0\.3"):
            m.check_draft(req, row)
        self.assertEqual([p.name for p in folder.iterdir()], ["request.json"])
        m.write(folder / "response.json", row)
        with self.assertRaisesRegex(ValueError, "Invalid edit"):
            m.capture(run)
        self.assertFalse((folder / "film.json").exists())
        row["edit"][0][-1] = 3
        (folder / "response.json").write_bytes(m.encode(row))
        with self.assertRaisesRegex(ValueError, "Sealed submission changed"):
            m.capture(run)

    def test_layer_holes_edges_and_placeholder(self):
        scene = self.group["scene"]
        for d in [
            "M312 160H350V190H312Z",
            "M300 160H330V190H300ZM310 170V174H314V170Z",
        ]:
            scene["draw"] = [["foot", "#112233", d]]
            m.preflight([self.group], ensemble=True)
            with self.assertRaisesRegex(ValueError, "draw.tip"):
                m.preflight([{**self.group, "role": "rig"}])
            with self.assertRaisesRegex(ValueError, "draw.tip"):
                m.preflight(
                    [self.group],
                    ensemble=True,
                    response=dict(edit={r: scene[r] for r in m.ROLES}),
                )
        scene["draw"] = [["foot", "#112233", "M311 171H313V173H311Z"]]
        m.preflight([{**self.group, "role": "animate"}])

    def test_contact_and_channels(self):
        for camera, reason in [
            ([[0, 240, 135, 1], [0, 160, 145, 1]], "strictly"),
            ([[0, 240, 135, 1], [32, 160, 145, 1]], "direct.1.0"),
            ([[0, 240, 135, 0.98]], "direct.0.3"),
            ([[0, 450, 200, 3]], "outside camera"),
        ]:
            with (
                self.subTest(camera=camera),
                self.assertRaisesRegex(ValueError, reason),
            ):
                m.preflight([self.direct], response=dict(edit=camera))
        self.direct["scene"]["contact"] = [20, 20]
        with self.assertRaisesRegex(ValueError, "Contact"):
            m.preflight([self.direct])

    def test_ensemble_is_strict(self):
        self.assertIn("Zoom range 1 to 3 inclusive", m.instructions(ensemble=True))
        edit = {k: self.group["scene"][k] for k in m.ROLES}
        with self.assertRaisesRegex(ValueError, "Invalid edit"):
            m.preflight(
                [self.group],
                ensemble=True,
                response=dict(edit={**edit, "mark": [111, 111]}),
            )
        edit["draw"][0][0] = "lid"
        with self.assertRaisesRegex(ValueError, "duplicate"):
            m.preflight([self.group], ensemble=True, response=dict(edit=edit))

    def test_efficiency_cannot_select_a_visually_tied_take(self):
        a = dict(
            id="a",
            policy="test",
            mode="independent",
            split="validation",
            role="direct",
            requests=["one"],
            skill="old",
        )
        b = dict(a, id="b", skill="new")
        old = dict(
            renderer="same",
            hard=True,
            session="first",
            film="a",
            pixels="p",
            scores=dict.fromkeys(m.WEIGHTS, 3),
        )
        new = dict(
            old, session="second", film="b", scores=dict(old["scores"], efficiency=5)
        )
        self.assertEqual(m.gate(a, b, [(old, new)]), "Unchanged pixels")
        new["pixels"] = "q"
        self.assertEqual(m.gate(a, b, [(old, new)]), "No gain")
        new["scores"]["acting"] = 4
        self.assertIsNone(m.gate(a, b, [(old, new)]))
