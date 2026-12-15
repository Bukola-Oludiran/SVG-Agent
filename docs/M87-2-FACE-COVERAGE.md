# M87.2 · Keep the eye behind the nose

Vee's nose was in the right place. A wedge of the eye showed through the space between the open contour and the eye rim. Oz had a similar gap on a longer nose pointing the other way. Keep the ink, nostrils, jewelry and acting keys. Add a closed skin fill under the feature and a short stroke to the eye that disappears with it.

## Inspect the studies

Use the project dependencies and Playwright Chromium. Supply the same archive directory as [M86](M86-ACTING-BEATS.md). Choose a new output folder for each render.

```sh
npm run film -- face-demo faces /path/to/archives
```

The demo verifies the source digest, labels the two original nose paths and extracts Reason and Paywall without sound. It uses [the editable patches](../examples/performance/phase-7/faces.json). The engine does not require a character name or a fixed set of facial proportions.

1. Open `faces/index.html` in a browser. Compare the original and repaired drawing. Watch the small white wedge above Vee's hoop.
2. Select **Closed**. The eye join should disappear. Step one frame at a time through the return to the open eye. Repeat on **Oz · Paywall**.
3. Toggle **Hide eyes**. This replaces the right image with the recorded frame without the eyes or lids. The skin inside the repair should stay the same.
4. Select **Edit backing**. Drag a white vertex or a gold curve handle on the left image. The dashed box identifies required skin. **Restore shape** returns the selected patch to its saved shape. Vee uses the same patch in both shots.
5. Use **Save patches** to download the JSON. Use the original film as input for the next check. The overlay is an editable draft. The right image, numbers and pass status describe the last render. Re-render to test a change.

```sh
npm run film -- face-patch faces/source.json retake patches.json
npm run film -- face-undo retake/revised.json retake/undo.json restored.json
```

`revised.json` is a Film v1 project. `report.json` includes the source, patch and output hashes, frame results and crop transforms. The CLI saves review evidence and exits with an error if any frame fails. Undo checks both hashes and refuses to remove a patch after further changes. The restored project matches the parsed source, including the exact SVG strings and motion tracks.

## Adapt the repair

Use a version 1 file with an array of `patches`. Each patch has a unique `id` and a list of `shots`. The command inspects up to 360 selected frames in one review. Each selected shot gets a private project, so another shot sharing the old project keeps its artwork.

- Identify a common `head` group containing separate `feature`, `open` and `closed` groups. Bind `half` to an optional half-lid group inside the open eyes. Use static rigid SVG artwork with a matching editable SVG source. Existing layer order must put the open eye before the feature. Give anonymous paths a group ID in the source drawing first.
- Put the original ink path first inside `feature`. Author the `backing` in that group's local coordinates. Set `start` to a point, `segments` to absolute L, Q or C commands, and `color` to an opaque six-digit hex value. The tool closes this path and inserts it immediately before the ink.
- For an optional `join`, set the same drawing fields plus `width` and `before`. Use open-eye coordinates. The named insertion point must be a direct child of `open`. The new stroke shares the eye's visibility, including the transition into and out of a blink.
- Use feature-local rectangles in left, top, right, bottom order. `bounds` is the permitted change area. `skin` identifies an independent interior rectangle that the backing must cover. List named `protect` boxes for nostrils, jewelry or other details that must remain unchanged. `crop` sets the review width in drawing units.

Keep the backing small. Extend it under the ink at the bridge. Avoid the ornament. Do not shrink the test area to make a failed repair pass.

## How to read the evidence

The verifier uses M85 to compare the projected feature transform on each frame. It renders the source and revised film on the same clock. A third capture hides the open and closed eye groups. Each frame must have one active eye state. The optional join must follow the open group.

The skin check compares the decoded pixels of the normal and hidden-eye captures. It includes the fixed skin rectangle and the backing interior, excluding a 1.5 drawing-unit boundary band on the latter. It also checks every pixel outside the union of the repair bounds and every named protected box against the original. Preview crops use WebP. The measurements use the full PNG renders.

| Character | Open | Half-lidded | Closed | Total |
| --- | ---: | ---: | ---: | ---: |
| Vee | 61 | 26 | 10 | 97 |
| Oz | 39 | 2 | 3 | 44 |

At 1920 × 1080, all 141 face observations passed across 97 frames. The checks found zero eye pixels in the tested skin, zero changes to the protected nostrils and hoop, and zero changes outside the declared repair areas. The original gaze changes and head movement remain intact.

Scope is limited to the selected shots and authored regions. This tool does not infer facial anatomy or certify unrelated parts of the drawing. Use [M87.1](M87-1-COVERAGE.md) for layer order and joint overlap. [M87.3](PHASE-7A.md) addresses necks, shoulders and wrists.
