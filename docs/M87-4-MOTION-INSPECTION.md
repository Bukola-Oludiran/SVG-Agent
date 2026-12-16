# M87.4 · Combined motion inspection

Use the same project frame to compare the face, neck, arm and grip. A geometric pass does not establish whether the sleeve suggests a second elbow. A separate viewer judges the drawings and the performance without seeing the repair labels.

## Run Night Post

Use the project dependencies and Playwright Chromium. Choose fresh output paths.

```sh
npm run film -- motion-demo night
npm run film -- motion-reopen night replay
npm run film -- motion-undo night/revised.json night/undo.json restored.json
cmp night/source.json restored.json
```

The [artwork](../examples/performance/phase-7/dispatch/night.svg), [inspection recipe](../examples/performance/phase-7/dispatch/inspection.json) and [motion chart](../scripts/review/dispatch.mts) are editable. The 84-frame silent shot runs at 24 fps. It requires no external archive.

1. Give the reviewer only `night/blind.html`. Keep the randomly assigned take order in `key.json` separate.
2. Ask the reviewer to score connection, drawing quality and acting for both takes. The viewer can play the pair in sync, slow down and save a ballot. It sends nothing over the network.
3. Run `npm run film -- motion-verdict night ballot.json decision.json`. Check the recorded scores and notes. A ballot from a different session fails.
4. Open `night/index.html` to inspect the evidence. Select the original, corrected or paired drawing. Select a joint, a face or the handoff to zoom. Enable **Show samples** to see the overlap, protected skin and grip positions.
5. Select **Blink**, **Catch** or **Release**. Use the arrow buttons to check adjacent frames. **Save view** stores the study digest, image hashes, shot, frame, zoom, overlay, speed and drawing choice. **Undo view** reverses view changes. **Reopen** verifies the saved references against the current study. The CLI separately reverses both film edits and can rerender the entire study.

Keep both takes and any rejected results. The reviewer decides independently. A positive decision requires a passing corrected film, agreement with the original joint result and acceptance of the revised take on all three axes. An uncertain or missing score cannot approve a take. The ballot identifies the review session. It cannot authenticate the reviewer. Do not use a test ballot to approve artwork.

## Inspect another shot

```sh
npm run film -- motion-inspect film.json new-study inspection.json
```

Use a version 1 object with `joints` from [M87.3](M87-3-JOINT-COVERAGE.md), `faces` from [M87.2](M87-2-FACE-COVERAGE.md) and an optional `handoff`. Each face shot needs a matching joint job. Up to 360 project frames can be reviewed. Keep shots continuous. The combined workflow supports rigid SVG drawings.

The renderer checks joint overlap on the source and final film. The face check compares the joint edit with the final film, so intentional sleeve changes do not count as stray face pixels. It renders a third pass with the eye hidden. Inspect `report.json` for frame hashes, protected areas, uncovered skin, pose differences and measurements. The CLI compares replay hashes and measurements on the same renderer. A different renderer may produce raster differences. Investigate `drift.json` before accepting a new baseline.

For a handoff, supply the shot and prop IDs. Each grip has a target, a local point on that target and `onProp` in the prop's coordinates. Use zero-based shot frames. The receiver must make contact at `catch`. The sender must hold through the frame before `release`. Use different targets and include at least one shared frame. The first and last poses must show separation from the inactive grip. The verifier checks the actual SVG layers, the document gap and both hold intervals. It samples the boundary frames again in reverse order. One recipe supports one handoff. These checks do not infer the anatomical correctness of a pose.

On a measurement failure the CLI exits with an error, writes `rejected.json` in place of `revised.json` and retains both drawings and the report. Invalid input can fail before a film exists. Original films and previous directories remain untouched.

## Evidence

Night Post uses a nod, two blinks, an arm solved at each frame and an envelope that moves to a robot clamp. The two grips share frames 42–47. The courier releases on 48. The tracked gap measured zero during required contact. All 84 frames passed. The smallest revised overlap was 15/15 at the jaw and collar, 3/3 at the shoulder, 9/9 at the elbow and 17/17 at the wrist. Closed eye drawings were visible on frames 15, 16 and 57. The saved study replayed with identical frame hashes and measurements. Undo restored the normalized source byte for byte.

[Continuous integration](../.github/workflows/motion-inspection.yml) runs the face, joint and combined tests. The new tests use independent shapes in a six-frame fixture. Deliberate defects include an exposed jaw, an undersized nose backing, a sliding grip, stale state and mismatched ballots. No production frames or recordings are required.

A second run combined the original Reason and Paywall face and neck cases. It passed 97 frames with 141 face observations across Vee and Oz. Those archive-based studies remain outside CI. The automated results do not supply the independent verdict for Night Post.

## Night Post decision

The independent ballot matched the recorded take order. The reviewer did not give a specific reason for the drawing score.

| Take | Connection | Drawing quality | Acting |
| --- | --- | --- | --- |
| 1 · Original | Rework | Rework | Rework |
| 2 · Revised | Accept | Rework | Accept |

The automated checks passed and the connection verdict agreed. The release result remains `ready: false`. Retain both takes. Continue development on M88 separately and carry drawing quality forward.
