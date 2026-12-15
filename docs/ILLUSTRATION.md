# Illustration tools

## M57 · Check a drawing

Run this from the repository with dependencies installed. Use a separate output directory for each review.

```sh
node --import tsx cli.ts illustration review drawing.svg --width 960 --out review
```

Open `review/index.html` for color, outline, flat color, grayscale and lighting plates. Set optional crops in viewBox units, for example `--focus "390,250,410,320;90,350,320,330"` for the face and hand in Solar Tide. The outline plate traces every shape. Flat color uses the first stop of each fill gradient. Give shadow groups IDs starting with `shadow-` and highlight groups IDs starting with `shine-`, `highlight-` or `glint-` for separated lighting plates.

`review.json` lists advisory findings in viewBox coordinates. Review checks the static project SVG subset. Broken references and unsafe SVG fail validation. It looks for empty clips, crossings within individual flattened contours, gaps under one output pixel at open ends, and strokes under half a pixel. Clipping, occlusion and intended overlaps can make a finding harmless. Relative paths and unsupported commands get an unchecked-path note. A truncated report means the comparison or finding budget was reached. No semantic anatomy or lighting judgments are inferred.

Small transform scales below 0.1 retain significant digits through MoonXML and SVG. Larger scales use the existing four-decimal SVG format for compatibility. A 1200-unit square can use `scale="0.0016666666666666668 -0.0016666666666666668"` directly without a second correction group.

## M58 · Draw a pressure stroke

Use the centerline for the gesture. Set width in local drawing units. See [the eye study](../examples/illustration/ink.xml).

```xml
<InkStroke id="upper-lid" brush="anime-ink" width=".055" color="#251537"
           pressure="0 .8 1 .6 0" smoothing=".85">
  <M to="-.6 0"/><C c1="-.38 .45" c2=".34 .46" to=".7 .06"/>
</InkStroke>
```

Choose `anime-ink` for tapered ends, `liner` for uniform pressure, `calligraphy` for a directional nib or `dry-ink` for edge grain. A stroke takes one open M/L/Q/C centerline with 2–128 commands. Pressure uses 2–64 values from zero to one at equal distances along the curve. Smoothing blends linear and eased pressure interpolation. Set `angle` in degrees and `aspect` from .05 to 1 for the nib. Texture ranges from 0 to 1. Use an unsigned 32-bit seed for reproducible grain.

MoonXML and JSON keep the recipe. The compiler samples the curve, builds two edges, joins the caps and unions overlaps. SVG export keeps the shape ID on a filled path. Edit the source recipe to change pressure later.

## M59 · Place editable details

[The detailed eye](../examples/illustration/details.xml) uses all nine presets. Compare it with [the ink study](../examples/illustration/ink.xml). With the drawing skill installed, use the current checkout to render either example.

```sh
SVG_AGENT_DIR="$PWD" ~/.codex/skills/svg-agent-draw/draw.sh examples/illustration/details.xml drawing 1200
node --import tsx cli.ts illustration review drawing/out.svg --out proofs
```

For a seam, draw a single centerline. Marks sit at equal distances along the line. The angle follows the tangent. Add an angle in degrees to rotate each mark relative to the tangent.

```xml
<DetailBrush id="seam" preset="stitching" size=".05" count="16" color="#903457" variation=".12">
  <M to="-.7 0"/><Q c="0 -.4" to=".7 .1"/>
</DetailBrush>
```

For a patch, add a named ClipPath to Defs. Use a simple circle, ellipse, rectangle, polygon or single closed path. The generator samples the interior and clips the final marks at the boundary. A region and a centerline are mutually exclusive.

```xml
<Defs><ClipPath id="cheek"><Ellipse center=".4 -.2" rx=".2" ry=".1"/></ClipPath></Defs>
<Root>
  <DetailBrush id="spots" preset="freckles" size=".013" region="cheek" count="24" density=".75"
               seed="42" variation=".65" color="#b65340"/>
</Root>
```

- Choose `blush-hatching`, `freckles`, `eyelashes`, `stitching`, `hair-strands`, `metal-glints`, `glitter`, `embroidery` or `beads`.
- Set a unique brush ID and positive size in local units. Use 1–256 marks per brush and at most 4,096 per drawing. Count defaults to 24. Density multiplies count, rounded to the nearest integer with a minimum of one.
- Set variation from 0 to 1 to control scale and rotation. The unsigned 32-bit seed defaults to a hash of the ID. Keep the region shape and seed fixed to repeat the scatter. For animation, move the completed group so the distribution stays fixed.
- Each mark has an explicit fill and stable ID such as `spots-mark-1`. Edit the compiled SVG with the project tools for individual adjustments. Recompiling the recipe regenerates those marks.

## M60 · Facial features

Build [the face study](../examples/illustration/face.xml) from the repository root.

```sh
node --import tsx cli.ts illustration build examples/illustration/face.xml --out face-study
```

Open `out.png` for review. Use `out.svg` for editing and `source.json` for regeneration. The design tags use normal MoonXML transforms. Assign each a unique ID starting with a letter. The eye, brow and mouth span two local units. Translate and scale each socket independently. Choose six-digit hex colors.

- Eye accepts openness (0–1), gaze (two signed fractions), tilt, curvature, irisColor, irisSize, pupilShape (round, slit, diamond), pupilSize, rays, lashes, reflection (studio, soft, none), lightSide and glint. Reverse lightSide on a mirrored eye to keep reflections on the same screen side.
- Set poses to 3–24 to build a bank for M47. Use the socket and drawings in `controls.json` with the view's brow, cheek and motion limits. The aperture closes over an unchanged pupil. Only the seam and lashes remain at full closure. The default single pose uses continuous openness.
- Mouth accepts smile, teeth and openness. With 2–12 poses the controls file lists the exposure targets from closed to fully open. Assign dialogue cues to those drawings. Brow supports tilt, arch and weight. Nose has a turn control. Ear supports skin and shadow. Cheek has blush strength.

The controls file contains bindings for the features in the drawing. A full actor still needs views, a jaw pivot, motion limits and a performance.

## M61 · Procedural hair

Build [the hair study](../examples/illustration/hair.xml) with the same command. Each HairLock takes eight flow coordinates, in order from the root through two cubic handles to the tip. Widths are full diameters sampled at even distances along that flow. End with zero for a sharp tip. Volume multiplies all widths. Use clumps for overlapping locks, scalp for the width of the root line and spread for the fan of tips. Place additional HairLock elements in paint order to compose a hairstyle.

Set rootColor, tipColor, shadow, ink, light, highlight (distance along the flow), gloss, strands and flyaways. Keep seed fixed to preserve the strand pattern. Inspect tight bends at large widths for overlaps.

Set wind to a two-component acceleration in local units per second squared. Tick selects a deterministic instant at 120 Hz, from 0 to 1200. A one-second gust excites the existing M38 solver. Rebuild with different ticks to sample motion. The renderer draws the whole lock along the displaced spine, including its shadows and reflections. The controls file reports local roots, tips, centerline and solver errors. These sampled drawings do not require mesh textures.

## M62 · Anatomy and perspective

Build [the mannequin](../examples/illustration/anatomy.xml) to inspect projected mass, silhouette and landmarks. Set mode to construction, skeleton, volumes or hidden. All four return the same 19 named joints in controls.json. Coordinates are local to the Anatomy group before its outer SVG transform. World coordinates use head units, with Y up and Z away. Each joint also has a projected point, camera depth and apparent size per head unit.

Choose height in drawing units and heads for the figure's head count. Shoulder span, hip width and camera distance use head units. Build controls muscle thickness. Angles use degrees. Yaw rotates the whole figure, twist turns the upper body, lean tilts the spine and headTurn changes the face direction. The camera keeps nominal height fixed when distance changes.

- Left and right always mean the character's sides. At zero yaw the character faces the viewer.
- Arm values give outward spread, forward pitch, elbow bend and elbow swivel. Swivel zero bends toward the viewer. Positive swivel bends outward.
- Leg values give outward stance, forward lift and knee bend. Foot placement follows the leg.

Volumes sort by mean camera depth. Check intersections manually for crossed limbs. These construction guides preserve bone lengths and do not enforce a planted foot.

## M63 · Articulated hands

