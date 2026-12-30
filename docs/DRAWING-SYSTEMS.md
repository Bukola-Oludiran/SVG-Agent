# Drawing systems in SVG Agent

Use one editable drawing plan to work from gesture, axes and sections to visible contours. A change to the camera, proportions or purpose regenerates the drawing and its measurements. The construction engine runs locally without a provider key.

The [method index](DRAWING-METHODS.md) connects 281 methods to 152 studies, with PDF and print page numbers for the supplied editions of Michael Hampton’s *Figure Drawing*, Scott Robertson and Thomas Bertling’s *How to Draw*, Stan Lee and John Buscema’s *How to Draw Comics the Marvel Way*, and Michael D. Mattesi’s *Force: Dynamic Life Drawing for Animators*. The directions and worked examples are original. Use the source books for their full demonstrations. Each method has a drawing action, a check and a correction. The support label distinguishes an engine operation from an approximation, a practice exercise or a visual decision.

## Study gesture and support

For measured poses across body types, use [the MakeHuman drawing study](../examples/life/README.md) and [the artist’s guide](../skills/svg-agent-draw/references/life.md). The `construct life` command draws 64 gestures, accepts new cue files and replays the studio’s editable recipes. Try `node --import tsx cli.ts construct life oru --pose run01 --view 3 --compare --out STRIDE`. Pick another build with `--body` or move a contact with `--move`.

