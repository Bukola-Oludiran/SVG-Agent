"""Synthetic protocol tests. No generated rating counts as an artistic judgment."""

import copy
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from . import motion as m
from .motion_adapter import MotionAdapter


def corpus():
    result = {}
    for i, split in enumerate(m.SPLITS):
        result[split] = [
            dict(
                id=f"{role}-{i}",
                family=f"{role}-{i}",
                source=f"asset-{role}-{i}",
                brief="Practice",
                role=role,
                scene={role: i, "contact": [0, 32]},
            )
            for role in m.ROLES
        ]
    return result


def answer(folder):
    req = m.read(folder / "request.json")
    m.write(
        folder / "response.json",
        dict(
            ticket=req["ticket"],
            author="test",
            session=req["ticket"],
            decisions=["Change"],
            corrections=[],
            edit=req["ticket"],
        ),
    )


def fake_render(run, hard=True):
    for key in m.verify(run)["requests"]:
        folder = run / key
        if not (folder / "response.json").exists():
            answer(folder)
        raw = (folder / "response.json").read_bytes()
        (folder / "film.json").write_bytes(raw)
        frames = []
        for f in range(32):
            (folder / f"{f}.png").write_bytes(raw)
            frames.append(
                dict(
                    frame=f,
                    measurements=[
                        dict(
                            subject=dict(visibility="visible"),
                            support=dict(visibility="overlap"),
                        )
                    ],
                )
            )
        m.write(
            folder / "trace.json",
            dict(
                take=dict(sourceHash=m.digest(raw), frames=frames),
                metrics=dict(ok=hard, checked=32, peak=0, runs=[], samples=[0] * 32),
                hashes=[m.digest(raw)] * 32,
                mismatch=[],
                chromium="A",
                node="B",
            ),
        )
        m.write(
            folder / "receipt.json",
            dict(evidence=m.evidence(folder), elapsed=1, render=1),
        )


def ballot(out, candidate=None, value=4, reviewer="judge"):
    data = m.read(out / "private.json")
    votes = {}
    for k, (name, *_) in data["mapping"].items():
        votes[k] = dict(
            reading="Synthetic",
            uncertain=False,
            scores=dict.fromkeys(m.WEIGHTS, value if name == candidate else 3),
        )
    m.write(
        out / "ballot.json",
        dict(token=data["token"], independent=True, reviewer=reviewer, answers=votes),
    )