Build [the hand studies](../examples/illustration/hands.xml) or [the attached pose](../examples/illustration/attached.xml). Use a unique Hand ID for each hand. The illustration build command saves all projected joints and the depth order in controls.json.

- Set side to left or right. Choose open, relaxed, point, grip, fist or touch-headphone. Palm rotation zero faces the viewer. Set palmRotation to 180 to show the back. Pitch changes the view along the fingers. FingerSpread ranges from 0 to 1. Use guides="on" to see joints.
- Override index, middle, ring, little or thumb with three flexion angles in degrees. These control each finger from its base to its tip. The thumb also moves across the palm.
- Set finger and target to position a fingertip pad in the hand's local plane. The bounded solver adjusts spread and flexion while preserving bone lengths. A residual over .004 local units fails the build. This is a projected contact, not a full 3D collision solver.
- Select prop="headphone" for a contact drawing or prop="rail" with pose="grip" for a cylindrical handle. The default grip derives joint bends from tangents to the handle and splits each finger across the prop. Custom angles or explicit targets override that solution for the selected finger. Check edge-on views and overlaps after overrides.
- To attach a hand, set anchor to the ID of an earlier untransformed Anatomy sibling. The binder uses the selected wrist depth and forearm direction. Adjust size (default 1) and wristAngle on the attached hand. Transform their shared parent to move the pair. For a standalone hand use the standard MoonXML translate, rotate and scale attributes.

Rebuild after changing a pose. These tools generate editable vector drawings and binding data. They do not generate dialogue timing or automatically interpolate between different prop grips.

## M64 · Surface construction and cel shading

Build [the surface study](../examples/illustration/surface.xml) with `node --import tsx cli.ts illustration build examples/illustration/surface.xml --out study`. Edit the recipe and rebuild to relight it.

- Set `axis="x1 y1 x2 y2"` along the length of the form. Alternatively, give `anchor` the ID of an earlier untransformed Anatomy sibling and set `startJoint` and `endJoint`. Use a common parent for transforms. Avoid joints that project to the same point.
- Give 2–16 positive `radii` from start to end. Optional `offsets` bend the centerline toward the left normal of the directed axis. Values use document units or head units for a bound surface. The binder interpolates projected scale along the axis.
- Set `key="-1 1 .5"` for light from the upper left and toward the viewer in local space. `relief` changes cross section depth. `cutoff` sets the light threshold. `sheen` controls highlight size and zero disables it. Use `base`, `shade`, `gloss`, `ink` and `lineWidth` for the palette and outline.
- The compiler samples normals on an elliptical surface and traces separate closed shadow and highlight paths inside the silhouette. Inspect the named paint layers in the SVG. Source order controls overlap. This local light model does not cast shadows onto adjacent forms.

## M65 · Garment panels

[The jacket](../examples/illustration/garment.xml) uses six Garment panels. Each takes the same profile, lighting and projection settings as Surface.

- Place a panel along an axis or between two joints. On limb panels, set `bendJoint` to the third landmark in the chain. The hinge defaults to the end for a panel ending at an elbow or knee and to the start otherwise. Use `bendAt="start"` or `bendAt="end"` to override it.
- The world-space bend angle gathers folds toward the hinge and adds a round gusset at the joint. Read `bendDegrees`, `stress` and projected fold endpoints in controls.json. Set `tension` from 0 to 1 and `pull` from −1 to 1. Use `folds` from 0 to 16 and a stable `seed`.
- Set `seams` to one through six lateral positions, from −1 to 1. The center is 0. `hem` sets the fraction of the length covered by the end band. Zero removes it. `trim` colors piping and hem.
- Rebuild after changing the pose. These are drawn folds, with no time-dependent cloth simulation. Arrange panels in drawing order and check foreshortened elbows.

## M66 · Accessories and hand contact

[The accessory sheet](../examples/illustration/accessory.xml) shows the `headset`, `earcup`, `badge` and `pin` presets. Choose a `star`, `bolt` or `orbit` emblem. The `housing`, `metal`, `ink`, `accent` and `lamp` colors are independent. Set `aspect` for the visible disc width and `level` for the illuminated fraction of up to 48 ticks.

On a headset or earcup, set `boom` or `touch` to `left` or `right` in the drawing. Use `off` to hide them. `handAngle` and `handScale` rotate and scale a hand around the index pad. The compiler positions the whole hand with the pad on the earcup control. It does not solve for the elbow or wrist. Use controls.json to read the local port positions, pad and transform. Give the whole accessory a common transform to keep them aligned.

## M67 · Portrait assembly

Build [Nova](../examples/illustration/portrait.xml) with the four new components. The file keeps the jacket, ribbon, long hair and background separate from the head. To start with a head alone, use this example.

```xml
<Document size="1024" background="#fff8e6">
  <Root>
    <Portrait id="nova" scale=".69" turn="16" gaze="-.2 .08"
              poses="7" mouthPoses="6" earcup="left" pin="bolt"/>
  </Root>
</Document>
```

- Use a short unique ID, up to 39 characters. Check `controls.json` for local feature positions in `marks` and component names in `targets`. Each generated eye, mouth stack, hair lock and earcup keeps its own controls.
- Set `turn` from −48 to 48 degrees for a stylized head turn. This projects the facial features on a curved plane and narrows the far eye. The hair cap and accessory sides stay in the drawing frame. L and R indicate screen sides. Place the whole head with `rotate`, `translate` and `scale`.
- Set `eyeSpacing`, `gaze`, `browTilt`, `openness`, `mouthOpen` and `smile`. For animation, `poses` and `mouthPoses` build discrete replacement drawings. Use the target IDs in the exported controls. Animate visibility on the pose groups only.
- Choose `hairstyle="sweep"`, `bob` or `bare`. Set `rootColor`, `tipColor` and `streak`. The long side locks respond to `wind` and `tick`. The fringe stays in place. Choose `earcup` and `pin` separately. Both default to `off`.
- The `key` controls face shading and eye glint direction. Hair gloss, props and cast accents are art directed. Rebuild when changing the head turn, light or design. Inspect extreme expressions for overlaps before animation.

## M68 · Continuous portrait turns

Use [the timeline](../examples/illustration/turn.json) with [Nova](../examples/illustration/portrait.xml). It drives the source geometry before compilation and uses the motion engine's keyframe interpolation. Use the illustration command for component properties. The regular player accepts transform tracks on compiled SVG.

```sh
node --import tsx cli.ts illustration animate examples/illustration/portrait.xml --motion examples/illustration/turn.json --out frames --width 768 --format png
```

- Add `--time 0.87` for one exact seek in seconds. Omit it to bake frames from zero up to the duration, excluding the end. Use `--format svg`, `png` or `both` (default). Each frame has controls in JSON. Use a fresh folder and read the ordered filenames, sample times and warnings in `frames.json`.
- Call `prepareIllustration(source, timeline).seek(seconds)` for a document at any fractional time. This preserves the rest pose. Use `buildDesign` to inspect controls or `compileToSvg` to render the result.
- Give each track an authored component ID and one property. Use increasing keys with `time`, `value` and optional outgoing `ease`. Outside its keys a track holds the nearest value. Use up to 30 seconds and 1–60 fps.
- Portrait supports `turn` from −48 to 48 degrees and `pitch` from −18 to 18 degrees. Positive values look right and up. Rotations change socket widths and landmark heights by depth. The earcup, fringe and pin follow the pose. Check the far eye near the limit of this three-quarter view.
- Key `gazeX`, `gazeY`, `openness`, `mouthOpen`, `smile` and `browTilt` independently. Set `poses="1" mouthPoses="1"` for continuous expressions or keep the banks for stepped changes. Use `tick` for HairLock or Portrait dynamics and `lightX`, `lightY`, `lightZ` for component key directions.

## M69 · Cast shadows between components

[The breeze study](../examples/illustration/breeze.xml) uses `cast="auto"` on the Portrait. Its front hair locks and earcup project onto the face. Use `drawn` (default) for the original painted fringe shadow or `off` to remove it.

```xml
<CastShadow id="chin" caster="nova-face" receiver="collar"
            separation=".079" tint="#401352" strength=".4"/>
```