To compare arm and leg proportions in a fixed action, use the optional [MPFB joint study](../examples/force/README.md#compare-an-mpfb-rest-rig). Set `segments.forearmShare` and `segments.shinShare` on one figure. These values affect the joint locations. The existing `physique` controls set the cross sections.

Use the [natural pose guide](../skills/svg-agent-draw/references/force.md) to compare an action with its support. Use [the 39 exercises and the contour experiment](../examples/force/README.md) to build the offline studio. The six illustration passes use the same projected figure. The native plan preserves the editable volumes and existing costume controls.

```bash
node --import tsx cli.ts construct learn "Force p25"
node --import tsx cli.ts construct draw sprint --step rhythm --out RHYTHM
node --import tsx cli.ts construct force oru-ready --beat lean --pip --out LEAN
node --import tsx cli.ts construct force ama --frame 63 --side left --out RELEASE
node --import tsx cli.ts construct force ama --sequence listen --frame 39 --out HEAR
node --import tsx cli.ts construct draw ama --perform '{"force":{"beat":"sit"},"finish":{"mode":"line"}}' --out SEAT
```

Use `construct schema performance` for the accepted fields. A free upright figure can wait, listen, sit, touch, lean and push. Compare an existing pose with `--step rhythm` before replacing its contacts. The static load estimate assumes level supports. Check the seat or palm against the actual surface in the final drawing.

## Run a drawing

Use an SVG Agent checkout with its project dependencies installed. Run the commands below from that checkout. The installed equivalent is `"$HOME/.codex/skills/svg-agent-draw/draw.sh" construct`. Set `SVG_AGENT_DIR` to point the installed wrapper at another compatible checkout.

```bash
node --import tsx cli.ts construct learn "my wrist looks huge"
node --import tsx cli.ts construct diagnose run --actor oru
node --import tsx cli.ts construct list H69
node --import tsx cli.ts construct lesson counterpose
node --import tsx cli.ts construct examples
node --import tsx cli.ts construct draw run --out out/run
node --import tsx cli.ts construct draw out/run/plan.json --layers ink --out out/run-ink
node --import tsx cli.ts construct inspect out/run/plan.json
```

The drawing command writes seven files. Use a new output folder for each revision. Pass `--replace` to update an existing export. Choose a different folder if that would overwrite the input plan.

| File | Purpose |
| --- | --- |
| `plan.json` | Editable parts, camera, attachments, passes and checks |
| `source.xml` | Resolved MoonXML with a native Study node |
| `out.svg` | Path artwork for this view |
| `ir.json` | Editable expanded vector tree for this view |
| `report.json` | Measurements, method suggestions, warnings and visible group IDs |
| `out.png` and `thumb.png` | Full-size proof and 256 px thumbnail |

Use `construct example run` to print a full starting plan. Use `construct exercise spiral-fold` to print a lesson-specific one. Use `--lesson` with `draw` or `inspect` to select a method ID directly. Add `--json` to a list, search or lesson request for structured output. `construct help` lists the options.

## Build a new object

The following is a complete plan. Save it as `marker.json`. The X coordinate of each section is a station. Y gives bottom and top. Z gives half-width from the section center. Each point on the graphic is a station and a distance around the section.

```json
{
  "size": 1200,
  "camera": {"azimuth": 31, "elevation": 17, "distance": 8.1, "target": [0,0,0]},
  "layers": ["values", "ink"],
  "light": {"mode": "flat"},
  "items": [{
    "type": "loft", "id": "tube", "color": "#206a7b",
    "sections": [
      {"x": -2, "low": -1, "high": 1, "halfWidth": 1},
      {"x": 2, "low": -1, "high": 1, "halfWidth": 1}
    ],
    "details": [{
      "id": "flag", "mode": "wrap", "fill": "#ffbd3e", "pen": "line",
      "points": [[-1,-0.6],[0,0.68],[1,-0.6],[0,-0.15]]
    }]
  }],
  "checks": [{
    "id": "length", "kind": "distance", "from": "tube/station-0",
    "to": "tube/station-1", "min": 4, "max": 4
  }]
}
```

1. Run `node --import tsx cli.ts construct draw marker.json --out out/marker`.
2. Verify that `length` is 4 in the report.
3. Change `mode` to `project` in the graphic.
4. Export to another folder.
5. Compare the height and curve of the mark. The second coordinate now specifies Y. The graphic stays on the visible facets of the body.

Use `dispatch` for a worked version with a stitched handle, revolved caps, two emblems and separate mounting checks.

## Edit a study without repeating it

A short plan can name a study and change only the necessary controls.

```json
{
  "example": "run",
  "set": {"size": 1600, "light": {"mode": "flat"}},
  "items": {"oru": {"rightArm": {"pronation": 62}, "face": {"blink": 0.18}}}
}
```

`set` edits page settings. `items` maps existing IDs to field edits. `add` appends new items. Arrays replace the complete prior array. A null field removes an authored setting. A null item removes that part. Keep IDs and types stable. Update references when removing a part. Missing pins or invalid geometry stop the revision. A saved Study contains its resolved plan, so a later change to the example leaves that artwork alone.

Use `--edit` to apply the same edit syntax to a named example or file.

```bash
node --import tsx cli.ts construct draw run --edit '{"items":{"oru":{"face":{"blink":0.18}}}}' --out out/blink
node --import tsx cli.ts construct draw relay --actor pilot --expression wonder --out out/wonder
node --import tsx cli.ts construct draw dispatch --sheet turn --out out/tube-views
node --import tsx cli.ts construct draw carry --out out/delivery
node --import tsx cli.ts construct draw bell --compare grips --out out/bell-sizes
```

## Place and inspect the drawing

X points right, Y up and Z toward the viewer at zero turn. The page runs from −1 to +1 in each direction. A drawing unit on the page is half the export width in pixels. World lengths use the scale chosen for the scene. Figure construction uses head lengths before the item scale. Left and right are the actor’s sides.

Set `at`, `rotate` and `scale` in the parent frame. The rotation vector is yaw about Y, pitch about X and roll about Z in degrees. A point first receives roll, then pitch, then yaw. A surface `turn` is a fraction of one revolution. On a section it starts at +Z and runs toward +Y. Sheet variation `turn` is a camera angle in degrees.

| Task | Controls | Check |
| --- | --- | --- |
| Perspective | `--azimuth`, `--elevation`, `--roll`, `--distance`, `--fov` | Establish the target and horizon. Keep important volumes in the intended cone of vision. |
| Parallel measurement | `--projection orthographic --span 9` | Equal lengths parallel to the page keep their scale at different depths. |
| Wide sketch | `--projection curvilinear` | Sampled equidistant arcs approximate the view. Use a rectilinear camera to measure conics. |
| Tame perspective | `--longer 2` | Compare the same target plane and pose. The engine doubles eye distance and adjusts the angle of view. |
| Automatic crop | `--fit` | Fit spatial geometry. Retain a deliberate close-up by leaving the crop alone. |
| Oblique suggestion | `--stage` with an optional figure ID | The trained rule ranks views for one independent figure. Review other actors and props in the chosen frame. |
| Reference camera | `--match` with an optional underlay ID | Fit the marked lines on a separate underlay. Check an independent line and the intended crop. |
| Aligned drawing | `--sheet draft` | Top, oblique, elevation and end views share a scale. Add `sheet.pins` to measure transfer error. |
| Turnaround | `--sheet turn` | Four quarter turns share the same scale, elevation and center. |
| Comparison | `--compare turns`, `expressions`, `passes`, `media`, `sweep` or `bodies` | Compare the original and three independent alternatives. Each tile starts with the same drawing. |
| Return to the camera | `--sheet single` | Adjust distance and focal angle in a single view. |

For a custom comparison, use `sheet.kind` equal to `compare`. Supply three `choices`. Give each a unique name other than `original`. Set optional edits to `items`, `turn`, `medium`, `layers`, `mode` or `weight`. The changes for each selected pin give world distance in `units` and distance between projections in `px` at the sheet scale. The report uses the primary view for the main controls. Inspect `sheet.views` for the other projections, named checks and visible groups.

### Diagnose an apparent skew

Compare the two lenses before changing the pose. The following commands read the first drawing of Oru from the correction study.

```bash
start=examples/construction/corrections/stride.json
node --import tsx cli.ts construct diagnose "$start"
node --import tsx cli.ts construct diagnose "$start" --actor oru --longer 2 --json
node --import tsx cli.ts construct draw "$start" --longer 2 --out out/distance
```

`diagnose` projects the same points twice and leaves the plan alone. The default trial doubles camera distance. Use one perspective view. Orthographic and curvilinear cameras only report the current readings. If a trial would exceed a lens limit, the result explains why. Add `--sheet single` to use the base plan of a sheet. The test locates joint centers even when another part hides them. It cannot predict which contours or pupils will remain visible. Inspect the redrawn view before keeping it.

In Drawing Lab open **Checks**. Select **Compare lens distances** under the subject. Read the predicted changes. Use **Try this lens** for the second drawing. Use **Undo** to restore the first view.

Start with a line drawing. Compare centerlines through the skull, rib cage and pelvis. The goal is a clear action, with the intended tilt and foreshortening. A perfectly level eye line or equal limb lengths on the page are unnecessary.

1. Read `report.controls.oru.alignment` for `run`. The shoulder and hip records include projected length in pixels, tilt in degrees and the fraction of the anatomical axis perpendicular to the view ray. A fraction near zero indicates stacked landmarks.
2. Inspect the wrist and ankle magnification ratios. These compare equal small marks at the respective depths. They exclude differences from shape and rotation. An orthographic camera always gives a ratio of one.
3. Try a longer lens with the pose fixed. A persistent overlap calls for a change in staging, rib cage turn or limb placement. Check the character from the opposite side before changing limb lengths.
4. Inspect the eye corners, gaze target and the remaining pupil area. A head turn can hide the far eye. Confirm that this supports the action.
5. Check the sole against a bounded support. An accurate height can still put the foot outside the platform.

Run `node --import tsx examples/construction/corrections/stride.mts out/stride` to reproduce the three-way comparison. At 1600 px, doubling lens distance in the first pose reduces the difference in wrist magnification from about 29% to 13%. The shoulders still nearly coincide. The revised pose and camera give a 3.5% difference with about 233 px between the shoulder centers. These measurements diagnose this drawing only.

### Work through the passes

Use `--layers gesture,landmarks,forms` for the first pass. Add `anatomy` where it explains the pose. Filter an item’s construction with `guides` and optional `layers`, `marks` and `repeat`. Inspect `--layers ink` before filling the silhouettes. For local color use `--layers values,ink` with `light.mode` set to `flat`. The `planes` and `model` modes provide optional shading studies. Set a floor only when a cast shadow is wanted. Use `--medium`, `--weight`, `--paper` and `--ink` to test mark choices.

The depth pass clips against actual geometry. It retains the colored paths first, then the visible line work. One object can contribute to multiple drawing groups. Read `report.groups[itemId]` for the visible IDs in each pass and `report.unrepresented` for absent subjects. View changes can expose different contours. Retain the plan for redraws, the SVG for the selected view, and explicit replacement drawings for animated changes of silhouette.


### Build the action and finish

Choose a rough, then test the same pose in successive drawing steps. The camera, the gesture and the ink can change independently. `--stage` chooses a camera. `--step` chooses a drawing pass. `--action` compares poses. A specific `--take` applies to the same action and strength.

```bash
node --import tsx cli.ts construct list M87
node --import tsx cli.ts construct draw thrust --action drive --strength 0.72 --step depth --out out/attack
node --import tsx cli.ts construct draw out/attack/plan.json --step contour --out out/action-ink
node --import tsx cli.ts construct draw rebound --step finish --out out/print
node --import tsx cli.ts construct draw key-flight --step contour --out out/flight
node --import tsx cli.ts construct surfaces key-flight --item oru --at 0,0
```

Use `drive`, `recoil` or `brace`. Inspect `action.alternatives` and `action.skipped` in the report. The selector compares short axes, separations, visibility and the action. Tests for wrist targets, hand contacts, support and existing checks can rule out an otherwise strong rough. `--carry-wrist` can move a free gesture target with its shoulder. Keep any contact point pinned. Inspect the near and far hands and feet after the edit.

Use `sweep`, `stick`, `blocks` and `depth` before `through` or `clean`. Try `silhouette` for a single outside shape. Use `contour` for plain ink and `shadow` or `finish` for grouped blacks. `--spot` accepts the cut, material, line, feather, tone overrides and light direction. Use `--trace` and `schema trace` for strokes attached to a named surface. The control points use the same page space as `surfaces --at`. The plan stores triangle addresses. Recheck them after changing geometry. See [action and ink](../skills/svg-agent-draw/references/action-and-ink.md).

### Apply the six character drawing lessons

The [drawing guide](../skills/svg-agent-draw/references/six-lessons.md) describes the controls and what to look for. The [training notes](../examples/construction/performance/README.md) give the sample splits, limitations and replay commands. The original light and ink commands still read existing plans.

```bash
node --import tsx cli.ts construct learn 'Pepper & Carrot line weights and shadows'
node --import tsx cli.ts construct schema performance
node --import tsx cli.ts construct draw sixth-bell --out out/bell
node --import tsx cli.ts construct draw oru-ready --perform '{"action":{"beat":"sprint"},"acting":{"emotion":"alarm"},"finish":{"mode":"line"}}' --out out/run
node --import tsx cli.ts construct draw out/run/plan.json --perform '{"finish":{"mode":"both","key":[0.61,0.86,0.86]}}' --out out/run-light
```

Pass one `performance` object to `performDrawing` or use its JSON string in `drawing_method` with `prepare` or `measure`. Check `report.performance` for operations, points to inspect and alternative views. A saved plan includes the resulting camera, pose, pen and light. It opens without running SkillOpt. At small sizes, try `finishDrawing(plan, {mode:'both', recipe:strongCast})` to separate a cast shadow from a turning plane. Keep the ordinary `tonePolicy` for softer edges at the same light direction.

### Turn a head and test its profile

```bash
node --import tsx cli.ts construct draw oru-head --head-view three-quarter --step feature-map --out out/head
node --import tsx cli.ts construct draw oru-profile --head-view right-profile --step skull-map --out out/rear-arc
node --import tsx cli.ts construct draw oru-mouth --step dental-arch --out out/teeth
node --import tsx cli.ts construct draw oru-ear --step ear-map --out out/ear
node --import tsx cli.ts construct sections oru-head
```

Use `planes: {}` on a head or `face.planes` on a figure to enable the volume construction. Pair it with `eyeModel: "sphere"`. Set `faceDetail: "portrait"` for close work on a whole figure. Compare `head-block`, `profile-map`, `face-map`, `feature-map`, `skull-map`, `ear-map`, `jaw-map`, `mouth-core`, `dental-arch` and `mouth-map`. Use `neck-map` for the skull seat. Use `--head-view` for a measured local camera. A turn around an actor in the scene can give an oblique view of its head even if the body faces sideways.

Read [head construction](../skills/svg-agent-draw/references/head-construction.md) for the lower cranial quadrant, hinge, lower jaw, two horseshoe arches, muzzle, ear cup and lids. Inspect `jaw-motion`, `nose-chin` and the ruler for the chosen step. `construct sections` checks the mesh against the specified profiles. It does not judge the drawing against an artist.

### Move the shoulder on the torso

```bash
node --import tsx cli.ts construct draw raised-arm --step shoulder-map --out out/high
node --import tsx cli.ts construct draw arm-forward --step shoulder-map --out out/forward
node --import tsx cli.ts construct draw overhead --step contour --out out/over
node --import tsx examples/construction/figure/verify-motion.mts
```

Choose `physique.template` from `neutral`, `male` or `female`. Each starts an editable adult build. The independent proportions can override the starting ratios. `neck`, `face.planes`, `physique` or an explicit `raise` activates the moving girdle. `leftArm.raise` and `rightArm.raise` take `elevation` from 0° down to 180° overhead, and `plane` from the side at 0° to the front at 90°. The plane accepts −90° through 135°. If `reach` is present the solved upper arm determines the shoulder motion.

The clavicle pivots at its medial end. The upper and lower parts of the blade follow the back. A rotating elbow frame carries the forearm through horizontal. Separate chest and back folds enclose a hollow. A fitted drape can carry the sleeve through this region. The `shoulder-map` report includes `left-blade-section` and `right-blade-section`. Check the radial clearances against the skin and the ribs, together with the complete outline. For an additional check, `verify-motion.mts` tests named points against the actual mesh triangles.

Further steps are `figure-map`, `torso-map`, `pelvis-map`, `arm-map`, `hand-map`, `leg-map`, `foot-map` and `support-map`. Use `handDetail: "full"` on the selected arm to keep individual finger construction when needed. The hand and foot steps accept standalone parts. See [figure construction](../skills/svg-agent-draw/references/figure-construction.md).

## Choose a construction

Run `construct schema items` to list the item types, layers and media. Request `construct schema figure` for one type or `construct schema` for the full plan. The same command accepts `guides`, `sheet` or `checks`. IDs use lowercase letters, digits and hyphens and start with a letter. Page operations and spatial objects can share a single drawing. A multi-view sheet needs spatial items.

| Group | Types | Useful study |
| --- | --- | --- |
| Figure | `figure`, `head`, `hand`, `foot`, `drape` | `run`, `watchmaker`, `compass`, `sleeve`, `bell`, `carry` |
| Practice and viewpoint | `drill`, `sight`, `grid`, `divide`, `measure`, `brewer`, `underlay` | `wheel` and the exercises for `station`, `odd-divisions`, `photo` |
| Transfer and rotation | `square`, `transfer`, `mirror`, `hinge`, `circle`, `spiral` | `cube`, `spiral` and the exercise for `box-transfer` |
| Forms and sections | `solid`, `stroke`, `lathe`, `loft`, `orthos`, `patch`, `combine`, `slice`, `fillet` | `dispatch`, `extension`, `edge-blend` |
| Applied design | `site`, `aircraft`, `vehicle` | `arcade`, `quay`, `wing-plans`, `car-plans`, `post-van` |

### Figure, expression and contact

- Set the action in `story` and `phase`. Place skull, rib cage and pelvis first. Use `finish` to switch between masses, planes and figure. Choose a build and head count, then test `hipTilt`, `ribTilt`, `forward`, `twist` and `lean`. Check the projected shoulder and pelvis lines.
- Locate the landmarks. Trace the pull of the muscles with `muscles` set to `rhythm`, `shape` or `volume`. Use `bundles` to select individual groups for the anatomy pass and `muscleView: "through"` to inspect deeper structures. The surface anatomy and balance calculation are drawing aids.
- For a limb, set `reach.target` and `reach.pole` in figure space. The pole chooses the bend plane. The two-link solver retains segment lengths. For a foot choose `plant` with pad `heel`, `ball` or `outer` and its own point and pole. Remove an existing ankle target before using a planted pad. Read the residual and inspect the outside of the knee or elbow.
- Set `touch` goals on a hand for individual fingers. Each goal is a point in the hand frame or a pin and offset on an earlier part. The inverse solver keeps the finger segments fixed. Inspect errors and pass the prop behind the thumb in a second view. `compass` demonstrates a moveable object.
- For clothing inspect the tailored hem on `run`. Use `garment: "tunic"`, `tunic.flare` and `tunic.trail` for the silhouette. Use a separate `drape` with `bind` to attach fabric to a figure. Use the figure’s shoulder, elbow and wrist names in order. The sleeve fits the limb sections and spans tight inside folds. A hip, knee and ankle work the same way. Set `bind.fit` to false for an independent fold study. Combine fold causes as needed. Inspect the cuff and inside edge after a pose change. This construction approximates fabric.
- On a figure set `faceDetail: "portrait"` and edit `face`. On `head` edit the face fields directly. The `head` vector on a figure is its local rotation. Set `eyeModel: "sphere"` to project pigment rings from globe sections. A `lookAt` target selects this automatically. A point is in head coordinates. An object such as `{"pin":"key/origin","offset":[0,0,0]}` uses the named pin frame. Remove `lookAt` for free `gaze`.
- Use `delight`, `wonder`, `doubt`, `resolve`, `relief` or `wink` as a first expression. Adjust the brows, lids and mouth. Compare `left-gaze.error` in degrees with `left-exposure.fraction` under the lids and `left-pupil-area.px2` after frame and depth clipping. The latter is available for surface-printed pupils in the ink or value pass. Add `head-` to the field names on a figure. An eye that is closed can omit a reading. The area measures pigment before final line strokes.
- For a six-pose expression sheet, run `node --import tsx examples/construction/expressions.mts out/expressions`. Keep the face design, camera, goggles and attachments fixed as you compare.

### Wrap a hand around a straight handle

1. Open `bell` for a single hand or `carry` for a full figure. Set a wrist target and elbow pole before adjusting the hand on a figure.
2. Set `grasp` to `{"radius":0.084}` on the hand. The range is 0.055 to 0.16 hand lengths. Use one control mode per hand. A cylindrical grasp takes over the finger angles and excludes `touch`.
3. Mount the handle on `grip-axis` with its long axis along local X. One pin unit equals the grip radius. A handle with unit radius then follows every size edit. For a handle of local radius `r`, set its uniform scale to `1/r`. A mount scales all child parts. Use `grip` for a fixed prop in hand units. On a figure add the prefix `left-arm-hand-` or `right-arm-hand-`.
4. Inspect `grasp.pads` for the five signed clearances on the ideal cylinder. The solver uses the skin facets and retains each finger segment length. Check the palm and thumb web in `grasp-seat`.
5. Add a separate `cylinder` check for each pad against the prop. Each test measures a finite cylindrical side. A negative radial clearance indicates penetration. An overhang indicates that the pad extends past an end. A polygonal handle can leave a small gap between stations. Inspect the picture at the working size.
6. Turn the view. Inspect the thumb against the index finger, the wrist against the cuff and the prop against the body. The grip does not simulate load, friction, soft tissue or objects of arbitrary cross-section. The balance estimate excludes carried cargo.

In the lab use **Check** and **Locate** to see the measured section. To test detection, add `"at": [0,0,0.25]` to the rod in `bell`. All five pad checks should fail. Undo the edit before changing the grip size.

### Marks, objects and environments

- A `drill` accepts an attempted polyline. The error readings separate the path, coverage and closure. Draw the same exercise by hand before and after the change. A clean guide alone says little about control of a stylus.
- Use the station, picture-plane, horizon and convergence studies to set a view. Use `underlay` to recover a pinhole view from marked lines. Establish an independent check before copying it. Photo matching assumes appropriate line families and a rectilinear image. Absolute scale and depth still need a known measurement.
- Work in plane coordinates to repeat, subdivide, transfer and rotate. Check the projected center of a circle against the apparent ellipse center. Use `lathe` for a radius/depth profile around local +Z. Use `fillet` for tangent transitions. A `stroke` can describe a spatial curve, a pipe or a closed planar fill.
- Build `loft` or `orthos` from common X stations. `extend.before` and `extend.after` preserve the join tangent and the existing stations. Use `combine` for two projections, `patch` for corresponding rails, and `slice` for a section plane. Use a plane, bore or slot under `cuts` for sampled trimming. Small holes and grazing cuts can require finer sampling. The engine trims the skin and draws its intersection. It does not reconstruct the cut walls of a solid model.
- In `details` use `wrap` for physical travel around the section, and `project` for height on the +Z side. Both take a station for the first coordinate. Set `fill` for a simple painted perimeter. Later filled shapes cover earlier painted edges. `outline: false` removes the contour. If you supply `id`, the report uses `detail-ID` for control points and `detail-ID-area` for the visible footprint before overlapping paint. A wrapped graphic can cross the seam. Limit each signed run to one lap. Check taper and sculpting for stretch.
- Place ground, horizon and scale figures first. An arcade has actual openings. A pier can carry local support points. For an aircraft inspect root and tip sections, hinge roots and control surfaces. Compare a fixed vehicle package before changing wheelbase, overhang, tire radius, steering or travel. The steering envelope bounds the tires over the configured steering sweep and suspension travel. It cannot guarantee mechanical clearance for every body detail.
- A `mount` references an earlier `item` and `pin`. Add `toward` to align local Y with a second pin on that item. The mount inherits placement and scale. A surface socket on a loft gives a point, tangent and outward normal. Inspect `report.controls` for names before attaching anything.


## Save measurable constraints

Use `construct schema checks` for all options. Address each pin as `item/key`. Include `show: true` to draw the witness on the relevant construction pass. Review the `within` flag. A null result means that no tolerance was supplied.

| Check | Measurement |
| --- | --- |
| `distance` | World units, projected pixels or absolute depth gap |
| `ratio` | Length compared with a reference pair in the same space |
| `angle` | Degrees about a named vertex on the page or in space |
| `offset` | Signed world displacement from the first pin toward the second along a normalized axis |
| `support` | Shortest distance from a pin to a bounded parallelogram |
| `cylinder` | Distance to a round side between two ends. Read the signed axial position and radial clearance separately. |

For `cylinder`, set `from` to a pad pin. Set `to` and `end` to the two axis endpoints of the straight part. Set `rim` to a pin on the circular edge. The radius follows the distance of that pin from the axis. For example, the bell tests `hand/index-pad` against `rod/station-0`, `rod/station-1` and `rod/station-0-near`. The cylinder excludes the flat caps.

For `support`, set `from` to the contact point, `to` to one corner and `adjacent` to its two neighboring corners. Check `normalGap`, `inset` and `overhang`. A single point on a shoe or finger does not establish contact for the whole surface. `quay` includes a four-point boot check and a moving gaze target.

## Use Drawing Lab offline

```bash
node --import tsx examples/construction/lab/build.mts out/lab
node --import tsx examples/construction/lab/verify.mts "out/lab/Drawing Lab.html"
```

Open `Drawing Lab.html` in a browser with JavaScript and local workers enabled. The single file contains the engine, examples and method index. Verification uses the project’s Playwright installation and Chromium. Running the finished lab requires neither Playwright nor a server.

Open a study directly by adding a local fragment to the file link. For example, `Drawing Lab.html#study=run&axes=oru` opens the axis guides. For the two earlier views use `#study=run&stride=first&axes=oru` and `#study=run&stride=lens&axes=oru`. The plan in each link starts from the same local study. Use `#study=bell&check=grip-thumb` to locate a contact, `#study=bell&compare=grips` to compare four sizes or `#method=counterpose` to open a method. Only names in the embedded catalog can select a plan. Open the link in a new tab to keep work in another tab.

1. Select a study or a method.
2. Set the camera in Controls. Drag the art to orbit a spatial drawing.
3. Inspect Structure. Switch to Ink and then Flat color. Use Light only for a lighting exercise.
4. Open Checks. Use Show axes or a named point to inspect a relationship. The temporary overlay stays outside the exported drawing.
5. Edit the plan for exact control. Apply the change and check for warnings. Use Undo if needed.
6. Export the plan before leaving the page. Reopen it with Open plan. Export SVG or MoonXML for downstream work.

For stroke practice, trace the reference guide and check the deviation. For camera matching, choose a picture from the computer and identify two line families. Inspect an additional line. The picture stays local and is excluded from the exported drawing. Store the estimated view and apply it to another spatial study.

### Build the two focused viewers

```bash
node --import tsx examples/construction/figure/build.mts out/lab
node --import tsx examples/construction/figure/verify.mts "out/lab/Figure Studio.html" out/check-figure
D=examples/construction/direction
node --import tsx "$D/render.mts" out/heads
node --import tsx "$D/plates.mts" out/heads out/lab/Studies
node --import tsx "$D/core-plate.mts" out/lab/Studies
for name in slant skull hinge
do
  node --import tsx "$D/$name-plate.mts" out/heads out/lab/Studies
done
node --import tsx "$D/build.mts" out/heads out/lab
node --import tsx examples/construction/direction/verify.mts "out/lab/Oru.html" out/check-head
```

In Figure Studio, choose **Ribs**, **Shoulder** and **Armpit** in turn. Drag to change the viewing angle. The top cut follows the blade tip while the torso turns. **Save SVG** includes the current crop and guides. **Save plan** retains the full actor and camera. Place Drawing Lab in the same folder to use the link in the viewer. Its **Open plan** command accepts the downloaded file.

The Oru viewer contains a set of rendered turns and interactive drawings of facial sections. It uses saved poses. The full Drawing Lab reconstructs the scene for further edits. See [reproduction notes](../examples/construction/training/README.md) for the complete build sequence and the tests.

## Use the agent and the library

In the dedicated illustration agent, commit the composition first. Use `drawing_method` to inspect and customize construction plans. Use one Study for mutually occluding geometry when it belongs to one committed element. Independent elements composite in parent order.

| Action | Input and result |
| --- | --- |
| `find` or `lesson` | A phrase or ID in `query`. Returns proposals or the complete method and exercise. |
| `examples` or `example` | List studies or retrieve one full example by name. |
| `schema` | Use `items` for an inventory, or give a type or `checks`, `guides` or `sheet`. |
| `outline` | An example name or an existing Study `elementId`. Use `control` to select an item ID. |
| `prepare` | An ID and a JSON string in `plan`. Optional framing can preserve, fit, match or stage. Returns a Study tag and readings. |
| `diagnose` | An example name in `query` or a current Study `elementId`. Use `control` for one head or figure ID. Compares both camera distances without editing. |
| `surfaces` | Query a study or supply a committed element and optional `at` coordinates. Read the mesh IDs, bounds and surface hits. |
| `measure` | An existing Study ID, optional JSON `changes` and an optional `item/key` in `control`. Computes a preview without committing. |

For `prepare` or `measure`, `pose` accepts a JSON action request. `step` selects a drawing step. `head` accepts a JSON head study request and `sections` requests profile readings. Use `trace` for a JSON brush stroke or array. Inspect the returned plan and the bound strokes.

Use `author_design` to insert the Study with the exact committed ID. Set the document background independently. Preview the edit with `measure` and use the same serialized changes in the `editStudy` operation of `patch_design`. A failed edit leaves the original drawing in place. Measurements apply before any parent transforms. Render again and inspect the composition.

```ts
import { SvgAgent, construction, studySource, type StudyRecipe } from './src/index.ts'

const input: StudyRecipe = {
  example: 'run',
  items: { oru: { face: { blink: 0.18 } } }
}
const agent = new SvgAgent()
const { svg, report } = agent.construct(input)
const { xml } = studySource(input, 'runner')
const next = construction.editPlan(construction.expandRecipe(input), {
  set: { layers: ['ink'] }
})
const second = agent.construct(next)
console.log(report.controls.oru?.alignment, svg.length, xml.length, second.svg.length)
```

`construction.findDrawingMethods` applies the live lookup. It removes possessive suffixes and prioritizes methods for five measurement concerns. These are shoulder or hip overlap, limb magnification, eye overlap, sole contact and finger contact. An explicit lesson ID, numbered fold or PDF page retains its direct lookup. The original `construction.searchLessons` function runs the frozen ranking experiment. Its score excludes the extra live rules.

`construction.diagnoseProjection(report, size, factor, subject)` tests the projected landmarks in an existing report. Use the plan’s original pixel width and a factor greater than one. Omit the subject for all heads and figures in the same view.

`construction.prepareDrawing` builds geometry and pins. Use `constructDrawing` or `SvgAgent.construct` to run visibility, measure printed areas and produce a report with review cues. Use `studySource` for the native editable document and `planSchema` for the schema. The public entry point also exports `constructionOperations`.

## Limits and verification

- Use a maximum of 128 scene items and 64 checks. A compact Study recipe accepts 131,072 characters. The CLI plan file limit is 1 MiB. The image size is 64 to 4096 pixels per side. Increase detail selectively. There are separate limits for projected triangles, paths, intersections and fragmented fills.
- A normal drawing allows 85,000 projected triangles. A drawing that includes a figure with `faceDetail: "portrait"` and `face.planes` can use up to 128,000. This limit applies to the whole drawing. Large views use a spatial index and retain the visibility check budget. The additional allowance fits the 126,310 triangles in `key-flight`.
- Use the evidence to find questionable construction. A numerical check cannot certify style, accurate anatomy, likeness or storytelling. The camera ranking covers synthetic single-figure poses. The separate method search uses labeled requests. See the [SkillOpt experiments](../examples/construction/training/README.md).
- The native artwork consists of editable vector paths. A Study redraw is a new projection. The construction model has no automatic temporal correspondence between hidden and newly exposed contours.
- Run `node --import tsx examples/construction/corrections/contact.mts` for a sweep of both hands, two levels of detail, 43 radii, four palm shapes and four nail turns. The same command inspects 13 elbow bends in six views on each side. It excludes the view through each open cuff when measuring exposed skin.
- Run `npm run typecheck` and `npm test -- test/construction-*.test.ts` for source and construction checks. Run `node --import tsx examples/construction/index-methods.mts` to regenerate the page map from the live index. Pass a directory to also write `Methods.json` there.