class Protocol(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name) / "private"
        self.out = self.root / "review"
        stub = patch.object(m, "fingerprint", return_value="build")
        stub.start()
        self.addCleanup(stub.stop)
        guard = patch.object(
            m, "preflight"
        )  # Synthetic protocol records have no artwork.
        guard.start()
        self.addCleanup(guard.stop)
        self.policy = m.freeze(self.root, corpus(), "author", 60)

    def pair(self, mode="independent", hard=True):
        a, b = [
            m.request(self.root, "validation", "draw", s, mode)
            for s in (None, b"changed")
        ]
        fake_render(a)
        fake_render(b, hard)
        m.blind(self.out, [a, b])
        return a, b

    def test_leakage(self):
        for k in ["family", "source", "scene", "id"]:
            data = corpus()
            data["validation"][0][k] = data["train"][0][k]
            with self.assertRaises(ValueError):
                m.partitions(data)

    def test_frozen_inputs(self):
        (self.root / "train.json").write_text("[]")
        with self.assertRaisesRegex(ValueError, "Split drift"):
            m.request(self.root, "train", "animate")

    def test_sealed_one_shot(self):
        with self.assertRaises(FileNotFoundError):
            m.request(self.root, "sealed", "draw")
        m.write(
            self.root / "lock.json",
            dict(policy=m.digest(self.policy), skills=self.policy["skills"]),
        )
        with self.assertRaises(ValueError):
            m.request(self.root, "sealed", "draw", b"unapproved", "independent")
        m.request(self.root, "sealed", "draw", mode="independent")
        with self.assertRaises(FileExistsError):
            m.request(self.root, "sealed", "draw", mode="independent")

    def test_stale_ticket(self):
        a, b = self.pair()
        with self.assertRaisesRegex(ValueError, "Stale"):
            m.validate(
                m.read(a / "draw-1/request.json"), m.read(b / "draw-1/response.json")
            )

    def test_no_self_judgment(self):
        a, b = self.pair()
        ballot(self.out, b.name, reviewer="Test")
        with self.assertRaisesRegex(ValueError, "Self review"):
            m.decide(self.out, a, b)

    def test_blind_missing_then_changed_evidence(self):
        a, b = self.pair()
        text = (self.out / "review.html").read_text()
        for secret in (
            a.name,
            b.name,
            "draw-1",
            "SKILL.md",
            self.policy["skills"]["draw"],
        ):
            self.assertNotIn(secret, text)
        with self.assertRaises(FileNotFoundError):
            m.decide(self.out, a, b)
        ballot(self.out, b.name)
        (b / "draw-1/2.png").write_bytes(b"x")
        with self.assertRaisesRegex(ValueError, "frames"):
            m.decide(self.out, a, b)

    def test_lower_candidate_rolls_back(self):
        a, b = self.pair()
        ballot(self.out, b.name, value=2)
        result = m.decide(self.out, a, b)
        self.assertEqual(result["reason"], "Regression")
        self.assertEqual(
            (self.out / "selection.md").read_bytes(),
            (self.root / "draw.md").read_bytes(),
        )

    def test_hard_failure_rejects_without_ballot(self):
        a, b = self.pair(hard=False)
        self.assertEqual(m.decide(self.out, a, b)["reason"], "Technical failure")

    def test_missing_support_overrides_a_perfect_gap(self):
        a, _ = self.pair()
        folder = a / "draw-1"
        trace = m.read(folder / "trace.json")
        trace["take"]["frames"][17]["measurements"][0]["support"]["visibility"] = (
            "unknown"
        )
        (folder / "trace.json").write_bytes(m.encode(trace))
        result = m.evidence(folder)
        self.assertFalse(result["hard"])
        self.assertEqual(result["supportLost"], [17])
        self.assertEqual(result["lost"], [])
        self.assertEqual(result["peak"], 0)

    def test_sandbox_only(self):
        a, b = self.pair()
        ballot(self.out, b.name)
        result = m.decide(self.out, a, b)
        self.assertTrue(result["acceptedForRehearsal"])
        self.assertEqual(result["selected"], m.digest(b"changed"))
        self.assertEqual(
            m.digest((self.root / "draw.md").read_bytes()),
            self.policy["skills"]["draw"],
        )

    def test_assisted_never_promotes(self):
        a, b = self.pair("assisted")
        ballot(self.out, b.name)
        self.assertFalse(m.decide(self.out, a, b)["acceptedForRehearsal"])

    def test_regression_outweighs_total(self):
        a, b = self.pair()
        old = dict(
            renderer="same",
            hard=True,
            film="a",
            pixels="A",
            session="a",
            scores=dict.fromkeys(m.WEIGHTS, 2),
        )
        new = copy.deepcopy(old)
        new.update(film="b", pixels="B", session="b")
        self.assertEqual(m.gate(m.verify(a), m.verify(b), [(old, new)]), "No gain")
        new["scores"].update(acting=5, drawing=1)
        self.assertGreater(m.score(new), m.score(old))
        self.assertEqual(m.gate(m.verify(a), m.verify(b), [(old, new)]), "Regression")

    def test_adapter(self):
        adapter = MotionAdapter(self.root, "animate", timeout=0)

        def respond(path):
            if path.name == "response.json":
                answer(path.parent)
            else:
                ballot(path.parent)

        with self.assertRaises(ValueError):
            adapter.build_eval_env(1, "valid_unseen", 42)
        with (
            patch.object(adapter, "wait", side_effect=respond),
            patch.object(m, "capture", side_effect=fake_render),
        ):
            rows = adapter.rollout(
                adapter.build_eval_env(1, "valid_seen", 42), "candidate", self.out
            )
            self.assertEqual(
                rows,
                [
                    dict(
                        id="aggregate",
                        hard=1,
                        soft=0.6,
                        task_type="animate",
                        task_description="Private validation",
                    )
                ],
            )
            self.assertFalse(self.out.exists())
            rows = adapter.rollout(
                adapter.build_train_env(1, 42), "candidate", self.out
            )
            self.assertEqual(rows[0]["id"], "animate-0")
            transcript = m.read(self.out / "predictions/animate-0/conversation.json")
            self.assertEqual(transcript[0]["content"], "candidate")
