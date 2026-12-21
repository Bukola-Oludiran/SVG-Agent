# Use the construction in the final drawing

For a constructed character, start with the installed drawer. Use one plan for the matching head and figure. A search returns advice. Running the example generates real landmarks, surfaces and ink.

```bash
D="$HOME/.codex/skills/svg-agent-draw/draw.sh"
"$D" construct learn "arm raised above shoulder"
"$D" construct example shoulder > actor.json
"$D" construct draw actor.json --out shoulder-study
"$D" construct inspect actor.json
```

Replace the example with the intended proportions and pose. Inspect `thumb.png`, `out.svg` and `report.json`. For revisions, change the source plan. If you need a custom silhouette or finish, retain the constructed landmarks and carry their geometry through to the final artwork. A passing study of a different drawing cannot validate the finished character.

## Construct the whole head

Use the drawing skill with a head or figure plan. The optional actor ID selects one subject from a cast. Without a file, the example uses an unnamed neutral head.

~~~bash
D="$HOME/.codex/skills/svg-agent-draw/draw.sh"
"$D" head NEW_FOLDER plan.json
~~~

Open `index.html` in the result. It links to five turns and nine construction views. Compare the editable source, isolated volume plan and surface sections. The isolated study removes hair and the bust, resolves a gaze target, uses the head's local axes and selects an orthographic camera. It retains any supplied plane proportions. Check the original scene again with its own camera, light, hair and neck.

1. Read [head construction](head-construction.md). Inspect the head box, cranial ball, brow band, ear canal and rear arc before working on individual features.
2. Follow the branch of the jaw into the chin. Confirm the true profile and nose-to-chin offsets. Inspect the oral half-cylinder, both open arches and the lip returns. Compare closed and open mouths.
3. Reuse the native ink when it fits. For a custom finish, use `prepareDrawing(plan).board` from `src/construction/index.ts`. Its `faces` contain projected triangles, depth, surface IDs and paint. Its `marks` carry the lines and their depth. Resolve the visible surface at every overlap. Take edges and paint from that same projection.
4. To work directly in 3D, start with the parsed head and `headSurface`. Use its shared `planes` in `jawModel`, `oralModel`, `noseModel` and `earModel`. Use `planes.occiput` for the back of the skull. Pass the same head's `globes` to `orbitModel`. See `src/construction/head.ts` for the exact calls and attachment order.
5. Compare the construction, plain face and final ink at the identical pose and scale. Inspect both profiles and adjacent frames at any change of overlap. Check the silhouette between landmarks. Use the eyes helper only for the eye itself.

## Find the working operation

| Task | Plan or command | Reuse in a renderer under `src/construction/` |
|---|---|---|
| Portrait or turn | `construct example portrait`, `planes`, `eyeModel: "sphere"` | `headItem.parse` and `headSurface` in `head.ts`. Use the returned `globes` and `planes`. |
| Gaze and closure | `draw.sh eyes NEW_FOLDER [plan.json [actor-id]]` | `orbitModel` and `browPath` in `orbital.ts`. The [eye helper](#draw-a-turn-and-a-blink) exports SVG and measured vertices. |
| Arm, spine, neck or planted leg | `construct example reach`, `physique`, `neck`, `raise`, `plant` | `figureItem.parse` and `figurePose` in `pose.ts`. Inspect `joints`, `limbs`, `girdle` and `cervical`. For camera-plane wrist goals use `solveLimb` and `inspectLimb` in `src/characters/limb.ts`. |
| Finger closure or foot support | `construct example pinch` or `construct example load` | `handSkeleton` and `footSkeleton` in `extremities.ts`. Use the joints and pads returned by the parsed style. |
| Hanging fabric | `construct example fold-cylinder`, `fold-u` or `fold-cape` | `clothSurface` in `drape.ts`. Check both sides of the hem and bind the support to the body. |

## Draw a turn and a blink

```bash
D="$HOME/.codex/skills/svg-agent-draw/draw.sh"
"$D" eyes eye-study
"$D" construct example portrait > face.json
"$D" eyes actor-study face.json artist
"$D" construct draw face.json --azimuth -45 --elevation 0 --step feature-map --out face-guide
```

The helper needs the same Node dependencies as the drawer. It accepts one raw head, a single head or figure plan, or an actor ID within a plan. It turns the camera through four angles. It uses the plan's gaze vector and overrides closure for the demonstration. The rows in `eyes.png` show the open eye, globe construction, partial closure and full closure. Read `eyes.json` for the 3D rim points and projected pigment. `eyes.svg` contains the finished paths. The isolated study clips the far eye to the projected bridge. It omits hair and cheek geometry. Use a full head view to check occlusion.

Use the engine's rendered head directly when it fits. For a custom vector face, the same helper exports a drawing function. Run with the checkout's `tsx` loader. Set `SVG_AGENT_DIR` for a checkout outside `~/Code/SVG-Agent`.

```js
const {eyePair} = await import(process.env.HOME + '/.codex/skills/svg-agent-draw/scripts/orbits.mjs')
const eyes = eyePair({planes:{},gaze:[-.35,.2],blink:0,expressive:.9},
  {id:'actor12',yaw:42,unit:80,measure:'vertices'})
console.log(eyes.svg, eyes.reports.right.maxRadialError)
```

Use a unique ID per exposure. The returned group has its origin at the head center and positive Y down. `unit` is one head height. Positive yaw faces screen right. The helper uses orthographic projection. For a perspective shot or a pitched head use the full engine camera. Pass a head-local 3D `target` in the options for converged gaze. `wire:true` displays the globe and projected axes. Use the same pose for ink and wire. The helper projects cross sections from `noseModel` in `nasal.ts` and clips the far eye when the bridge moves in front of the globe. Inspect the returned `bridge` contour through the turn. To match extra occlusion from the full head, set `farAperture` in drawing units or hide a fully occluded eye with `showFar:false`. Check where the nasal contour interrupts the lid.

The iris and pupil follow sections of a sphere. Their apparent widths change with the angle of sight. The radius stays fixed during a blink. Verify radial error, projected axis ratio and a zero rim gap at closure. Check the actual printed frame for stray whites, crossed brows, missing pupils and an unintended gaze. Inspect a full turn at the shot scale. A new flat oval pasted over a projected pupil loses the construction.
