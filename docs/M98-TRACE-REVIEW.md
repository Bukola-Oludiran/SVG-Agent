# M98 · Static trace review

The optional image skill can now produce editable SVG paths from an accepted PNG. It reads M97 jobs without migrating them. All runs stay in a new directory inside the existing study. Production skills, engine defaults and episode files remain independent.

## Run

Start with [M97 intake](M97-IMAGE-INTAKE.md). Use Node 24 or later with the checkout's existing dependencies. For a detached copy, refresh only the optional skill under your isolated profile and set `SVG_AGENT_DIR`. From the checkout, run the following for the private mascot study when available.

```sh
S=optional-skills/svg-agent-image-to-rig/scripts/image-rig.sh
"$S" doctor
"$S" trace mascot/v1 --run first --plan examples/image-rig/mascot.json
"$S" trace mascot/v1 --run repeat --plan examples/image-rig/mascot.json --compare out/image-to-rig/mascot/v1/traces/first/report.json
```

Use your own job key and [plan](../optional-skills/svg-agent-image-to-rig/references/trace.md) for another image. Without a plan only global and foreground measurements are available. Use a new run name after an interruption. Each run requires an accepted source. The tool checks the source hash again before reading its pixels.

## Outputs

Open `review.html` locally. It embeds the original artwork along with the candidate vectors. Treat the page as private whenever the source is private. Drag the divider, select a feature and inspect the mouth, eyes and thin lines at actual size. On the Local pass, review the removed shapes. Saving a plan records corrections for a new run. The viewer does not modify existing jobs.

| File | Contents |
| --- | --- |
| `report.json` | Actual backend, versions, options, SHA-256 hashes, timings in ms, bytes, path and command counts, measurements, exceptions and export choice. |
| `*.raw.json` | Polygon contours in source pixels, in paint order, before curve fitting or local cleanup. |
| `6.svg`, `64.svg`, `225.svg`, `local.svg` | Fitted SVG candidates including any rejected samples. |
| `removed.json` | Local removal list with original layer index, color, bounds and area. |
| `*-64.png`, `*-256.png` | Direct renders for inspection. |
| `static.svg` | The selected passing SVG. A failed selection leaves this file absent. |

The default selects the smallest passing SVG by bytes. A plan with explicit local edits selects Local automatically. Use `--select 6`, `--select 64`, `--select 225` or `--select local` to require a particular pass. Check `selected` in the JSON response. A successful diagnostic run can still have no export. The local pass starts with zero minimum region size. It retains overlapping protected regions, long lines and complete multi-contour layers. It can add manually drawn polygons in source coordinates. The result remains a single drawing. M99 will address moving parts.

VTracer uses the existing Node polygon backend, which maps the region setting to a rounded square-root speckle filter. The reference backend uses a 12-color palette. Native loading errors stop the run. An explicit `--backend reference` selects the alternate implementation. SVG-Agent fits both sets of contours using its standard curve fitter and compiler. Non-square sources are centered in the engine's square viewBox.

## How to evaluate a run

The review compares the source and the SVG over black and white. Each pixel contributes the larger of its two mean absolute RGB differences to local measurements. For a foreground mask, exclude alpha below 128 and, when specified, pixels close to the supplied flat background. This approximate mask does not remove the background from the SVG. Large gradients and partial transparency may need native redraws.

These thresholds are review heuristics for flat artwork. Values use the 0–255 channel scale.

- Full-image error must be at most 15 on each background. Mean foreground error must be at most 22.
- Each feature needs mean error at most 25. At most 12% of its pixels can exceed 80.
- At 64 pixels the review also checks a 256-pixel render averaged down to 64. A region can pass with mean up to 40 only if it has no severe pixels and the filtered version passes. Every such exception is visible in the report. Failure of the filtered check blocks that region.
- Empty, warning-bearing and failed samples cannot become the static export. Visual review still matters, especially for unmarked features.

An empty `comparison` array means the recorded versions, raw polygons and fitted SVG hashes matched a prior run. A null comparison means no baseline was supplied. Times are observations. They are excluded from the hash comparison.

## Tests

Run the [optional suite](../test/image-rig/README.md). The test harness renders [a small edge fixture](../examples/image-rig/edge-study.svg) locally. It checks transparency, a hole, a detached island, a two-pixel line, a gradient, redraw bounds, paint order, repeatability, backend labeling and a deliberate pupil erasure. The private mascot and lantern files are unnecessary for the test suite.