Use a Surface or Garment ID as the receiver. Choose one to sixteen space-separated caster IDs. A Surface or Garment supplies its base path. A HairLock supplies each clump. You can also name individual closed paths, circles, ellipses or polygons, including generated accessory parts. Use the full silhouette of each named shape. Source clips, masks and stroke widths do not change the projected outline.

The receiver's `key` determines the light direction. Set its third component above .01. `separation` is the depth gap in receiver units. In the receiver frame the offset is `−separation × (keyX, keyY) / keyZ`. Grouped shapes share one opacity. The compiler inserts the editable shadow into the receiver's paint clip. Place the visible caster above the receiver in drawing order. Apply transforms to the objects, not the CastShadow declaration. Read the caster IDs and local offset from controls.json.

These are hard-edged projections onto a plane. They follow rebuilt geometry, including turns and cloth. No global depth buffer or automatic discovery of occluders is involved.

## M70 · Cloth dynamics

Bake [Nova in the wind](../examples/illustration/breeze.xml) using [the four-second timeline](../examples/illustration/breeze.json).

```sh
node --import tsx cli.ts illustration animate examples/illustration/breeze.xml --motion examples/illustration/breeze.json --out breeze --format png --width 960
```

- Use `cloth="drape"` to pin the start edge of a Garment. Use `cloth="sleeve"` to pin both ends. The default `off` preserves the original construction.
- Set `tick` from 0 to 1200. One second equals 120 ticks. For normal playback, key tick 0 at time 0 and tick 480 at time 4. Each seek starts from the authored panel. Keep the panel axes fixed during the simulation. Reposing the body defines a new rest mesh.
- Set `wind` and `gravity` as local x and y acceleration in drawing units per second squared. Each component ranges from −30 to 30. Gravity defaults to `0 -2.4`. Set `gust` to the start time and duration in seconds. Wind ramps up and down across the panel.
- Use `stiffness` from 0 to 1 for shape recovery and resistance to shear and bending. Raise `damping` from 0.1 toward 30 to reduce oscillations. Use `obstacle="x y radius"` for one circular exclusion region. Avoid the pins. The collision test applies to vertices only.
- Each panel has 12 by 4 cells. The solver integrates velocity from the previous positions and projects length, shear and bending constraints at 120 Hz. One displacement field moves the silhouette, paint, clip, folds, trim and any cast shadows. The material shading follows the original panel coordinates.
- Read `cloth.positions` (row major), `pins`, `maxPinDrift` and `maxStrain` in the frame controls. Strain is the largest absolute fractional change of a structural edge at that sample. Inspect extreme gusts for distortion. This planar model does not simulate self-collision or collisions between garments.

During a light sweep the eye reflections now move continuously across the iris. A standalone Eye accepts `glintOffset` from −1 to 1 to override `lightSide`.

## M71 · Artistic reference benchmark

Use [the portrait review](./ART-BENCHMARK.md) to compare a candidate with Solar Tide at the scale of the whole image and of individual features. The offline viewer separates measured values from reviewer judgments. A second study holds one hair lock fixed and compares automatic gloss with individual pressure strokes.

## M72 · Brushes, contour editing and moving paint

[Lantern](../examples/illustration/lantern.xml) uses three ink profiles and four animated fin contours. [Bound ink](../examples/illustration/bound-ink.xml) applies the 14 M71 marks to a hair lock in a gust. Both examples keep the brush centerlines in the XML. Render a frame or a complete sequence from the repository root.

```sh
node --import tsx cli.ts illustration animate examples/illustration/lantern.xml --motion examples/illustration/lantern.json --out lantern --format svg
node --import tsx cli.ts illustration animate examples/illustration/bound-ink.xml --motion examples/illustration/bound-ink.json --out gust --time 0.5 --width 960
```

### Define the mark

Place a `Brushes` library under `Document`. Give each `InkBrush` a unique ID. Reference that profile from as many `InkStroke` elements as you need. Each stroke owns its centerline, width and color. The profile selects the base brush. Local pressure, stops, cap, bias, aspect, angle, smoothing, seed and texture settings override profile values.

```xml
<Document size="800">
  <Brushes>
    <InkBrush id="reed" brush="calligraphy" angle="70" aspect=".35"
      pressure="0 1 .4 0" stops="0 .19 .7 1" bias=".25" cap="flat"/>
  </Brushes>
  <Root>
    <Circle id="disc" center="0 0" r=".7" fill="#182655"/>
    <PaintLayer id="light" target="disc">
      <InkStroke id="flick" profile="reed" width=".13" color="#77faff">
        <M to="-.85 -.3"/><C c1="-.2 .65" c2=".3 -.3" to=".8 .3"/>
      </InkStroke>
    </PaintLayer>
  </Root>
</Document>
```

- `stops` gives the position of each pressure value as a fraction of distance along the stroke. Use 2 to 64 values. Start at 0 and end at 1. Values must increase by at least 0.000001. Omit stops for equal spacing.
- `bias` shifts width toward the left of the drawing direction at +1 and toward the right at −1. The default is 0. The total width stays constant for a smooth nib.
- `cap` can be `round` (default) or `flat`. A pressure of zero at an endpoint produces a tip.

### Edit the source

```sh
node --import tsx cli.ts illustration edit examples/illustration/lantern.xml --target veil --edits examples/illustration/lantern-edit.json --out revised
node --import tsx cli.ts illustration animate revised/source.xml --motion examples/illustration/lantern.json --out revised-loop --format svg
```

The edit command writes `source.xml`, `source.json`, `controls.json`, `out.svg` and `out.png`. Use an authored path or stroke ID. Generated outlines are render output. The library functions `editPath` and `editContour` return edited copies.

Edits run in order. Index 0 is the initial `M`. Each later index refers to a command in the updated contour. Coordinates use local drawing units.

- `{"op":"split","index":1,"t":0.4}` divides a line, quadratic or cubic at curve parameter 0.4. Each split adds one command. A path with `morphTo` also splits its matching pose. Give each path a separate end pose before splitting.
- `{"op":"move","index":1,"to":[0.76,0.5]}` moves the anchor and adjacent handles.
- `{"op":"handle","index":1,"handle":"c2","to":[0.46,0.76],"link":"aligned"}` adjusts a handle. Use `c` on a quadratic and `c1` or `c2` on a cubic. The default `free` moves one handle. Between adjacent cubic segments, `aligned` preserves the opposite handle length and `mirror` matches both lengths.

### Keep marks attached

1. Draw a closed silhouette in `Root`. For a custom morph, put the other pose in a `ClipPath` definition as a single untransformed `Path`. Set `morphTo` on the original path to the definition ID. Match command types, order, starting point and winding in both poses.
2. Give the paint layer an ID and set `target` to the silhouette ID. Place the layer where you want it in the stacking order. For generated hair, target the base path, such as `lock-lock-0-base`.
3. Use `mode="clip"` (default) for a fixed drawing seen through the silhouette. Use `mode="follow"` to deform ink strokes and paths with the silhouette. Groups can contain those marks. Keep paint layers separate.
4. Animate `phase` from 0 to 1 for custom contours. Animate `tick` for simulated hair. Draw the marks at phase or tick 0. Each seek rebuilds from that pose.
5. Check the strongest bend and the two frames around it. Inspect the clip IDs and boundary sample counts in the frame JSON.

Follow uses mean value coordinates on a single closed contour. A line adds one boundary sample and a curve adds 16. The limit is 512 samples including the start. A drawing can evaluate up to 12 million point-to-sample pairs per frame. Keep the contour simple. Folds that cross the boundary or change the number of parts need separate layers. Gradient coordinates and lighting are independent of the mark geometry.

## M73 · Vector nibs and brush sheets

Draw with an editable convex polygon. Use the same centerline for a continuous strand, broken reflections and a dry fabric edge. Strokes without a nib continue to use the original outline algorithm.

### Compare the marks

Run from the repository root. Choose a fresh output folder.

```sh
E=examples/illustration
node --import tsx cli.ts illustration brush-sheet "$E/phase-6/gestures.xml" --out out/m73/sheet
node --import tsx cli.ts illustration build "$E/phase-6/northlight.xml" --width 1600 --out out/m73/compass
node --import tsx cli.ts illustration animate "$E/phase-6/gust.xml" --motion "$E/bound-ink.json" --format svg --out out/m73/gust
```

