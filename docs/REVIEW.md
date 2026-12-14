# Review and repair an SVG shot

Use a review plan to describe the motion that matters. The reviewer measures one SVG shot in Chromium. It needs target IDs, reference frames and tolerances from the author. It cannot judge the intent of a pose.

## Check a pickup

1. Install the project dependencies and Playwright Chromium.
2. Run `npm run demo:repertoire -- repertoire-demo` in the checkout.
3. Run `npm run film -- review repertoire-demo/fox.film.json grip examples/review/fox.json`.
4. Open `grip/review.html` offline. Check `grip/report.json` for the full measurements.

The fox should have no findings. The hand holds the cup for the first 66 frames of the toast shot. The cup can move freely after release. The elbow check covers the whole shot. Use the robot film and `examples/review/robot.json` for a second rig. Always choose a new output directory.

## Write a plan

Use version 1 and one shot ID. Give each check a unique ID, a target SVG ID and a nonnegative threshold. Frame numbers start at zero within the shot. The range includes its start and excludes its end. For example, `[0,66]` covers frames 0 through 65. Omit the range to check the entire shot. Add `firstFilmFrame` from the report to convert a shot frame to a film frame.

| Kind | Other fields | Measurement |
| --- | --- | --- |
| `separation`, `attachment` | `anchor`, `point`, `anchorPoint` | Distance between two landmarks in film pixels. Supply each pair of coordinates in its own SVG element's local space. The browser applies element and camera transforms. |
| `clipping` | Optional `margin` in pixels | Largest distance that the target rectangle extends past any safe edge. The rectangle cannot establish occlusion or filter coverage. |
| `timing` | `track`, `peak` (`min` or `max`), either `frame` or `cue` | Absolute difference in frames between the sampled peak and the requested event. A cue refers to a film audio cue ID. Limit the range to a single action. |

Use `protect` for SVG IDs. Use `regions` for rectangles in film pixels, each specified as `[x,y,width,height]` from the top left. Use `lockedFrames` for frames that must remain identical. Use `reviewFrames` to request images for human review. The shot limit is 7,200 frames and 250,000 frame-target pairs. A plan can contain up to 64 checks.

Use an exception only for an intentional departure. For example, add this field to the fox plan if the artist permits a gap during an occlusion.

```json
"exceptions": [
  {"check":"hold-cup","target":"teacup","range":[12,14],"reason":"The sleeve hides the handle."}
]
```

The report records matching violations under `acknowledged`. Other checks still apply. Each finding groups consecutive failures of one check. It includes the targets, range, worst frame, measurement, threshold, confidence, image and proposed edit or reason for manual review. Contact summaries cover every frame in each declared range. Travel and arc summaries can use fewer frames. Continuity across cuts is separate from these measurements.

## Try and undo a repair

These commands use the delayed bell example from the review package. Run them from the checkout with `late.json` available.

```sh
npm run film -- review late.json inspection examples/review/passage.json
npm run film -- review late.json repair examples/review/passage.json --repair finding-1-20
npm run film -- review-undo repair/repaired.film.json restored.json repair/undo.json
```

Review alone leaves the film unchanged. Select a finding ID from its report or use `--repair first` for the first editable finding. The reviewer tries one finding per run. It adjusts existing position keys or moves a timing key. The default limits per attempt are 32 pixels and 6 frames. Set `maxShiftPx` or `maxShiftFrames` to change them. Shared projects, holds, ambiguous peaks and unsupported time mappings need manual review.

The reviewer scans the complete candidate shot. It compares images of the affected frames, their neighbors and locked frames. It rejects edits that change protected poses or pixels, produce no visible change, create or worsen a violation, or fail the undo check. A second attempt is possible only if the first improves the measurement and the remaining issue is the original failure. The selected finding must pass its threshold.

Only accepted changes produce `repaired.film.json` and `undo.json`. The undo command verifies the revision and original hashes. It writes a separate film. Review the candidate again to check for other findings.

## Review the story separately

Give reviewers only the anonymous directories under `blind/`. Each contains a primary image, a thumbnail and a validated evidence record with image hashes. Keep the report and shot names separate. Ask what action the viewer saw and when they recognized the carrier. Use playback to assess timing and the reveal. The report leaves narrative review pending.

## Run the mechanical trial

Use fresh directories for each run. Keep `trial/private` separate from the detector. Run the scorer after all reports are complete.

```sh
node --import tsx scripts/review/fixtures.mts trial
node --import tsx scripts/review/batch.mts trial/inputs results
node --import tsx scripts/review/score.mts trial results
```

Open `results/review.html` to compare the 40 injected faults. Read `results/score.json` for all 80 cases. The scorer checks frozen hashes, fault locations, locked frames, protected pixels, undo and a fresh scan of each accepted repair. The trial requires at least 36 detections, at most 4 false alarms and at least one verified repair. Repair coverage counts accepted repairs divided by all injected faults.

Each category has 10 faults and 10 controls. The cases vary one articulated fish rig and include occlusion and foreshortening. These results apply to the declared checks on that rig. Test other designs before estimating performance on a new film.

For shot pairs, isolated layers, protected pixels and sequence repairs, see [Visual review](VISUAL-REVIEW.md).
