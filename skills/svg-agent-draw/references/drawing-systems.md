# Figure and perspective construction

Read this when form, viewpoint, gesture, surface markings or a repeated character matters. The checkout defaults to `~/Code/SVG-Agent`. Set `SVG_AGENT_DIR` to choose a different checkout with the same engine and installed dependencies.

## Retrieve a method

Use just the methods the brief needs. Every method gives an action, a check and a correction. `H` locates Michael Hampton’s *Figure Drawing*. `R` locates Scott Robertson and Thomas Bertling’s *How to Draw*. `M` locates Stan Lee and John Buscema’s *How to Draw Comics the Marvel Way*. For Michael D. Mattesi’s [natural pose exercises](force.md), use `F42` for PDF page 42 or `Force p25` for printed page 25. The single-letter source codes refer to PDF pages. The result also gives printed pages. The local methods and examples do not require the PDFs.

```bash
DRAW="$HOME/.codex/skills/svg-agent-draw/draw.sh"
"$DRAW" construct learn "forearm pronation"
"$DRAW" construct lesson finger-study
"$DRAW" construct list R53
"$DRAW" construct examples
"$DRAW" construct schema items
"$DRAW" construct schema figure
"$DRAW" construct schema checks
```

Use `construct list --json` to see every ID. A search can match studio terms and descriptions of a problem. Explicit questions about overlapping shoulders, eye spacing, wrist scale, floating feet and finger contact can route to a matching check before the ranked suggestions. Try `construct learn "my wrist looks huge"`. Verify that the method applies. Search by book and page or use the ID when a broad search misses. The search and camera rules have separate evaluations in `examples/construction/training/README.md`. Use `construct exercise <method-id>` for an editable study with the lesson’s medium. An example is a starting point. Preserve the requested likeness, shape language, register and pose.

Read [head construction](head-construction.md) for facial volumes or profile checks. Read [figure construction](figure-construction.md) for articulated anatomy, body variation and the raised shoulder. Read [action and ink](action-and-ink.md) for pose selection, line, value grouping and surface details.

## Construct and diagnose

| Need | Start with | Verify or correct |
| --- | --- | --- |
| Moving figure | `gesture`, `counterpose`, `gravity`, `limb-pins` | Start with pelvis, rib cage and skull. Give the two sides different rhythms. Check the stance and support margin. A traveling pose can be outside its base. Inspect the next step. |
| Reach or grip | `girdle`, `forearm-turn`, `thumb`, `knuckles` | Move the shoulder before setting the wrist. Set a target and a pole for the elbow. Check residual distance, thumb side, finger gaps and the actual overlap with the prop. |
| Anatomy | `anatomy`, `cuff`, `arm-process`, `calf` | Find bony points first. Go from rhythm through shape to volume. Use `bundles` to isolate pulls on the anatomy layer. Use `muscleView` set to `through` only to expose deeper construction. |
| Head or recurring cast | `cranium`, `face-measure`, `eyelids`, `portrait` | Keep one underlying skull. Carry the centerline, temple, jaw, ears and lids through the turn. Change gaze independently. Use the same face controls for a second pose. |
| Hands and feet | `hand-structure`, `hand-pads`, `foot-arch`, `sole` | Set the palm or ankle block. Preserve phalanx lengths through flexion. Check the heel, ball and outside contact against the floor. |
| Cloth and light | `tension`, `compound-fold`, `light-planes`, `shadow` | Choose end, cylinder, U, pinch, spiral, zigzag or cape folds by the cause. Bind to named pins where needed. Inspect intersections. Establish value groups only after the unlit line drawing works. |
| Object or room | `station`, `two-point`, `photo`, `scale-transfer` | Set one horizon and viewer position. Derive equal runs from the plane. Check known dimensions twice. Use `brewer` for off-page convergence. |
| Copy, pivot or wheel | `odd-divisions`, `corner-transfer`, `space-curve`, `circle-plane`, `hinge` | Subdivide in plane coordinates. Reflect around a real axis. Rotate the radius about the hub. Keep the projected hub distinct from the ellipse center. |
| Invented surfaces | `orthos`, `two-curve`, `xyz`, `cut-volume`, `fillet`, `wrap` | Align plan and elevation stations. Inspect transverse sections. Use `loft`, `lathe` or a `patch`. Choose arc-length wrap or projected height for a mark. Inspect variable sections for stretching. |
| Applied design | `site`, `plane-sections`, `package`, `wheel-well` | Establish the human scale and working clearances. Use block-in, sections and a plan or side view to check the design. Then draw the intended camera. |
| Line quality | `craft`, `curves`, `ellipse-drill`, `line-weight`, `media-sheet` | Separate missed guide intervals from overshoot. Keep pressure, texture and line weight subordinate to form. Pen behaviors are approximations. |