1. Open `out/m73/sheet/index.html` offline. Choose the turn and select 400%. Pan to the inside of the bend. Toggle the spine and outline.
2. Compare the original with each profile. The pressure plot runs from start to finish and excludes texture and jitter. Download the XML for an editable centerline or the SVG for the expanded outline. `sheet.json` records byte counts, path counts, contour counts and SVG hashes.
3. Open [Northlight](../examples/illustration/phase-6/northlight.xml). Compare the tapered glass highlight, broken brass rim and dry scarf edge. Change `spacing` on `canvas-4` and rebuild.
4. Compare [Gust](../examples/illustration/phase-6/gust.xml) with [M72](../examples/illustration/bound-ink.xml) at the same times. Both use 14 authored centerlines and the same simulation. Inspect the crest around frame 12. The M73 profile library leaves pressure on the individual marks.

A sheet takes 1–12 unique `InkBrush` profiles and 1–12 uniquely named `InkStroke` children directly under `Root`. Use plain, untransformed strokes with a solid hex color. The original panel uses the stroke recipe. Each other panel replaces that recipe with one profile and keeps the ID, centerline, width and color. The sheet isolates these marks from scene effects and backgrounds. See [gestures.xml](../examples/illustration/phase-6/gestures.xml).

### Author a profile

```xml
<Document size="1000">
  <Brushes>
    <InkBrush id="foil" brush="liner" nib="-.52 -.06 .39 -.13 .54 .06 -.31 .125"
      pivot="0 0" orientation="fixed" angle="56"
      pressure="0 1 .42 1 0" stops="0 .18 .45 .7 1"
      spacing="1.68" dry=".48" seed="40" angleJitter="9" sizeJitter=".16"/>
  </Brushes>
  <Root>
    <InkStroke id="reflection" profile="foil" width=".155" color="#bc650e">
      <M to="-.83 -.16"/><C c1="-.22 1.09" c2=".25 -1.09" to=".83 .16"/>
    </InkStroke>
  </Root>
</Document>
```

| Field | Meaning |
| --- | --- |
| `nib` | Supply 3–24 distinct vertices in counterclockwise order with Y up. Give x and y in units of stroke width, each from −2 to 2. The polygon closes automatically. Omit a repeated final point. Concave, crossed, flat and degenerate outlines fail validation. |
| `pivot` | Set the local point that sits on the spine. Default `0 0`. The same coordinate limits apply. |
| `orientation`, `angle` | `fixed` holds the angle in local drawing space. `tangent` adds the path heading. Positive angles turn counterclockwise. Defaults are `fixed` and 0 degrees. |
| `spacing` | Distance between variation samples in multiples of nominal width. Range 0.01–32. Default 0.5. |
| `dry` | Fraction of each spacing interval to leave unpainted at its end. Range 0–0.98. Default 0. Wide tips can bridge short gaps. |
| `sizeJitter`, `angleJitter` | Maximum random size fraction from 0 to 0.95 and angular variation from 0 to 90 degrees. Both default to zero. Give each stroke a stable ID to get independent variation. |
| `pressure`, `aspect`, `texture`, `bias` | Use the base brush for its default pressure curve. The polygon sets the tip and both ends. Local Y scale defaults to 1. Texture and lateral bias default to zero. Omit `cap` for polygon nibs. |

These settings also work directly on `InkStroke`. The compiler samples by rest distance, includes pressure stops and refines turns and pressure changes. It joins successive impressions by convex hull and merges overlaps. Dry intervals interrupt the sweep. The outline stays in the original stroke's paint layer. Use `mode="follow"` to deform the finished marks without resampling them on each new surface.

Keep within 2,048 impressions per stroke and 16,384 per drawing. The compiler checks the sampling plan before allocating swept polygons for each stroke. Increase spacing or simplify the gesture when it reaches the limit. Dense texture costs more to compile and can enlarge an SVG. A brush is a vector tip. Bitmap stamps and fluid simulation remain outside this release.

## M74 · Shape editing

Use [Kestrel](../examples/illustration/phase-6/kestrel.xml) and its [edit recipe](../examples/illustration/phase-6/kestrel.json) to check a cheek, two hair gaps and a sleeve. Run these commands from the repository root. Use a fresh output directory for each command.

```sh
P=examples/illustration/phase-6/kestrel
node --import tsx cli.ts illustration edit "$P.xml" --preview --out out/m74/catalog
node --import tsx cli.ts illustration edit "$P.xml" --recipe "$P.json" --width 1200 --out out/m74/review
node --import tsx cli.ts illustration edit out/m74/review/source.xml --undo out/m74/review/undo.json --out out/m74/undo
cmp "$P.xml" out/m74/undo/source.xml
```

1. Read `catalog/segments.json`. It lists named paths, segment IDs and the SHA-256 revision of the original XML.
2. Open `review/index.html` offline. Hide the collar to inspect the jaw. Switch to **Silhouette** at **112 px** to inspect the two gaps. Show handles to see the changed segments in red.
3. Check the fit error and ID mappings in `review/report.json`. Compare `before.svg` with `out.svg`.
4. Keep `review/source.xml` if you accept the edit. The input stays unchanged.
5. To reverse the edit, use the undo command above. A silent `cmp` confirms an exact match. Keep `undo.json` private if the original XML contains unpublished material.

### Save a recipe

Set `version` to 1. Copy `revision` from the catalog. Supply 1–256 ordered `changes`. Each change names one `target` path and one `edit`. For example, this change pushes the top lock of hair up while holding its root.

```json
{
  "target": "upper",
  "edit": {
    "op": "sculpt", "segment": "s0", "center": [-0.656, 0.396],
    "delta": [0.002, 0.148], "radius": 0.6, "falloff": "smooth",
    "pins": ["s0"], "tolerance": 0.00056
  }
}
```

Use `segment` for a saved ID or `index` for a zero-based command position. Each change sees the result of the preceding change. The catalog counts `M` and `Z`, but `Z` has no editable anchor. Edited paths save one ID per command in the XML `segments` attribute. When a split divides `s1` into `n1` and `s1`, the original endpoint keeps `s1`. An empty mapping means a command was removed. A stale recipe or undo snapshot fails before the command creates the output directory. Inspect the new source and check the targets before updating a recipe.

Optional `hide` lists IDs to hide in the review only. Optional `silhouette` selects rendered paths for solid fills. It defaults to the edited paths. This view isolates outlines and omits masks, clipping and paint effects. Set `--width` from 64 to 4096 pixels (default 1000) to measure fit at the intended display size.

### Choose an operation

Keep coordinates and distances in the path's local space, with positive Y up. Give `tolerance` in document units. The editor accounts for the largest stretch through parent transforms, including reflections.

| Operation | Selection and settings |
| --- | --- |
| `trim` | Select a line, quadratic or cubic in an open subpath. Give a parameter `0 < t < 1`. Set `keep` to `before` or `after` to retain that side of the cut. |
| `extend` | Select the first or last anchor of an open subpath. Set a positive `distance` along its outward tangent. |
| `join` | Select the last anchor of the first of two consecutive open subpaths in one path. Set `maxGap`. Equal endpoints merge. A gap within the limit gets a straight bridge. |
| `smooth` | Select an anchor with two adjacent edges, including a closed seam. Set `strength` from 0 to 1 (default 1). The editor converts adjacent edges to cubics as needed. |
| `simplify` | Select an anchor in a subpath. Set a positive `tolerance`. Endpoints, `pins` and turns at or above `corner` (default 28 degrees) stay in place. |
| `sculpt` | Set `center`, `delta`, a positive `radius` and a positive `tolerance`. Choose `smooth` (default) or `linear` falloff. Use up to 64 `pins` on the selected subpath. |

`deviationPx` excludes deliberate movement. Sculpt measures the error at 15 interior samples per fitted cubic. This is a sampled estimate. Simplify reports a conservative bound from the control points. Check the art at the intended size. For compatible `morphTo` pairs, the editor keeps command layouts in sync. Give a shared end pose a separate copy before changing its topology. If the paths have incompatible layouts or an ambiguous seam, supply a replacement drawing.

The original `move`, `handle` and `split` operations still work. To review an edit array, use `--preview --target ID --edits edits.json --revision HASH`. In TypeScript, `editContour(commands, edits)` and `editPath(doc, target, edits)` use numeric indices. Use `contourIndex(doc)` to list IDs and `editDrawing(doc, changes)` to get a new `doc` and `reports`. The CLI checks saved file revisions. Direct API callers supply the document to edit.

