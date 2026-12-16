# M94.1 · Skill reliability and benchmark corrections

The [M94 result](M94-REHEARSAL.md) stands. Keep the existing four skills.
The new studies test the benchmark itself. They are now public regression
cases. Exclude both families from future selection, training and sealed tests.

## What changed

The [version 2 contract](../skillopt_bench/motion-contract.json) supplies the
numeric limits for single-role and ensemble instructions and for the capture
schema. Each request includes `limits`. A camera may use zoom from 1 through
3 in these studies. Film v1 retains its own camera rules. The benchmark
fingerprint now covers the contract, checker, scene builder and ensemble code.
Freeze new runs after this change.

1. The custodian checks the fixed artwork before issuing a request. An invalid
   fixture leaves no run directory, active timer or sealed opening marker.
2. The checker renders the support alone around its mark. It checks the
   subject tip in the same way, after replacement if the author owns the
   drawing. Each sample in a square extending one drawing unit from the
   point must be opaque at four samples per unit along each axis. This
   catches holes, exposed contours and paint from the wrong layer. Place
   a tracking point inside the shape. Inspect the actual contour separately.
3. A fixed camera must keep the support mark in frame during contact. The
   checker also rejects duplicate IDs, an empty contact interval, invalid
   zoom and unordered keys. The static check cannot prove visibility in motion.
4. Capture checks the tip on all 32 frames and the support during the
   specified contact interval. Overlap by the paired drawing is permitted.
   The 0.5 screen pixel tolerance still applies. Both the PNG and trace must
   match on reverse seek. A missing support fails even at zero gap.
5. The first submitted sealed response is bound by its byte digest before
   parsing. Changing a failed answer cannot produce another evaluation.
   A draft check does not submit an answer or reset the timer.
6. A comparison rejects identical PNG sequences even if the Film JSON differs.
   A speed advantage alone cannot select a candidate. The existing regression
   veto still includes efficiency. Dispatch delay remains a source of timing
   noise. M94 replay uses the archived decision rules.

## Check a draft

Run from the checkout with the project dependencies installed. Use copies of
the issued request and a draft response. Supply the full response, including
its ticket. Omit the second path to check the request alone.

```sh
python3 -m skillopt_bench.motion check request.json
python3 -m skillopt_bench.motion check request.json draft.json
```

The checker reads the files and reports the failing field. For example,
`direct.0.3` identifies the first zoom value. Only the custodian submits
the final `response.json` for capture. Follow the [store procedure](M85-1-SKILLOPT.md)
for independent evaluations.

## Two fresh development studies

Two separate Codex author sessions received their own request and skill text.
The ensemble author received all four skills. Each had 480 seconds. The
unused store slots contained synthetic protocol records. No optimizer,
candidate comparison, new sealed evaluation or pilot material was involved.
A third session viewed anonymous sheets of every frame in order. A sheet
supports a frame reading but gives limited evidence about real-time rhythm.

| Study | Author time including dispatch | Required contacts | Peak gap in screen pixels | Blind reading |
| --- | ---: | ---: | ---: | --- |
| [Skywatch](../examples/performance/phase-7/reliability/direct.json) | 59.43 s | 32/32 | 0.0000461 | The scope tilts first. The whale reads by frame 18. The dark tail blends into the sky. |
| [Lantern visitor](../examples/performance/phase-7/reliability/ensemble.json) | 171.28 s | 8/8 | 0.0000531 | The moth approaches, backs away and lands. The pale toe appears to slide before the hold. |

The [record](../examples/performance/phase-7/reliability/record.json) preserves
the original edits, authoring build, skill digests and render evidence.
The checkout replay reproduced both sequences byte for byte. All 64 forward
frames matched the reverse checks. The historical M94 ensemble fixture now
fails the support check before issue. Its recorded trial remains unchanged.

## Why inspect the lead-in

The toe meets the lid visually at frame 22. The scheduled hold covers
frames 24–31. At frames 22 and 23 the tip was still 8.50 and 2.18 drawing
units left of its landing mark. The camera also moves. Comparing document
coordinates isolates the relative movement.

The [replay](../skillopt_bench/reliability.py) makes a separate unscored
retake. It moves only the horizontal arrival key from 24 to 21. The
maximum horizontal error over frames 22–24 falls below 0.001 drawing
units. Frames 0–14 and 24–31 stay byte-identical. The same reviewer
could no longer see the clear slide. The rear feet still blend into the
rim. Their exact contact remains uncertain. Review the frames before and
after contact even when every scheduled sample passes.

## Reproduce

Use Python 3, Node with project dependencies and Playwright Chromium.
Choose new output directories. The replay writes Film v1 sources, frames,
traces and evidence under `direct`, `ensemble` and `retake`. A different
renderer requires visual comparison before claiming pixel equivalence.

```sh
python3 -m unittest skillopt_bench.test_motion skillopt_bench.test_motion_pairs skillopt_bench.test_skill_release skillopt_bench.test_reliability
python3 -m skillopt_bench.skill_release replay
python3 -m skillopt_bench.reliability out/m941
python3 -m skillopt_bench.motion_smoke out/m941-controls
```

The archived replay should report `selection` as `incumbent` and `passed`
as `False`. The six scripted motion controls include two intentional failures.
Neither the scripted controls nor the public replays can promote a skill.
