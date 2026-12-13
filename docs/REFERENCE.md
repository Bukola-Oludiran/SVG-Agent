# Import a 2D arm performance

This optional prototype accepts landmarks you marked by hand or extracted from a reference you can use. It processes JSON locally. It has no video decoder, pose detector or model dependency. It solves one two-bone arm and up to one continuous grip. The destination profile supplies the bend direction, joint limits and named artwork. Use a fixed shoulder in the drawing for this first test.

## Try the pickup in Motion Studio

1. Run `npm run demo:reference -- reference-demo` in a checkout with dependencies installed. Choose a new output directory.
2. Run `npm run studio`.
3. Open `reference-demo/fox.rest.project.json`.
4. Expand **Two-bone reach** and **Reuse a performance**.
5. Use **Load character** to open `fox.character.json`.
6. Use **Load landmarks** to open `reference.json`. Studio lists uncertain intervals and leaves the grip off.
7. Select the proposed grip at frames 44–123. For this example, set the first frame to 48 and the last frame to 119. The hand is close to the handle before and after it holds the cup.
8. Save any current edits before you select **Replace action from landmarks**. This replaces the editable action and its target history.
9. Check frames 27–30. Use **Next gap** to revisit the first uncertain frame. Drag the gold target or edit X and Y. Check the pickup, release and intermediate poses.
10. Select **Save action** for exact rig settings. Select **Save recipe** for reusable timing and targets. Recipes use the destination profile's bend and limits. Save before baking.
11. Bake the tracks after the reach checks pass. Open the robot rest project and load its profile to try the saved recipe on another arm.

For a small hand-marked example without a prop, load [wave.json](../examples/reference/wave.json). To change the grip or smoothing after import, reload the landmarks and apply them again. Reapply any local target corrections.

## Reference format

- Use version 1, an `id`, `source.label` and a `source.method` of `manual`, `extracted` or `synthetic`. Keep permission records with the source. The label records provenance and does not verify rights.
- Set `limb`, `hand` and optional `prop` to roles from the [character profile](REPERTOIRE.md). Set `facing` to `right` or `left`.
- Use 1–120 output frames per second (`fps`). Set `armSpan` to the length of the upper arm plus the forearm in source units. Override it per sample for changing scale. Do not use the foreshortened shoulder-to-wrist distance.
- Supply 2–20,000 samples. Each `time` is in seconds, nonnegative and strictly increasing. The first timestamp maps to frame zero. The last maps to the nearest frame. The output must have 2–2,048 frames, including both endpoints.
- Each `shoulder`, `wrist` and optional `handle` is a mark such as `{"point":[120,85],"confidence":0.96}`. Use x right, y down and the same units for all marks. Place the wrist mark at the drawing's grip point. Omit a hidden mark or use `null`. Confidence ranges from 0 to 1.
- The importer subtracts the shoulder position, normalizes by arm length, adjusts facing and resamples on the output clock. It cannot recover depth, camera rotation or a hidden hand's true path.

## Review settings

| JSON field | Default | Effect |
|---|---|---|
| `minConfidence` | 0.6 | Ignore lower confidence and all zero-confidence marks. |
| `maxGapSeconds` | 0.2 | Interpolate short spans between adjacent reliable samples. Flag longer spans or missing marks for review. |
| `smoothing` | 2 | Confidence-weighted triangular filter radius in frames, 0–12. Zero disables filtering. |
| `contactRadius` | 0.02 | Maximum wrist-to-handle distance in units of arm length. |
| `minContactFrames` | 3 | Minimum consecutive reliable output frames close to the handle. |
| `grip` | absent | Explicit `{"start":48,"end":120}` attaches the prop through frame 119. |

All JSON intervals exclude the end frame. Studio shows both endpoints inclusively. Missing wrist samples receive provisional linear targets or held endpoints. Inspect `review.occlusions` and `review.missingHandle` even when `report.canBake` is true. A solvable pose can still be the wrong pose. Smoothing stops at gaps. Suggestions use the unfiltered resampled positions. No suggestion attaches a prop. An explicit grip can cross a gap when an animator has verified the timing.

The importer eases the pickup offset in and out over a quarter second. Recipes learned from per-frame actions store `grip.blendFrames` so a different handle position does not create a one-frame jump. Older recipes without this field retain their original behavior.

## CLI and MCP

Start with unused paths. Review the first command's import report before applying the grip in the settings file.

```sh
node --import tsx cli.ts project init fox-rest reference-demo/fox.rest.project.json
node --import tsx cli.ts project reference fox-rest reference-demo/reference.json --character reference-demo/fox.character.json --out free.action.json
node --import tsx cli.ts project reference fox-rest reference-demo/reference.json --character reference-demo/fox.character.json --settings reference-demo/settings.json --out fox.action.json
node --import tsx cli.ts project solve fox-rest fox.action.json
node --import tsx cli.ts project learn fox-rest fox.action.json --character reference-demo/fox.character.json --limb arm.right --hand grasp --prop drink --out fox.recipe.json
node --import tsx cli.ts project bake fox-rest fox.action.json --out fox.project.json
```

The [project MCP server](VECTORCRAFT.md) exposes `motion.reference`. Supply `character`, `reference` and optional `settings`, `revision` and `asset`. The read-only result contains `action`, `recipe`, `review` and `report`. Check failures before use. After corrections, regenerate the recipe with `motion.learn`. TypeScript clients can use `analyzeReference` and `importReference` from `svg-agent/characters/reference`.

## What the demo measures

The demo adds deterministic jitter, scale changes, translation and four unreliable frames to the hand-keyed robot pickup. It uses the known grip interval. The fox baseline uses the original hand-keyed recipe on the fox profile. The comparison measures wrist position after solving, across all 144 frames in each drawing. Both runs fill gaps and align pickup. Only the smoothing radius changes.

| Drawing | Wrist RMSE without smoothing | Wrist RMSE with radius 2 | Failed solve frames |
|---|---:|---:|---:|
| Robot | 2.888 px | 1.416 px | 0 |
| Fox | 4.094 px | 3.093 px | 0 |

Read `comparison.json` and `review.json`. Compare the paired `*-keyed.film.json` and `*-tracked.film.json` files. The synthetic comparison checks reconstruction. It cannot establish cleanup time savings or independent visual quality.

Before expanding the feature, use authorized independent footage. Time marking, extraction, correction and review. Compare total time and failed contacts against hand-keying the same brief. Randomize the playback order and hide method labels for reviewers. Expand only if cleanup time falls without more contact failures or lower blind review scores.

Use the [paired motion trial](REFERENCE-TRIAL.md) to record work time, prepare randomized playback and combine the results. The demo writes a sample `study.json`.
