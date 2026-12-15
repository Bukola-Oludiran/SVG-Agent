# M87.1 · Find a broken drawing

The finger can press the button on time while the hand looks disconnected. At project frame 464, both versions of Vee's arm have a wrist pivot gap under 0.01 screen px. In the earlier drawing the palm appears over the cuff. In the corrected drawing the cuff covers the wrist. Check the layer order and the painted overlap as well as the pivot.

## Review the example

Use the SVG-Agent checkout with its Node dependencies and Playwright Chromium. Choose a new output directory under an existing folder. Use the same directory containing Skip-Ad-Studio.zip as in [M86](M86-ACTING-BEATS.md). The demo verifies the source digest.

```sh
npm run film -- coverage-demo review-871 /path/to/archives
```

1. Open `review-871/index.html` locally. The file includes the evidence for both takes. No server is required.
2. Select **Nose and eye**. Turn off **Sample strip**. At frame 238, toggle **Hide underlying part**. The white wedge in A disappears. The protected skin in B stays the same. The numbers always describe the normal render.
3. Select **Jaw and neck** and use **First failure**. Step back to 437. Step forward to 438. Use **Worst** to see how much of the neck remains behind the jaw. The mouth and head keys are the same on both sides.
4. Select **Wrist and cuff**. Jump to the first failure. Advance five frames to inspect 464. The wrist pivots agree in both versions. Compare fill overlap, exposed samples and layer order.
5. Inspect both timelines. Click a cell or use the arrow keys. The take selector sets which timeline controls the jump buttons. An unavailable measurement cannot pass.

| Protected strip | Project frames sampled | Failing frames in A | First observed failure | Worst observed frame | Failing frames in B |
| --- | --- | ---: | ---: | ---: | ---: |
| Eye behind nose | 229–248 | 20 | 229 | 238 | 0 |
| Neck behind jaw | 415–458 | 21 | 438 | 457 | 0 |
| Palm behind cuff | 459–485 | 27 | 459 | 476 | 0 |

These counts come from the 1920 × 1080 Chromium study. The first failure refers to the selected interval. A uses the M86 face and the M84 articulated arm with M87 reach timing. B uses the M87 drawing corrections at full head movement. Both use the same camera and motion for each test. The demo labels existing paths in copies of the artwork. It includes just three shots and omits audio. Neither input archive nor original film is modified.

## Inspect a new drawing

Use [the example plan](../examples/performance/phase-7/coverage.json) as a starting point. The exported demo includes labeled Film v1 files for replay without the archive.

```sh
npm run film -- coverage review-871/take-1/film.json replay-871 review-871/checks.json review-871/take-2/film.json
```

Omit the last argument for one take. Both inputs must contain the named shots and intervals. Comparison aligns shot-local frames.

- Set `version` to 1. Give each check a unique `id`, a `shot` ID, and a shot-local interval. Include `start` and exclude `end`. A review can cover 32 checks and 360 sampled frames per take.
- Set `front` and `under` to disjoint rigid SVG parts. Give each a `target` ID and a local `point`. Set `maxPivotPx` only if the two points have to remain together. A moving jaw can have a large offset from the fixed collar.
- Set `from` and `to` in the foreground's local drawing space. Choose a short line through the protected region. Add checks for other edges. The entire strip must be inside the camera and the crop. `cropWidth` is in screen pixels. `edgePx` trims that much from each projected endpoint before raster sampling. It defaults to zero.
- The front must own the strip. Set `minOverlap` to the required fraction of samples inside both fills. Use 1 for a required overlap throughout. Use 0 for a feature that must block anything behind it regardless of the underlying shape.
- Use `openings` only for intentional gaps. Each entry has a `pose` label and a shot-local `start` and `end`. Order them without overlaps. An opening can allow missing coverage in that interval. Reversed layers, pivot misses and unverified frames still block a pass.

## Evidence and limits

M85 projects the strip and pivots through the actual SVG transforms and camera. Chromium tests the filled shapes at the sampled pixel centres and records the visible layer. Two captures compare the normal drawing with the underlying part hidden. A change above eight levels in any RGB channel counts as a paint change. A separate contrast probe checks for full occlusion even when an overlay ignores hit testing. Temporary styles are restored before the next seek.

Each take has a `report.json` and PNG crops. `sourceHash` and `planHash` are SHA-256 digests of the parsed film and normalized plan. Regenerate after a change to the art, motion, camera or plan. `frame` is the film index. `shotFrame` starts at zero in each shot. `projectFrame` is the original project clock shown beside the crop. Runs use half-open film intervals. Duration counts failed frames divided by the take's fps. The worst frame uses pivot distance for a pivot miss and the larger of the exposed or missing overlap counts for coverage failures. Ties use the first frame.

`uncoveredPx` counts exposed sample pixels. `missingPx` counts pixels outside the shared fill. For diagonal strips these are sampled cells, not a physical seam length. The CLI writes reports for failed drawings so they can be reviewed. Check `ok` in each report before accepting a take. An unresolved ID, an obscured strip, a hidden part, an unsupported mask or a missing projection yields an unverified result.

This check requires declared sample strips and solid SVG fills. It cannot determine the intended design, certify the whole silhouette or repair artwork. Review the full motion as well. [Phase 7A](PHASE-7A.md) continues with reusable face and joint corrections.
