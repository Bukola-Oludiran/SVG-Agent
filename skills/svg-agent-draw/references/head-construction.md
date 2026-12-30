# Build a head that survives a turn

Start with the brief and the reference. Oru is an editable example. An earlier drawing of Oru is a proposal. Keep an approved feature fixed while you test the next one. For a new character, decide the proportions and the silhouette again.

## Establish the view

1. Place the head in a box. Draw the near and far side planes. Mark the middle of the face over the forehead, muzzle and chin.
2. Construct the cranial ball and remove a lateral plane for the temple. Carry a brow band around the head. Drop a line through the ear region. Locate the nose, jaw angle and chin in the same axes.
3. Use an undistorted local profile to test depth. Compare the other side and a three-quarter view. For a final drawing, start with an oblique view unless the action or brief needs a different view.
4. Compare left and right intervals in the head frame. A roll tilts the whole frame. A yaw changes the visible widths. If all the uprights lean in the same direction, check the camera and parent transform. Never shear a profile.
5. Try the five eye widths and eye-to-mouth triangle as initial spacing checks. Test height, spacing, forehead, cheeks and jaw independently against the intended design. Do not force one triangle on every character.

```bash
DRAW="$HOME/.codex/skills/svg-agent-draw/draw.sh"
"$DRAW" construct draw oru-head --head-view three-quarter --step head-block --out out/head-box
"$DRAW" construct draw oru-profile --head-view right-profile --step profile-map --out out/side
"$DRAW" construct draw oru-head --head-view above --step feature-map --out out/planes
"$DRAW" construct sections oru-head
```

Use `--actor oru` for a scene with several actors. `--head-view` isolates the selected head in its own frame and resolves any look target on another object first. Use `--with-hair` for the bust. For a measured side view, inspect `controls[actor]["profile-ruler"].trueSide`. A camera aimed sideways at a turned body can still see both eyes. For a pure 36° turn without pitch, set `--azimuth -36 --elevation 0` on the isolated study.

## Close the skull before adding the ear

In profile, quarter the cranial circle. Follow the rear quadrant from its farthest back point to its lowest point. Continue its underside until it intersects the rear edge of the ascending jaw. Check that return on `skull-map`. Changing the lobe should leave the cranial arc intact. In Oru's current drawing the crown is at 0.5 head heights and the radius is 0.38. The low tangent is therefore at −0.26. The intersection with the rear jaw moves a little as the jaw opens.

Mark the ear canal first. Locate the jaw joint in front of it. Place the mastoid lower and behind. Separate the cheek arch, hinge, vertical branch of the jaw, angle, body and chin. The earlobe hangs over this region. It does not determine the skull outline. On `jaw-map` compare the near branch with the foreshortened far branch. The chin is one mass with two side planes. Preserve its width in a turn.

Use `ear-map` to locate the attachment. Seat a shallow bowl in the head. Build the raised rim, inner fork, small front flap, recess and lobe. Turn the bowl in depth. Compare how much rim overlaps the cheek in a 36° view, a profile and a rear view. Set `earAdvance` and `earLift` for placement. Set `earHeight`, `earWidth`, `earTilt`, `earFlare`, `rimWidth` and `lobeWidth` for design. The optional fitted ear changes width, tilt, rim and lobe controls. It leaves the root in place.

## Build the eyes and nose as volumes

Set `eyeModel` to `"sphere"` and give the head a `planes` object. For a figure these controls live in `face`. Seat each globe beneath the brow and beside the nose bridge. Wrap both lids onto its surface. Put the iris and pupil on the globe. Turn the gaze separately from the head. For a target in the scene use `lookAt` and compare each eye's gaze error.

The globe stays round. The visible lid opening and the iris narrow with the view. In a turn, crop the far corner first at the globe tangent, then at the socket, bridge and cheek. Check the visible whites at a small size. Never restore the hidden corner just to complete an almond shape. Test a blink, an upward glance and a profile. Compare `left-exposure` and `right-exposure` if present. Watch for an isolated far arc or a second iris outside the lid.

Construct the root of the bridge beneath the brow. Carry the front ridge into a tip with a separate bottom plane. Turn the nostril wings into the cheek. Preserve the depth change between the nose base, lip plane and chin. Check it in `feature-map` and again with plain contours.