## Use the engine

Export a plan into a fresh working directory. Replace the example with an original arrangement. Keep stable lowercase item IDs. Define parents before attachments. Use the schema for the exact keys.

```bash
"$DRAW" construct example reach > reach.json
"$DRAW" construct draw reach.json --layers gesture,landmarks --out blocking
"$DRAW" construct draw reach.json --layers forms,anatomy,ink --out structure
"$DRAW" construct draw reach.json --layers ink --out lines
"$DRAW" construct inspect reach.json
"$DRAW" construct draw reach.json --stage --out alternative
```

1. Choose a deliberate framing. `--fit` fits world geometry to the current camera. It changes the crop. Skip it for intentional close-ups and page-only exercises.
2. With an open brief, consider the [trained oblique views](oblique-views.md) for one free-standing figure. `--stage` uses that rule and fits the drawing. It ignores prop visibility when ranking. Review the chosen view with all props in place.
3. Use one world frame. X points right. Y points up. Z points toward the viewer at zero turn. Item rotations use yaw, pitch and roll in degrees. Page coordinates range from −1 to +1 with Y up. Figure lengths are in head units before scale.
4. Read `report.json`. Inspect `warnings`, `evidence`, `unrepresented`, `checks` and `controls`. A hidden part can be intentional. Confirm that the relevant shape actually appears at final size. A depth gap can remain when projected points coincide.
5. For a prop, use `mount` with an earlier item and pin. Add `toward` to aim local Y at a second pin. A loft socket supplies a real tangent and normal. Add `checks` with `item/pin` names for scene distances, page distances, depth gaps, angles, ratios and contact with finite supports or shafts. Set tolerances from the brief. A pin gap alone cannot certify surface contact.
6. Save the editable `plan.json` and `source.xml`. `out.svg` and `ir.json` contain expanded paths for the current view. A new view can change the number of visible paths. Rig stable subject groups and prepare replacements for newly exposed contours.

For an unlit proof select `ink` alone. For flat color select `values,ink` with `"light":{"mode":"flat"}` in the plan. Omit the floor for a drawing without cast shadows. Never add lighting to hide a construction problem.

## Correct a skewed figure

1. Save the first view. Check the story and intended direction. Draw the head, rib cage and pelvis as separate masses. Keep each cross-axis perpendicular to its own centerline in space.
2. Run `"$DRAW" construct diagnose plan.json --actor oru` with the actual figure ID. The command compares the current camera with one twice as far away. Use `--longer 1.5` for another factor. Add `--json` to get the proposed camera and cues. In Drawing Lab choose **Checks** and **Compare lens distances**. Inspect `controls[id].alignment`. The shoulder and hip readings give projected pixels, tilt and the fraction of the axis perpendicular to the viewing ray. A value near zero means the landmarks stack. A null tilt means the points coincide. Wrist and ankle scale ratios compare equal marks at two depths.
3. Hold the pose. Try `--longer 2` on a single perspective view. It preserves framing at the target plane. If a shoulder still disappears, change the view or torso turn. Avoid stretching the far arm to compensate.
4. Check hand size, the shoe sole and near/far knees. In a sustained pose, check the base of support. In a stride, locate the next contact. Use `--sheet turn` to expose intersections from the back. A sheet uses parallel projection.
5. For a portrait, use `eyeModel: "sphere"` and `faceDetail: "portrait"` on a figure. A standalone `head` takes the face fields directly. On a figure set them under `face`. Use `gaze` for free direction. Use `lookAt` with a local point or `{"pin":"key/origin"}` for a target on an earlier item. Turn the skull if either gaze error persists. Check both lids and the pupil area in the final camera. A hidden eye may be correct for a profile.
6. Use `--expression wonder --actor pilot` for one expression on `relay`. Use `--compare expressions`, `--compare turns` or `--compare passes` to hold scale and compare four versions. The original is at upper left. A camera turn alone does not change the face.