## M75 · Shading and materials

[Study Kestrel under three light angles](../examples/illustration/phase-6/kestrel-light.xml). The source uses the revised M74 contours. Its clipped cheek mesh stays fixed while the warm light, far shadow, dial and sleeve wash respond to the light angle.

```sh
node --import tsx cli.ts illustration shade examples/illustration/phase-6/kestrel-light.xml --angles 36,94,158 --width 1200 --out out/m75
node --import tsx scripts/mesh-study.mts
```

1. Use a new output directory. Open `out/m75/index.html`. Select any plate to see its SVG.
2. Inspect the eye socket, the narrow reflection on the dial and the shoulder seam. Ask a reviewer to name the three materials before showing the source.
3. Compare the grayscale values. Use the highlight plate to inspect named highlight passes in isolation. Hand-painted accents outside those passes stay in the color plate.
4. Read `report.json` for the source revision, settings, blend decisions, mesh cost, renderer, time, peak memory, SVG bytes and shape count. The original input is also available in `source.xml`.
5. Edit `rebound` opacity in a copy. Render to a fresh directory. Check that the dial and sleeve stay unchanged.

### Author passes

```xml
<Document size="900" lightAngle="36">
  <Root>
    <Circle id="pin" center="0 0" r=".4" fill="#171336"/>
    <PaintLayer id="finish" target="pin" mode="clip">
      <Shade id="spark" pass="highlight" space="light" pivot="0 0"
             reference="0" blend="screen" backdrop="#171336" opacity=".95">
        <Ellipse center=".32 0" rx=".03" ry=".09" fill="#ffefb2"/>
      </Shade>
    </PaintLayer>
  </Root>
</Document>
```

Use a unique ID on each `Shade`. Choose `light`, `shadow`, `reflected-light` or `highlight` as the pass. Ordinary shapes, masks and clip paths work inside the group. Group opacity applies once. A `PaintLayer` can clip several passes to the same named silhouette.

- **Material space** is the default. The artwork keeps its local position. This works for painted shadows, seams and ambient bounce. Mesh colors do not automatically deform with animated surfaces.
- **Light space** rotates the contents about a local `pivot`. Set `reference` to the direction of the drawn light in local degrees. The document's `lightAngle` uses positive Y up and counterclockwise degrees from the right. The compiler accounts for mirrored parents and nonuniform scale. Omit the global angle to retain the drawn pose. A clip on the shade group stays fixed.
- Set `keySpace="light"` on a `Surface` or `Garment` to turn its key with the document angle. The key keeps its horizontal magnitude and depth. An attached `CastShadow` uses the same key. Omit this option to preserve the existing local key.
- **Blending** defaults to normal opacity. For `multiply` and `screen`, declare the opaque six-digit hex `backdrop` immediately under one solid, unstroked fill. SVG-Agent computes the sRGB result per channel before opacity. The declaration is the artist's assertion. The compiler does not sample the scene. Other recognized modes, gradients, brushes, stacks, strokes or missing solid backdrops retain normal opacity. Read the warning and `applied` field. The source retains the requested blend.

### Author a curved gradient

```xml
<GradientMesh id="wash" columns="-.5 0 .5" tolerance="3" maxStrips="96"
              fallback="#7d3544 #ffe1ab">
  <Row>
    <Node y="-.4" color="#7d3544"/><Node y="-.4" color="#a54c54"/><Node y="-.4" color="#cd6852"/>
  </Row>
  <Row>
    <Node y="0" color="#a34a4a"/><Node y=".12" slope="-.13" color="#f4966d"/><Node y=".04" color="#ffd387"/>
  </Row>
  <Row>
    <Node y=".4" color="#c57766"/><Node y=".4" color="#ffbd8a"/><Node y=".4" color="#ffe1ab"/>
  </Row>
</GradientMesh>
```

Place the mesh inside `Root` or a group. Use 2–8 increasing X coordinates and 2–8 rows, bottom to top. Each shared node sets Y, opaque sRGB color and optional `slope` (dy/dx, default zero). Adjacent horizontal cubic edges share one tangent. Columns stay straight. Keep the top and bottom rows horizontal. The compiler checks the separation of all corresponding Bézier control points. It can reject a tightly curved edge if the control points cannot establish a positive gap.

The compiler uses one subdivision count for all neighbors. It fills each curved band with an ordinary linear gradient. The next band covers the previous one. This prevents gaps at fractional pixels. `tolerance` sets a model error limit in 8-bit channel units. The estimate includes stop rounding and the largest vertical color change across half a band. Rasterization can add error. Each mesh defaults to 96 strips and permits at most 192. A drawing can use up to 32 meshes and a shared subdivision budget of 512 strips and 3,072 stops. If the requested accuracy exceeds the budget, the compiler emits one linear gradient using `fallback` or the lower-left and upper-right colors. The drawing keeps its mesh for later edits. The report gives the reason.

The optional renderer check needs Playwright Chromium. It samples the curved surface independently at 4,096 pixels, averages four reference samples per output pixel, then checks Chromium and resvg at 2,048 pixels. It excludes two pixels along the exterior and checks internal seams separately. It fails on interior alpha loss, a mean channel error above 1.5, a 99th percentile above 4 or seam error above 7. These limits apply to this fixture. The check does not claim equivalent accuracy for every drawing.

## M76 · Perspective guides

[Beacon](../examples/illustration/phase-6/beacon.xml) uses one glove, one dial and three M49.1 shot lenses. Run this from the repository root with a fresh output directory.

```sh
node --import tsx cli.ts illustration perspective examples/illustration/phase-6/beacon.xml --out out/m76
```

1. Open `out/m76/index.html`. Toggle the guides. Inspect the palm width, thumb contact and hidden fingertips in each view.
2. Check `report.json` for the original point, snapped world point, projected pixel, drawing coordinates, depth, lens, warnings and render cost. Yellow marks the wrist reference and the inward direction. Green connects knuckles to tips. Pink connects the palm and thumb.
3. Edit a copy of `source.xml`. Adjust the lens or placement. Use `--view quarter` to inspect only that camera. Supply `--revision HASH` to require a specific input SHA-256. A stale revision fails before writing.
4. Keep the selected `*-baked.xml` for ordinary path edits. Keep the original source to change the lens later. The clean SVG and PNG use the shot crop. Construction lines go only to `*-guides.svg`. Changing `--width` affects the PNG review size. Measurements use the source resolution.

### Coordinates and snapping

```xml
<Document size="1920">
  <Perspective height="1080" ground="2" step="1" extent="8">
    <View id="front" position="0 0 -10" yaw="0" pitch="0" roll="0"
          focal="1000" principal="960 540" near=".1"/>
    <Direction axis="1 0 0"/>
    <Direction axis="0 0 1"/>
    <Point id="tip" at="2 1 .25" snap="plane" origin="0 0 0" direction="0 0 1"/>
    <EllipseGuide id="rim" center="0 0 0" u="2 0 0" v="0 2 0"/>
    <Plane target="card" origin="0 0 0"/>
    <Pin target="edge" index="1" point="tip"/>
  </Perspective>
  <Root>
    <Group id="card">
      <Path id="edge" fill="none" stroke="#10244a" strokeWidth=".07">
        <M to="-1 1"/><L to="1 -1"/>
      </Path>
    </Group>
  </Root>
</Document>
```

- The world axes point right, down and away from the camera at zero rotation. Lens angles use degrees. Focal length and principal point use pixels. The ground grid lies at world Y = `ground`. Directions parallel to the image use a heading instead of a distant intersection. Guide segments clip against the near plane and viewport. An off-screen horizon can disappear.
- Supply one to three directions and up to 12 views. Set `active` on `Perspective` to select a view for regular drawing compilation. The first view is the default. The native square canvas includes vertical overscan. The shot uses its centered crop. For width W and height H, a pixel (x,y) maps to ((2x−W)/W, (H−2y)/W). The example maps the snapped point to (1160,640). The baked coordinates have positive Y up.
- A `Point` preserves `at`. Use `snap="axis"` for the closest point on a line, `plane` for orthogonal projection onto a plane, or `surface` for the wall of a circular cylinder. Give all three an origin and direction. For a plane the direction is its normal. A cylinder also needs a positive radius. Points on its axis lack a unique snap.
- An `EllipseGuide` uses two independent radius vectors in world space. `Grip` links the near and far rim IDs to a wrist, palm, two palm edges, paired knuckles and tips, and a thumb. Set `width` in world units, `across` along the wrist and `inward` toward the object. The scale check compares the two physical palm landmarks to the requested width with a 15% tolerance. Projected pixel widths can differ by view. A tip counts as behind when its camera ray intersects the front disk first. This check cannot infer the artist's paint order.

