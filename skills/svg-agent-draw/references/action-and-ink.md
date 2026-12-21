# Choose the action before the finish

Use these steps for a single drawing. The action, camera and inking controls are independent. Start with the character’s purpose and one clear instant. Keep the same actor and the same target through the drawing passes.

## Find a readable pose

1. Mark the support and the direction of force. Draw one sweep from the bearing foot or the reaching hand through the trunk. Test the silhouette at thumbnail size.
2. Place the pelvis, chest and head as three solid masses. Turn them separately. In a drive, let one mass lead. In a recoil, give the trailing masses room to catch up. For a brace, check the position of the weight between the contacts.
3. Attach the shoulder and hip joints. Put a transverse end on each limb block. A limb aimed at the camera shows a shorter axis and more of its end face. Compare the two sides in space before changing lengths.
4. Look at the empty shapes between the chin and shoulder, the wrist and chest, the two knees and the feet. Check the intended overlap. Two contours that barely touch can fuse in print.
5. Make two or more roughs. Use the strongest pose that still communicates the action and preserves the required contacts. Keep an original pose if it reads better.
6. Recheck the same instant from a second view. If the gesture works in space but the important shapes disappear, change the camera. Recheck the final view.

Read [head construction](head-construction.md) and [figure construction](figure-construction.md) where needed. A grip, supporting foot or long reach can decide the entire pose.

```bash
DRAW="$HOME/.codex/skills/svg-agent-draw/draw.sh"
"$DRAW" construct learn "foreshortened arm"
"$DRAW" construct draw thrust --action drive --strength 0.72 --step depth --out out/drive
"$DRAW" construct draw out/drive/plan.json --step silhouette --out out/read
"$DRAW" construct draw out/drive/plan.json --step contour --out out/line
"$DRAW" construct diagnose out/drive/plan.json
```

`--action` offers `drive`, `recoil` and `brace`. Select a figure with `--actor` when the scene has several. Use `--lead left` or `--lead right` for the leading arm. Set `--strength` between 0 and 1. The report gives `action.selected`, `alternatives`, `skipped` and the before and after readings. Inspect them. Use `--take` with the same action request and a listed ID to choose another rough. The score ranks proposals in that view. A score cannot select the acting beat for you.

A fixed hand, planted foot or measured distance can rule out a take. Use `--carry-wrist` only for a free gesture target that may move with the shoulder. A grasp or a touch stays pinned. For explicit `arm.raise` positions, change elevation and plane directly. In a flying pose, compare the action before and after contact. A support polygon alone cannot judge flight.

## Draw through the forms

| Pass for `--step` | What to inspect |
| --- | --- |
| `sweep`, `stick` | Check the longest curve, opposing tilts and joint order. |
| `blocks`, `depth` | Find end faces and changes of depth. Compare the short axes in projection. |
| `figure-map`, `torso-map`, `shoulder-map` | Follow the head, blade, collarbone and hips in one frame. |
| `arm-map`, `hand-map`, `leg-map`, `foot-map` | Follow the elbow, radius, wrist, finger arcs, kneecap, ankle and support points. |
| `through` | Inspect the hidden construction and contacts before erasing lines. |
| `clean`, `contour` | Compare the normal line drawing and the unlit contour treatment. |
| `silhouette`, `shadow`, `finish` | Check the outside shape, then the grouped blacks, then accents. |

For plain character drawings use `contour` or `clean`. Leave effects off. For a finished ink study, first choose two or three large shapes for the blacks. Hold an open area near the focal point. Compare a solid silhouette with a line pass. Keep the outline varied. Use a heavy stroke for a strong overlap and a light stroke for a turning plane. Run short tapering groups across the form. Avoid outlining every muscle or using parallel hatch marks everywhere.

```bash
"$DRAW" construct draw rebound --step finish --out out/print
"$DRAW" construct draw rebound --step shadow --spot '{"cut":"middle","material":"plain","line":"poster","feather":"few"}' --out out/blacks
"$DRAW" construct draw key-flight --step contour --out out/reach
"$DRAW" construct surfaces key-flight --item oru --at 0,0
"$DRAW" construct schema trace
```

With `--spot`, adjust one decision at a time. `cut` changes shadow extent. `material` sets the influence of local color. `line` and `feather` set the edge and the small marks. `protect` keeps important features readable. `assign` accepts exact surface or part names. Set `tone` to `paper`, `light`, `mid`, `dark` or `solid`. Inspect the turn after an override. Use `features:"portrait"` when the face needs its fine lines in a large view.

## Attach an original mark to a moving form

1. Fix the view and choose a single perspective or orthographic study.
2. Inspect the visible mesh with `construct surfaces`. Give `--at x,y` in drawing coordinates. The page runs from −1 to +1 with Y up. Compare the closest hit with the intended surface.
3. Set `id`, `mesh`, `index` and `points` in a `--trace` object. Use two to 48 points. Set `load` for the pressure sequence and `tone` for ink or a paper cut. Use `finishOnly` for accents reserved for the final pass.
4. Keep one stroke on one surface. Split it at a seam. Save the returned plan. A stored stroke follows triangle positions and barycentric weights.
5. Reopen the plan. Check it in the first camera, a three-quarter view and a near-profile view. Inspect the clipping at the silhouette. If the mesh topology changes, attach the mark again on the new surface.

The figure in `key-flight` carries a sleeve badge and fitted cuffs. Inspect the bare construction and the finished sleeve together. Look for a false gap under the arm or skin that crosses the cuff. Check the key, index finger, eye targets and the space in front of the face after each turn.

## Retrieve a book exercise

For the figure exercises, start with Lee and Buscema PDF pages 47–82. For spotting, brush pressure, negative space and finishing, query `construct list M130` or `construct learn "brush pressure"`. Use `construct lesson five-passes` for one concrete sequence. The [drawing systems](drawing-systems.md) index includes perspective, gesture, surface design, media and checks from the other books. In the checkout, `examples/construction/training/README.md` describes the tested rules and rejected variants.