### Stop Oru’s bridge at the far upper lid

Use the nasal volume for visibility even above the end of the ink. Project the two lid rims separately. Find the first visible point of each rim against `nasalSilhouette`. Let the far iris disappear with the opening. Keep a smooth tangent at the nasal root.

For this design, stop the thin end of the ink level with the highest point of the visible far upper lid. Exclude the lashes and the brow. Call `lidStop(edge, upper, roll)` in `src/motion/acting/portrait.ts`. It solves the height after camera roll and returns the drawing coordinate. With another parent transform, use the total rotation in the image. For nonuniform scaling or perspective, solve in the final projected space. Keep the lit edge inside the same limit. For a hidden eye, return to the profile silhouette.

Redraw the cheek and eye aperture from the same pose. Check a turn in each direction, a blink and a smile on plain paper. See `examples/home/portrait.mts` and `examples/home/eyes.mts`. A correct result has no bump at the top, no visible inner corner behind the bridge and no line rising toward the brow.

## Construct the mouth before drawing lips

1. In `mouth-core` set a vertical half cylinder between the nose and chin. Follow its curved front around to the corners.
2. In `dental-arch` fit two thick horseshoes inside. Keep the center behind the teeth hollow. Give each arch an outer wall, inner wall and biting edge. Check the two returns in a low view.
3. Seat the upper arch in the face. Move the lower arch, jaw body and chin together. On a wider opening, let the hinge glide forward and down. Check the upper incisor stays put and the lower one follows the chin.
4. Add three connected upper lip masses and two lower ones. Preserve the central dip and the groove below the lower lip. Turn the corner into the cheek. Use `mouth-map` to check the mouth opening over the teeth.
5. Draw the profile diagonal from the nose tip to the underside of the chin. Read the signed forward offsets in `nose-chin`. For Oru, keep `planes.lipLine` set to `"diagonal"` and inspect both lip crests. Other designs can use `"free"`.
6. Compare a closed mouth, a slight opening and a laugh. Check the 36° view for a floating far corner, a straight band of teeth or a jaw that slides off the ear. Finish with `--step contour` at the intended size.

Use `mouth`, `smile`, `purse` and `mouthTilt` for acting. Use `planes.dentalWidth`, `mouthWidth`, `muzzle`, `lipVolume` and `lowerFullness` for shape. Adjust `planes.jawSwing`, `hingeAdvance` and `jawAngleHeight` only after checking the joint. Changing a lip should not require moving the skull.

```bash
"$DRAW" construct draw oru-profile --step skull-map --out out/skull
"$DRAW" construct draw oru-profile --step jaw-map --out out/hinge
"$DRAW" construct draw oru-ear --step ear-map --out out/ear
"$DRAW" construct draw oru-mouth --step mouth-core --out out/core
"$DRAW" construct draw oru-mouth --step dental-arch --out out/teeth
"$DRAW" construct draw oru-head --expression delight --step contour --out out/acting
"$DRAW" construct draw oru-neck --step neck-map --out out/neck
```

Read `skull-ruler`, `jaw-ruler`, `jaw-motion`, `dental-ruler` and `ear-ruler` in their respective passes. `construct sections` intersects the actual head and ear meshes. Small section errors indicate agreement between the specified profile and the mesh. They do not establish likeness. Compare the drawing with the intended subject. Inspect the neck seat next in [figure construction](figure-construction.md).

## Sources for the exercises

Lee and Buscema, *How to Draw Comics the Marvel Way*, PDF pages 83–104, especially 85, 87, 93–94, 99 and 102. Hampton, *Figure Drawing*, PDF pages 72–87. Use `construct list M93` or `construct learn "jaw angle"`. Compare the [skull landmarks](https://openstax.org/books/anatomy-and-physiology-2e/pages/7-2-the-skull), the [ear bowl](https://www.proko.com/course-lesson/how-to-draw-ears-anatomy-and-structure) and the [lip forms](https://www.proko.com/course-lesson/how-to-draw-lips-anatomy-and-structure). See the training notes for the separate measurements and their limits.