### Bake and correct

A `Plane` names a root layer. A local drawing point (x,y) becomes `origin + x × right + y × up`. Defaults are `1 0 0` and `0 -1 0`. Nested static transforms are applied first. A layer without a plane stays in drawing space. Use `hide` on a view to omit a named layer or choose an alternative silhouette. Use `order` to list every visible root ID once, back to front. By default the drawing keeps the authored order.

A `Pin` moves one path endpoint to a projected point and shifts its adjacent cubic handles. The zero-based index includes move commands. An unresolved pin or a projected path crossing the near plane stops the bake. A guide point behind the plane has a null projection and a warning. For a new topology, check the indices against the new revision.

The bake supports ordinary paths, lines, circles, ellipses and polygons on static planes. Expand brushes and animated poses first. Keep clips, masks, constraints, auto-fit and root transforms out of the projection step. Anchors project directly. Curves use projected control points and stroke widths use layer scale. These are approximations for steep angles. The scene uses artist-directed overlap and a fixed sky. It has no automatic hidden-surface removal.

TypeScript callers can use `snapPoint`, `vanishing`, `projectGuides` and `bakePerspective`. The latter returns a new document and the guide report. The optional Blender cross-check reads only the report. Run it with a new output filename.

```sh
blender --background --factory-startup --disable-autoexec --python-exit-code 1 --python scripts/blender/perspective.py -- out/m76/report.json out/m76/blender.json
```

The check compares every visible point with Blender's camera projection at the authored resolution. It fails above one pixel. It does not test artwork curvature or hand anatomy.

## M77 · Layers and revisions

[Northstar](../examples/illustration/phase-6/northstar.svg) uses one gradient on two cuffs. Both wrists rotate around document-space anchors. The trial locks the face, saves two selections and edits the second stop of the left stripe. Run it from the repository root with a fresh output directory.

```sh
node --import tsx scripts/layer-trial.mts northstar-trial
```

The trial creates a Studio project, layer histories, operation files, before and after renders and `proof.json`. It checks the pixels outside each selection at 640 px, the locked face, both hands, the second sleeve for a local edit, contact anchors and motion tracks. It reopens each history, undoes the edit and checks the original source and PNG hashes. It then reopens and redoes the edit.

### Try it in Studio

1. Open `northstar-trial/northstar.project.json` in Motion Studio.
2. Choose **Layers**.
3. Choose **Open history** and load `northstar-trial/northstar.layers.json`. The saved selection includes `left-stripe`.
4. Choose **Local copy**. Check the result with **Before** and **Preview**. Play the motion or step one frame at a time. **Detail** centers the selected layer.
5. Choose **Discard**. Choose **Edit shared** to change both stripes from the same baseline. Review the affected layers and frames.
6. Choose **Accept** to record the change in this layer session. Check **Undo** and **Redo**.
7. Choose **Save history** to keep the session for later. Choose **Use in Studio** to transfer the accepted drawing to the main timeline as one Studio edit.

Closing the panel discards any edits that you have neither applied nor saved. **Export** writes the accepted project without layer controls or history. A saved layer history contains the original project and may contain other shots. Load history only from a trusted source. For a film, the panel previews the selected drawing's motion. Use Film to review camera and shot effects.

### Use the CLI

Use a fresh directory for each independent trial. These commands assume the files from the trial above.

```sh
layers() { node --import tsx cli.ts illustration layers "$@"; }
revision() { node -p "JSON.parse(require('node:fs').readFileSync(0,'utf8')).revision"; }
layers init cuff-session northstar-trial/northstar.layers.json
head=$(layers inspect cuff-session | revision)
layers stage cuff-session northstar-trial/local.json --revision "$head" > cuff-session/local-review.json
```

Read `local-review.json`. The `out` directory contains both previews and `review.json` with source snapshots, affected IDs, definitions, motion dependencies, frame ranges and pixel counts. Check the images before accepting the exact staged token.

```sh
token=$(revision < cuff-session/local-review.json)
layers commit cuff-session --revision "$token"
layers export cuff-session --out cuff-session/accepted.project.json
layers undo cuff-session --revision "$token"
restored=$(layers inspect cuff-session | revision)
layers redo cuff-session --revision "$restored"
```

Use `northstar-trial/shared.json` from a fresh baseline for the shared edit. `init` also accepts static SVG, MoonXML, Studio JSON or Film JSON with `--asset KEY`. The default preview rate is 24 fps. Use `--fps` for a non-film drawing. A film uses its own rate. Shot ranges use zero-based motion frames and exclude the end frame. The panel displays one-based frame numbers. Source changes affect the drawing everywhere it is used. No frame override is created.

### Operation and history formats

Each request contains 1–64 ordered operations. This example creates a selection, locks the face and makes a local edit in one undo step.

```json
[
  {"kind":"select","name":"Both cuffs","targets":["left-stripe","right-stripe"]},
  {"kind":"lock","targets":["face"],"on":true},
  {"kind":"gradient","target":"left-stripe","index":1,"fill":"#16f4db","scope":"local"}
]
```

- `select` saves a list of authored IDs under a name. Saving the same name replaces its list. Use the named selections menu to recall it. The CLI lists the IDs in `inspect`.
- `hide` and `lock` take `targets` and `on`. `solo` takes `targets`. Pass an empty array to clear solo. Hide and solo apply to previews only.
- `reorder` takes `target` and `before`. Use a sibling ID or `null` to move to the front. Give each crossed sibling a name.
- `fill` takes `target` and a six-digit hex `fill`. Use an explicit solid fill. `opacity` takes `target` and `value` from 0 to 1.
- `gradient` uses a zero-based stop index. `local` copies a shared gradient. `shared` checks every named user for locks. An anonymous user prevents a shared edit. Local copies require unnamed stops.

The `svg-agent-layers-v1` file stores `base`, `asset`, `fps` and ordered `events`. Each event records the action, parent revision, new revision, source hash, affected IDs and any operations. Replay verifies each event and rebuilds undo and redo. Undo restores the old source hash and issues a new revision to reject stale previews. Export a new baseline after 256 events. Keep the original history to retain its selections and undo steps.

Use `--backend vectorcraft` on `stage` for one supported solid fill. The CLI checks the local backend, sends the selection, reopens the master and verifies the paint change. It keeps the native drawing and motion. For an external version of the same SVG, use `--exchange FILE.svg` or **Check external fill** with the requested color. Only the requested fill can differ. If geometry or IDs changed, rebind the rig and motion to the revised drawing and initialize a new session. The layer editor cannot infer new contacts.

## M78 · Moving surfaces

Use `mode="surface"` to keep pigment on a panel as its interior deforms. Use M72 `mode="follow"` when a single closed outline describes the motion. Existing clip and follow layers keep their behavior.

### Animate an editable layer

Run the small MoonXML example from the repository root.

```sh
E=examples/illustration/phase-6
node --import tsx cli.ts illustration animate "$E/seam.xml" --motion "$E/seam.json" --format svg --out seam-frames
```

Open `seam-frames/frame-0034.svg`. Check the two gold lines and the star. Read `pigment` in the adjacent JSON for the sample count, rest key and patch issues. The timeline advances the cloth at 120 simulation ticks per second. Each output frame advances five ticks.

1. Give the `Garment` or `Surface` a stable ID. Use the component ID as the paint target.
2. Draw the rest marks in a separate `PaintLayer`. Use filled paths, expanded ink strokes or groups of these shapes. Expand open stroked lines to filled outlines first.
3. Set `mode="surface"`. The compiler samples outlines once per rest binding. It clips at triangle edges and stores barycentric weights. The bounded cache keys each outline by the rest mesh and source geometry. A changed rest grid, local coordinates or face list requires a new binding.
4. Set `front="end"` if later rows cover earlier rows, or `front="start"` for the reverse. Without an order, the solver excludes ambiguous intersections from both paint fragments and reports them. Set `hidden="r5c1a r5c1b"` to suppress specific paint patches. These settings apply to the paint layer.
5. Keep moving light on a separate pass. Painting a reflection into the pigment will make it follow the material.

