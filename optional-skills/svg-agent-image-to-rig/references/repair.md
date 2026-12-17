# Repair a registered drawing

Use one passing parts run from the same accepted revision. Make a JSON plan in the square coordinates of `rest.svg`. The checkout has a complete example in `examples/image-rig/mascot-repairs.json`.

1. Set `version` to 1. Copy `geometry` from `parts.json`. A change to the drawing requires a new plan.
2. List `patches` in paint order. Give each a unique lowercase `id` and an integer `box` of [x, y, width, height]. Include the full old and new stroke edges. Protect nearby art with tight bounds.
3. List `sweeps` with unique IDs. Include zero and sample both extremes and intermediate positions. Use the same registration and scale throughout.
4. For opaque flat surfaces add a `plate`. List the groups to `hide` together and the `regions` to inspect. Each region has an `id`, a `box`, a hex `color` and optional per-channel `tolerance` from 0 to 255. The default is 12. Inspect the revealed painting even when the colors pass.

## Choose a patch

For a hidden surface, set `op` to `behind`. Use `front` to cover stray ink or `replace` for a complete new contour. Set `target` to one group ID. List `paths` with SVG path data in `d`, a six-digit hex `fill` or `none`, and optional hex `stroke` and positive `width`. Extend hidden edges under the front layer. Change the full drawing when the visible edge changes sides. This command only uses native paths. If detail cannot be inferred, limit the range or request a separate masked study. Never send a source to a provider as part of repair.

For `op` equal to `eye`, give the three existing IDs in `white`, `pupil` and `lid` in back-to-front order. Each eye takes one consecutive position in paint order. Check how the two eyes overlap. Set the fixed `globe` path, pupil center `iris`, positive `radii`, colors `ink`, `cream`, `gold` and seam `width`. Both `open` and `closed` specify a cubic as eight numbers [startX, startY, c1X, c1Y, c2X, c2Y, endX, endY]. Span the globe from left to right. Check the actual closed drawing at full resolution.

## Define a sweep

Set `targets` to moving group IDs. Set `support` to the groups behind the moving part that must cover the revealed area. Keep a stationary front cap above the target. Exclude it from support. Set `values` to 2–32 distinct numbers. Set `kind` according to the control.

| Kind | Values and options |
| --- | --- |
| blink | Target lids. Include 0 for open and 1 for closed. |
| gaze | Target pupils. Multiply the [x, y] vector `axis` by each value. Optional `lidLift` from 0 to 1 follows the upward component. |
| turn | Degrees about the registered pivot or a common explicit `pivot`. For a stem, set `anchors` to integer contact points under a stationary front cap. |
| shift | Multiply `axis` by each value to get a translation in pixels. |
| remove | Fraction removed. Include both 0 and 1. Combine a flame and its floating sparks. |

Use optional `color` and `tolerance` to check fully uncovered paint. Inspect maps at full size. Mint marks coverage and red marks gaps. The maps combine the tested values. They do not prove all possible combined movements. Check contours separately where a sleeve can acquire an extra bend despite correct pivots.

## Restore or revise

Keep `history.json`, `layers.json` and `plan.json` with the SVG. The command checks the hashes during reverse replay and writes the exact original to `restored.svg`. To omit one edit, remove it from a copy of the plan and replay the remaining patches against the original parts run with a new run name. Check the resulting coverage again. Never overwrite an accepted source or an earlier run.

## Check the drawing after repair

For failed poses, inspect `issues` and the corresponding frame in `coverage.json`. Check whether the failure comes from an empty sweep, a gap in the backing, a detached pivot, a patch outside its box or a leaking lid. Preserve the original check when revising the art.

Compare the open eye with the input at full resolution. A coverage pass can still lose a catchlight or cover a strip of the eye at rest. Check the pupil highlights, eye rim, both lid edges and lid color at rest, full closure and reopening. If they change, draw the affected eye interiors in the copied native exposure bank. Keep the approved exterior and rerun the closed-eye and timing checks on the final drawings. Draw a visible lower seam if the pupil appears cut off during partial closure. Record post-bind redraws separately.
