# M71 · Artistic reference benchmark

The benchmark helps an artist decide what to preserve and what to redraw. It pairs crops by subject, so the eye in one drawing can be compared with the eye in another even when they occupy different parts of the canvas. No photograph, external service or model key is required.

## Reopen the baseline

Run the commands from the repository root with dependencies installed. Use a fresh output folder.

```sh
E=examples/illustration/benchmark
node --import tsx cli.ts illustration benchmark "$E/Solar-Tide.svg" "$E/Nova.svg" \
  --plan "$E/portrait.json" --review "$E/review.json" --out out/m71
```

Open `out/m71/index.html` offline. [Solar Tide](../examples/illustration/benchmark/Solar-Tide.svg) and [Nova](../examples/illustration/benchmark/Nova.svg) are the original static SVGs from the two SVG-Agent studies. The Nova snapshot predates the M68–M70 motion changes. Keep both snapshots fixed so later compiler changes cannot quietly move the baseline.

The [recorded review](../examples/illustration/benchmark/review.json) contains Codex's judgments. No independent artist has approved these ratings. The first-glance assessment meets the stated criterion. The other seven views identify changes to try. These judgments apply to these images and this brief.

| View | Visible cue in Solar Tide | Next check on Nova |
| --- | --- | --- |
| First glance | The hand and hair lead the eye back toward the face. | Preserve the readable face at 112 px. |
| Facial structure | A shadow plane separates jaw and neck. | Check the contour with the collar hidden. |
| Expression | The upper lid shades the iris and the lower arc catches light. | Test the lid and iris together at a half blink. |
| Hair flow | Gaps separate crossing locks. | Block in two dark gaps before drawing strands. |
| Clothing | The trim curves around the arm. | Follow both edges of the band around the shoulder. |
| Line weight | Foreground strands taper across the cheek. | Check overlap order when color is removed. |
| Light and material | Reflections distinguish a hard housing from skin. | Move the key light past the earcup. |
| Gesture and action | A shoulder lift supports the hand on the dial. | Check whether the pose communicates an action with the face hidden. |

A new composition can succeed with a different gesture, palette or silhouette. Use the visible cue to identify the job the drawing has to do. Avoid tracing the reference or matching its measurements as a goal.

## Assess the next drawing

1. Export a static SVG. Use `illustration build` for MoonXML, or select a frame from `illustration animate`.
2. Copy [the portrait plan](../examples/illustration/benchmark/portrait.json). Change the candidate name and its crop boxes. Preserve the reference boxes and questions when tracking the same milestone.
3. Run `illustration benchmark` with the new candidate and plan. Omit `--review` for a blank assessment.
4. Open the report. Select **Locate** to check that the same subject is in each crop. Adjust the plan and regenerate if necessary.
5. Inspect the color and thumbnail views. Check values and edges for additional evidence.
6. Open **Write a review**. Name the reviewer and select the reviewer type. Record what is visible. Use the artist control field to name decisions that should remain editable by hand.
7. Choose **Export review**. The viewer holds edits in memory until export. Run the command again with the exported JSON as `--review` and a new output folder. Check `benchmark.json` for pending criteria and revisions.

The output contains the standalone viewer, a machine-readable `benchmark.json` and the initial `review.json`. Source hashes and the parsed plan bind a review to one pair. Even a whitespace change in an SVG invalidates the review. This check prevents accidental reuse. It does not authenticate a reviewer.

Each plan has a version of 1, a title, reference and candidate names, and 1–16 criteria with unique IDs. Each criterion has a title, a question, a `lookFor` observation prompt and two independent `[left, top, width, height]` boxes. Fractions start at the upper left of each rendered image. The minimum width or height is .04. The viewer keeps each crop's aspect ratio.

Each verdict starts as `unreviewed`. The reviewer must cite evidence for `revise`, `meets` or `exceeds` and specify an edit for `revise`. The report remains `incomplete` until every view has a verdict. Any revision then sets the result to `revise`. Otherwise the result is `meets`. There is no weighted average. A model review is still a model opinion.

## Interpret the measurements

The tool accepts the project's static SVG subset. It renders each artwork at 1280 px wide with a white background in an isolated resvg process. It includes the final visible color and excludes invisible pose layers. The preview must fit within 4096 px in height.

Each crop is area sampled to 192 px on the long side. The analysis uses the rounded byte value of 0.2126 R + 0.7152 G + 0.0722 B. Values shows the share in the intervals 0–63, 64–127, 128–191 and 192–255. Edges counts a pixel once if it differs from its left or upper neighbor by at least 32. These are descriptive measurements. Results depend on framing, contrast and rasterizer version.

For example, Nova has more edge pixels in the hair crop than Solar Tide. The repeated marks contribute to this count. They do not resolve the main overlap. Check the placement of the large masses before adding detail.

## Compare one brush decision

```sh
E=examples/illustration/benchmark
node --import tsx cli.ts illustration build "$E/automatic.xml" --out out/gloss-auto
node --import tsx cli.ts illustration build "$E/brushed.xml" --out out/gloss-brush
node --import tsx cli.ts illustration benchmark out/gloss-auto/out.svg out/gloss-brush/out.svg \
  --plan "$E/gloss.json" --out out/gloss-review
```

The [first study](../examples/illustration/benchmark/automatic.xml) uses the HairLock gloss. The [second](../examples/illustration/benchmark/brushed.xml) disables that gloss and uses 14 pressure strokes. A test removes the highlight groups and verifies identical remaining SVG geometry and paint. Compare the two bends. Decide whether the extra strokes communicate the change in curvature.

The strokes are in drawing coordinates. If the lock deforms, they need separate binding or redrawing. This is a still-image experiment. It does not measure drawing speed or establish an advantage for all types of hair.

## M83 · Meridian

[Read the trial report](M83-MERIDIAN.md) for the frozen brief, model scores, replay command, motion repairs and outstanding independent review. The original Nova and Solar Tide files remain unchanged.