### Bind and inspect a mesh

Read `controls[id].mesh` from `buildDesign` or `simulateCloth(...).controls.mesh`. It contains `rest` and `positions`, local `uv` pairs and indexed triangle `faces`. The default grid has 12 rows and 4 columns of cells. The local coordinates are length `t` from 0 to 1 and width `u` from −1 to 1. Each cell has two patches. For example, `r6c2b` identifies the second triangle in row 6, column 2. Indices start at zero.

Use `bindSurface(mesh, commands)` for expanded rest outlines or pass `'uv'` as the third argument for material coordinates. Save the returned binding as JSON. Reuse it with `surfacePaint(resolveSurface(mesh, frame, visibility), binding)` on each seek. Keep rest and posed points in the same coordinate system, including the direction of the Y axis. For a local correction, pass `order` as a list of patch IDs from back to front. Listed IDs take priority over the remaining faces. The `hidden` list removes faces from the visibility calculation.

Read `pose.faces` for visible polygons and `pose.issues` for frame, patch and overlap details. A collapsed face contributes no paint. An inverted face keeps the explicit painter order and reports its reversed orientation. The low-level API uses the frame index supplied by the caller. MoonXML diagnostics use the simulation tick.

### Reproduce Northwind

```sh
node --import tsx scripts/surface-trial.mts northwind-trial
```

Use a fresh directory. Each study writes its rest mesh, editable marks, bindings, per-frame diagnostics and three SVG sequences. Compare `contour-45.svg` with `mesh-45.svg` and check the adjacent frames. Inspect `issues-45.svg` and the corresponding entry in the proof JSON. Teal edges are visible. Pink indicates reversal, amber indicates partial coverage and red indicates full coverage. Visibility colors take priority over reversal.

The runner checks 96 frames at 24 fps per study. It compares SVG hashes across forward, reverse and seeded random seeks. At each visible seam landmark it compares both the weight interpolation and the serialized outline vertex with an independent interpolation along the posed grid edge. Errors use 1920 × 1080 drawing coordinates. They measure geometry before raster antialiasing or video compression.

The study adds an authored projected tuck to the M70 simulation. The wrist side covers the returning fold. This planar model needs a depth decision from the artist. It does not simulate cloth self-collision. The M72 comparison uses the same camera, fabric silhouette, illumination and sampled marks. Only the paint mapping changes.

## M79 · Drawing exposures

An exposure sheet selects one drawing or a blank for each layer on each frame. Use it for a blink, a turn, or a short accent. Draw the alternatives first. The compiler switches between them without blending their shapes.

### Try Ember

Run this command from the repository root with a new output directory.

```sh
node --import tsx scripts/exposure-trial.mts ember-trial
```

1. Open **Exposures** in Studio.
2. Select **Open sheet** and load `ember-trial/ember.exposures.json`.
3. Select the `near` layer and step through frames 11–19. The lids are half closed on 12–13 and 17–18. Both eyes are closed on 14–16. The open drawing returns on frame 19.
4. Step through the turn from 24 to 32. The far eye goes blank at 30. Select `head` to inspect the five head drawings.
5. Compare frames 34–37. The accent appears on 35 and 36 only. The corrected fringe remains visible on 37.
6. Select **Save sheet** to keep the base project, drawing ranges and correction data.
7. Select **Export project** to save a Studio project with stepped drawing swaps. **Use in Studio** loads this playback project onto the timeline. Keep the sheet for future edits.

For comparison, enable the previous and next onion skins. Set their frame offsets, tints and opacities separately. At frame 27, try offsets 4 and 5. World registration shows the path of the movement. An anchor translates each overlay until the specified point lines up with the current pose. It preserves scale and rotation. Overlays stop at shot cuts. They stay out of the exported project.

### Prepare the artwork

Put each set of alternatives in an independent SVG group. Give each direct child drawing its own `<g id="…">`. Keep fixed art outside the layer. Set `opacity="0"` on all but the initial drawing. To start blank, set all alternatives to zero. Avoid separate visibility or opacity tracks on groups that the sheet controls.

Open the SVG in Studio and enter the layer IDs, frame rate and frame count in **Exposures**. Select **Create sheet**. For a custom initial plan, pass a sheet to the CLI. This example uses the SVG group `eyes` and two child groups.

```json
{
  "version": 1,
  "fps": 24,
  "frames": 48,
  "anchors": [{ "id": "brow", "target": "eyes", "x": 100, "y": 80 }],
  "layers": [{
    "id": "eyes",
    "drawings": ["open", "shut"],
    "gap": { "fallback": "open" },
    "ranges": [{ "start": 14, "end": 17, "drawing": "shut" }]
  }]
}
```

Frame numbers start at zero. A range includes its start and excludes its end. Order ranges by start. Overlaps fail validation. Use `"drawing": null` for an explicit blank. For gaps, choose `"hold"`, `"blank"` or a fallback drawing. A hold needs a preceding value in the same shot. The optional `cuts` array lists the first frame of each new shot in increasing order. Anchor coordinates are local to their SVG target.

### Edit timing

Select a cell or set **Start** and **End**. Use **Undo** and **Redo** to compare edits.

- **Replace** assigns a drawing or blank to the range.
- **Duplicate** copies the same number of frames from **Copy from**.
- **Extend hold** repeats the frame before the range.
- **Draw on twos** repeats the first drawing of each pair. Pairing restarts at each cut.
- **Insert correction** replaces a single held drawing with an authored alternative. The sheet records the rest drawing ID, its hash, the start frame and a hash of the sampled pose. If the source drawing or pose changes, review and reapply the correction against the new base.

### Compile without Studio

Use a fresh directory for each output. Choose one of the two initialization methods. The last two commands use the files from the Ember trial.

```sh
node --import tsx cli.ts illustration exposures init artwork.svg --layers head,eyes,fringe --fps 24 --frames 96 --out fresh
node --import tsx cli.ts illustration exposures init base.project.json --sheet plan.json --out planned
node --import tsx cli.ts illustration exposures edit ember-trial/original.exposures.json --operation ember-trial/correction.json --out revised
node --import tsx cli.ts illustration exposures compile revised/source.exposures.json --out compiled
```

Each command writes `source.exposures.json`, `playback.project.json` and `report.json`. The source wraps the base and sheet in `svg-agent-exposures-v1`. The report lists the resolved ranges and revision. Compare the revised and compiled playback files to verify a round trip.

An operation file contains a single edit, for example `{"kind":"correct","layer":"fringe","start":35,"end":38,"drawing":"hair-flick"}`. Use `replace` with a drawing ID or null, `duplicate` with a source frame in `from`, or `extend` or `twos` with just the layer and bounds.

## M80 · Drawing inbetweens

Use this workflow to interpolate matching landmarks, keep a hand on a fixed contact, and switch drawings when a view changes. The trial follows Ember at the relay for 72 frames at 24 fps.

### Run the trial

Run the commands from the checkout root. Use fresh output paths.

```sh
node --import tsx scripts/drawing-trial.mts relay-trial
node --import tsx scripts/drawing-editor.mts relay.html
node --import tsx scripts/drawing-bake.mts relay-trial/A.drawings.json relay-playback
```

The first command generates the held blocking pass, two timing variants, two review cases and a report. The second builds a standalone local editor that uses the Studio SVG renderer. The third checks any saved drawing plan. An unresolved interval produces a report and a nonzero exit status. A clean bake writes an editable plan, a derived M79 sheet and a Studio playback project. Keep the drawing plan to revise the original arcs and breakdowns.

### Review and revise the turn