## Connect the drawing

- Place parents first. Use `mount` for a rigid prop. On a loft use `sockets` with an ID, station `x` and `turn` in revolutions. A socket creates a `socket-` pin with a tangent and an outward axis.
- Use `bell` for a straight round handle and `carry` for a complete pose. Put `grasp: {"radius":0.084}` on the hand. Radius uses 0.055–0.16 hand lengths. Mount a unit-radius handle along X on `grip-axis`. On a figure, prefix it with `right-arm-hand-` or `left-arm-hand-`. To preserve prop size independently, use the unscaled `grip` pin with the radius given in hand units. Verify one `cylinder` check per digit. Use `from` for the pad, `to` and `end` for the finite axis, and `rim` for a circumference pin. Read signed clearance and overhang. Inspect the thumb, forearm and load from the other side. `--compare grips` varies a standalone grasp. An ideal cylinder fits only a straight round section.
- For individual fingertip targets inspect `compass`. Clear any `grasp` field on that hand first. Set the wrist target and elbow pole. Then supply `touch` goals for the needed digits. Verify fingertip residuals and the contact from a second camera. A pin does not describe a complete palm or collision surface.
- For a costume inspect `run`. Fit `garment: "tunic"`, `tunic.flare`, `tunic.trail`, `belt` and `facings` to the pose. Use `drape` for a separate piece attached to two pins. Check the hem against the lifted leg.
- Bind a sleeve to shoulder, elbow and wrist in that order. The cloth fit uses the limb sections and covers a pinched elbow. Check the tightest bend and the sleeve opening. Use `bind.fit: false` to inspect a fold without the limb fit.
- For an environment inspect `quay` and `arcade`. The `support` check measures a point to a finite parallelogram. Set `to` to one corner and `adjacent` to the two neighboring corners. Check each tread. Matching the height alone misses an overhang.
- For a form inspect `extension` and `dispatch`. Use `extend.before` or `extend.after` to continue a loft with its join tangent. Use `details` with `fill` and a simple perimeter for a painted graphic. Choose `wrap` to walk around each section. Choose `project` to preserve height. Check both sides and the seam.
- For a vehicle inspect `post-van`. Set the package, wheelbase, track, tires, steering and travel before the body. Use `finish` for glass, fenders and trim. Check `wheel-envelope` and mounted cargo. Compare `car-plans --compare bodies` and `wing-plans --compare sweep` with fixed station pins.
- Read `report.groups` for visible group IDs by subject and pass. For a sheet use `report.sheet.views`. A subject with visible paint and ink may have two groups. Use the plan as the shared geometry for redrawing from another angle.

## Use inside the illustration agent

Call `drawing_method` with `find`, `lesson`, `example` or `schema`. Use `prepare` with the plan serialized once as JSON and the exact committed `elementId`. Inspect a specific pin with `control` set to `item/key`. Put the returned Study inside Root. Each committed element needs its own semantic ID. Keep mutually occluding geometry together in a study when it belongs to one element. Independent groups composite in parent order.

Request `outline` with an example name in `query` or an existing Study ID in `elementId`. Specify the item ID in `control` to inspect one part. A short plan can start as `{"example":"run","items":{"oru":{"face":{"blink":0.2}}}}`. The saved Study contains a resolved copy.

Use `measure` on an existing Study with optional JSON `changes`. Use `control` such as `oru/alignment` or `oru/head-left-pupil-area`. Measurements refer to the Study before parent transforms. For a successful preview, pass the same changes string to `patch_design` with `{"op":"editStudy","id":"subject","changes":"{\"items\":{\"oru\":{\"face\":{\"blink\":0.2}}}}"}`. Arrays replace the whole list. Clear an authored field with `null`. Keep the Study ID fixed. Render and inspect the composition before and after the edit. Use the existing native path and brush tools where contours need individual art direction. Inspect the engine controls in `docs/DRAWING-SYSTEMS.md` and the method map in `docs/DRAWING-METHODS.md`.
