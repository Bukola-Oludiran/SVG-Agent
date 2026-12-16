# M87.3 · Joint continuity

This study keeps Vee's full head turn, independent wrist rotation and fingertip path. It changes the drawings under those controls. The source starts with the [M87.2 face patch](M87-2-FACE-COVERAGE.md) on both sides of the comparison.

## Run a study

Use a new output directory for each run. Install the project dependencies and Playwright Chromium first.

```sh
npm run film -- joint-demo study /path/to/archives
npm run film -- joint-patch study/source.json next study/joints.json
npm run film -- joint-undo next/revised.json next/undo.json restored.json
cmp study/source.json restored.json
```

Only the demo needs the locked `Skip-Ad-Studio.zip`. The [demo adapter](../scripts/review/joint-demo.mts) names paths in that drawing, loads the [two templates](../examples/performance/phase-7/joints.json) and attaches the reach rig. Edit the expanded `study/joints.json` to make a new take. Keep the normalized `source.json` as input.

1. Open `index.html` in a browser. It works offline.
2. Select **Other arm**. Step through frames 460–466, then select each button low. Use **Knuckle** to follow the index finger. Switch off the dots to judge the outline.
3. Select **Paywall**. Check the jaw on frames 423, 435 and 455. Compare **Small turn** separately. It retains 53% of horizontal travel, 72% of vertical travel and 66% of rotation on `veeHead`. No automatic motion reduction occurs.
4. Review `report.json` for the measurements and hashes. Use `revised.json` only after inspecting the silhouette. Undo checks both film fingerprints and refuses later edits.

## Author a recipe

Use `{ "version": 1, "jobs": [...] }` with one job per named `shot`. Select up to 32 shots and 360 frames total. Each job has `neck`, `arm` or both and at least one `strips` entry. Use matching rigid SVG source and artwork. Each shot receives a private project. The original project stays in the film for undo.

### Neck

Use an empty or replaceable `target` group painted behind the `jaw` and `collar` groups. Order each anchor pair consistently from one side to the other. Put `top` in jaw coordinates. Put `base` and the buried `tip` in collar coordinates. The solver maps the top into the collar at each project frame, bends two quadratic sides inward by `pinch` and maps the exposure back into the neck group. Set `skin`, `shadow`, `ink` and line `width`. The shadow follows the same sides to the fraction `shade`. The centre control moves by `drop` towards the tip.

The solver rejects reversed, narrow or crossing contours using 32 subdivisions on each side. For a difficult pose add an entry to `replacements` with the project `frame`, a new `top` pair and two side `controls`, all in collar coordinates. The same tests run on the replacement. Inspect the shadow and outer contour at full speed as well.

### Arm and hand

Attach `forearm` under `upper`. Keep `hand` and `cuff` as independent children of the forearm. Supply `upperPath`, a replacement `sleeve` and an open `outline`. A fixed `seatPath` fills the shoulder under the moving sleeve. Set `seatParent` to place it behind a foreground prop on the torso. The optional `elbow` adjusts the radii of an existing pad. Use `lower.target` and `lower.d` to shape the forearm contour where it meets the upper sleeve. Use `cloth`, `skin`, `ink` and `width` for the new paths.

The wider camera exposed a second apparent elbow. The old pivot at (464, 812) sat over the chest, so the shoulder backing acted like an extra section of sleeve. The demo now sets the shoulder to (307, 810) before solving both takes. The new upper sleeve runs directly to the elbow. A small backing stays inside the cap. The shoulder strip follows the new pivot at the same width, offset and sample count. The original switch rig and motion chart remain available for comparison.

The offline inspector compares the two drawings on the new rig. Use the elbow comparison video to compare the previous and current rigs. When changing the shoulder in the demo template, regenerate the study. Editing a strip alone cannot move a baked pivot.

Name the `palmPath` and identify its exact wrist segment with `replace`. The `extension` continues into the cuff. The cuff paints last. An optional `bridge` fills the index root and `crease` adjusts the finger line. Define `breadth` and `depth` as two sections across the palm. The study measures each with 256 midpoint samples and records the local bounding box of `thumb`.

The original reach put a thumb across the visible back of the hand. This passed the wrist checks. The green costume exposed the error. Use the optional `dorsal` drawing when the thumb belongs behind the palm. Its `contour` must contain the same wrist segment. Supply the far thumb, the `seams` path ID, curled finger `folds`, `shade`, `tone`, the `index` ID and the fingertip `tip` path. Both costumes now use this view. The index retains the driven pad and articulation. The artist chooses the hand view. The tool does not infer it from a mirror transform.

### Checks and limits

Each strip names `front` and `under` drawings. Set `from` and `to` in front coordinates. The browser maps `count` evenly spaced samples into both drawings through their actual screen transforms. It checks paint order, a total `minimum`, all `middle` samples, and at least one hit within each outer window of `ends` samples. Use local widths for each drawing.

The checks use SVG fill geometry. They can measure a joint outside the camera or behind a panel. A missing source backing counts as zero. A clipped, masked or filtered joint is unsupported. A hit cannot prove good anatomy or rule out a doubled outline. Inspect the rendered comparison as a separate step.

With `arm.reach` the browser checks the driven wrist, fingertip, support, contact intervals and press direction. With a dorsal index it also checks for paint at the pad. A failed strip saves a comparison, `rejected.json` and `crop.png`. A folded neck saves the source crop and a replacement suggestion before rendering. Neither case publishes a revised film. Correct the recipe and use a fresh directory.

## Recorded results

The five silent studies at 24 fps cover 195 frames. Counts are the minimum across each take.

| Take | Frames | Original jaw | Revised jaw | Revised collar |
| --- | --- | --- | --- | --- |
| Reason | 207–259 | 5 | 15/15 | 15/15 |
| Paywall | 415–458 | 5 | 15/15 | 15/15 |
| Small turn | 415–458 | 13 | 15/15 | 15/15 |
| Switch | 459–485 | 1 | 15/15 | 15/15 |
| Other arm | 459–485 | 0 | 15/15 | 15/15 |

The second reach mirrors the stage, restores the lettering, moves the torso and camera, and uses a jade sleeve with a gold cuff. Both reaches kept 3/3 shoulder, 9/9 elbow, at least 14/17 wrist including the middle five and both end windows, 9/9 thumb and 7/7 knuckle samples. Both retained 11 contact frames and lows 468, 473 and 481. Peak contact error stayed below 0.00038 document units. The sampled palm sections, thumb dimensions and tracked transforms matched between drawings on the new rig. Across the previous and revised rigs, the wrist moved by less than 0.001 screen pixel and the fingertip by less than 0.001 document unit in the two takes. The forearm and cuff rotate with the new elbow solution.

A tighter neck curve failed at frame 463. Widening the curve restored the full jaw strip. The hand correction needed visual review even with complete overlap. M87.4 still needs the combined inspector, a second character and independent review.

```sh
npm run typecheck
npx vitest run test/joint-coverage.test.ts
npx playwright test e2e/joint-coverage.spec.ts
```

The tests use a synthetic mirrored neck and the isolated switch fixture. No archive or recording is required.
