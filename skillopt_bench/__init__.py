"""Quarantined SkillOpt adapters. Local capture does not require the trainer."""

__all__ = ["BenchCompositionReplayAdapter", "MotionAdapter"]


def __getattr__(name):
    if name == "BenchCompositionReplayAdapter":
        from .adapter import BenchCompositionReplayAdapter

        return BenchCompositionReplayAdapter
    if name == "MotionAdapter":
        from .motion_adapter import MotionAdapter

        return MotionAdapter
    raise AttributeError(name)