1. Open `relay.html` and select **Play**.
2. Compare **A** with **B**. The `pass` breakdown moves from frame 23 to 29. The blink, glove contact and profile switch keep their original timing.
3. Pause playback and select the `face` interval from 23 to 34 in take A. Click a thumbnail to inspect a key, the midpoint or a neighboring frame.
4. Select **Show landmarks** to compare corresponding points on the two keys.
5. Select `locks` to change hair timing. Set the outgoing spacing and arc. **Apply** changes only this interval. Arc offsets use SVG coordinates. Positive Y points down.
6. To add a breakdown, scrub to an intermediate frame and select **Insert here**. Select its name under **Breakdown**. Change **Frame** and select **Retime**. Keys with the same breakdown name move together. Use **Undo** to return to the previous revision.
7. Select **Save plan** and reopen it with **Open plan**. Use **Export project** for playback in Studio.

The editor starts with Ember. **Reset** returns to the built-in trial. The A and B controls are shortcuts for this trial. Frame numbers start at zero. An interval includes both endpoint keys. Exposures and contact ranges exclude the end frame.

### Check a drawing change

Open `match.json`. The first face key uses a different name for the brow point. Check the two outlines and the proposed landmark pair before selecting **Confirm match**. The confirmation depends on the authored landmark data. A geometry change requires a fresh review.

Open `incompatible.json`. The front view at frame 34 and the authored profile at frame 35 have different contours. The editor blocks the morph. Select **Hold to next drawing** to use the supplied profile as a replacement. Save the corrected plan and compare it with `A.drawings.json`. If the replacement does not exist, draw it first. The editor cannot infer hidden anatomy.

### Author another subject

Use `examples/illustration/phase-6/relay.ts` and `src/characters/drawing-interval.ts` as the version 1 example and schema.

- Supply an SVG, an M79 exposure sheet and independent parts. Put each part in an untransformed top-level SVG group. The plan uses SVG view box coordinates. Each part needs a first and last key.
- For an `attachment`, draw around the local origin. The single landmark places that origin. Set `width` for horizontal foreshortening and `angle` in degrees. Use the M79 sheet on the group to change drawing visibility independently of motion.
- For an `open` or `closed` contour, provide a single anonymous path as the paint template. Each landmark needs a stable `id`, `role` and point `p`. The optional `i` and `o` handles use absolute coordinates. Preserve segment order, handle layout, winding and view. Set `swap` on the outgoing key for an intentional hold and replacement. The M79 bank supports up to 128 distinct drawings per contour.
- List stationary landmark IDs in `protected`. Define `pins` with a node, start, end and fixed point. A conflicting contact cannot override a key. Use `seams` to compare two named points against a distance tolerance. Give mutually exclusive features the same `feature` name to flag simultaneous visibility.
- The compiler checks self-intersections and signed area on flattened cubic contours. The default relative area tolerance is 20 percent against the linear interpolation of the endpoint areas. These checks cover declared geometry. They cannot judge facial likeness or find an unmarked seam.
- `inspectDrawings` returns the revision, issues, sampled poses and interval cache. Pass the current revision to `reviseDrawing`. Only changed intervals need new pose samples. Validation and export still examine the whole take. `bakeDrawings` emits stepped Studio channels and M79 drawing swaps. The overlay stays in the editor.

### Evidence

The trial checks every authored key, forward and reverse seeks, the closed blink on frames 12–14, the reopened eyes on 17 and the absent far eye from frame 35. The glove pivot stays at (1060, 475) on the brass rim. The editor uses frame stepping to preserve the reviewed drawings at fractional playback times. Review the full turn and the adjacent frames around the profile change before accepting a take.

## M81 · Visual correction

Use a film, a review plan and the existing Chromium player to test a specific drawing or weather change. The source film stays intact. An accepted repair changes a motion key value or recompiles an approved particle rule. An unmeasured artistic decision stays open for review.

### Run the regression reel

Use fresh output paths from the repository root. The trial needs the project dependencies and Playwright Chromium. It uses the existing off-screen line from `examples/series/night0.wav` and makes no network requests.

```sh
node --import tsx scripts/correction-trial.mts watch
node --import tsx scripts/correction-report.mts watch
```

Open `watch/index.html` locally. Choose a defect and compare the crops, full-frame thumbnails, contribution masks, grayscale, highlights and motion. To include a video, pass a matching 24 fps before-and-after MP4 as the second argument to the report command. The HTML embeds the images and optional movie. Frame numbers start at zero. The masks and motion comparisons come from lossless captures.

The trial writes three separate input films. `source.film.json` has the seeded faults, `clean.film.json` has the approved state and `intentional.film.json` has deliberate changes. Each defect has one clean and one intentional control. The latter uses a named exception and a reason for each affected interval. The repair function only receives the faulty film and its plan. The trial compares the saved result against the clean film after the repair.

### What the checks measure

| Case | Frames, end excluded | Measurement |
| --- | --- | --- |
| Empty clip | [4, 7) | Removing the badge changes no pixels inside the crop |
| Doubled eyelid | [12, 15) | The open eye still contributes pixels during closure |
| Shrinking palm | [18, 22) | Two glove landmarks move closer than the approved minimum |
| Torso seam | [24, 27) | The collar landmark jumps between consecutive frames |
| Sliding highlight | [29, 33) | The reflection moves away from the radio anchor |
| Lost contact | [35, 39) | The glove origin separates from the top of the dial |
| Missing snow | [40, 62) | The closer night shot loses both snow emitters while haze remains |

The motion plate shows the absolute difference from the preceding frame, amplified three times. At a shot start it uses the following frame. The silhouette shows the visible contribution of the named layer. The weather mask includes all particle layers. The separate particle check uses the emitter ID, projected particles and the sequence continuity rule. Depth orders particles relative to each other.

### Review an existing film

```sh
node --import tsx scripts/correct-film.mts review watch/source.film.json watch/corrections.json review
node --import tsx scripts/correct-film.mts apply watch/source.film.json review/recipe.json replay
node --import tsx scripts/correct-film.mts undo replay/result.film.json review/recipe.json restored
```

Use `examples/illustration/phase-6/correction.ts` for a complete plan and `src/film/correction.ts` for the version 1 schema. The review command writes the input, accepted film, failed attempts, report and reversible recipe. It exits with a nonzero status if a measured defect needs further review. A stale recipe or a mismatched output hash stops replay.

- Give each target a unique check ID, project, shot, source ID and the fingerprint of the shot's camera keys. Use film-global frame ranges within one shot. Use pixel rectangles `[x, y, width, height]` for crops and guards. Store landmark coordinates in local SVG space.
- Set the detector and maximum permitted error. The empty and snow checks return 1 on failure. Eye leakage uses a changed-pixel count. Contact, slide and jump use screen pixels. Shrink uses width deficit after camera zoom compensation.
- Use `protectedIds` to protect motion targets and indexed descendants. Guard rectangles protect pixels inside a crop. All pixels outside the crop are protected. Removing the target from both renders also checks the underlying image.
- For a motion repair, supply the source track, key index and one or two approved candidate values in `fix`. Omit `fix` for measurement only. A weather repair requires a continuing particle rule in `sequence`. Keep the first emitter recipe and sequence clock stable. Name any dependent shots explicitly.
- Each proposal runs on a copy. The incremental frame plan compares evaluated channels across the film. Verification includes the affected interval, adjacent frames and dependent weather shots. A change outside scope, incomplete evidence, a new or worse failure, a protected pixel change or an unresolved target prevents acceptance. Failed proposals stay separate. The trial rejects its first palm correction because the glove is still too narrow.
- `review.json` records the evidence and remaining findings. `recipe.json` binds each edit to its input and output revisions. `comparison.json` records camera crops, renderer, timing, false alarms and before-and-after continuity findings. The trial checks forward replay, undo, the audio schedule and every restored frame against a fresh clean render.

These checks require authored IDs, landmarks and limits. An occluded drawing can look empty. A camera move can trigger a jump. A clean result covers the declared cases and views only. Review artistic intent before accepting a new film.

## M82 · Skill rehearsal and late revisions

Use the [single-shot handoff](SHOT-HANDOFF.md) to turn named SVG artwork, motion keys and optional drawing exposures into an editable film. The signal lamp example includes a contact test, a color edit and a timing change. See the [glassblower rehearsal](M82-REHEARSAL.md) for evidence and remaining portrait risks.

## M83.1 · Hand construction and grip review

Use [the grip guide](GRIP-STUDY.md) to plan a hand with a palm and articulated digits. Check foreshortening, thumb opposition and contact with a named prop in a static SVG. The Meridian example keeps the original M83 portrait and its model assessment separate.
