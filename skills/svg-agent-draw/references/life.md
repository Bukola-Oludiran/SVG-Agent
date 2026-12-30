# Draw a natural pose from MakeHuman measurements

Use this study when you need an unfamiliar gesture, another build, a camera change or a check of an elbow or knee. Choose the action first. Read [gesture and support](force.md) for the intent, rhythm and load. Use the full [head construction](head-construction.md) for a close-up. The full-figure pass uses fewer facial lines.

For shoulders and close reaches, read [Draw the shoulder in motion](shoulders.md). The default `--shoulders fitted` uses a moving surface. Use `--shoulders classic` to replay the earlier cut. Use `--pass form` for a practice suit on the fitted body.

For the skull base, jaw and nape, read [how the head sits on the neck](neck.md). `--neck fitted` is the default. Choose `Neck` in the pose editor for a turn from the chest. Read [one head in every view](turn.md) for the shared character construction. Use `--quality detailed --pass color --bust` to add a color close-up. Use `--portrait` alone to add the detailed ink proof.

## Draw and inspect

1. Run `./draw.sh construct life list` from this skill. Select the action by number, title or source ID.
2. Draw one build at a measured angle. Use `./draw.sh construct life oru --pose run01 --view 3 --compare --out NEW_FOLDER`.
3. Open `construction.svg`. Follow the turn from the rib cage to the hips. Identify the loaded contact or the airborne phase. Look for the bend on the compressed side.
4. Open `trained-reference.svg`. Orange circles show MakeHuman joints. Teal circles show inferred joints. Compare the cross sections on the forearm and shin. A short projected limb can hide a large error in depth.
5. Draw another angle with a different `--view` from 1 to 7. Check the far hand against the torso, the ear against the shoulder and the heel against the floor.
6. Open `drawing.svg` in the final camera. Check the sleeve, boot opening and hem over their moving forms. Inspect the tiny silhouette. Preserve a real gap wherever the pose needs one.

Use a new destination for each command. These are separate exercises.

~~~sh
./draw.sh construct life ama --pose "Tea break" --view 5 --compare --out SEATED
./draw.sh construct life ama --pose "Consider" --body tall --pass lines --out THINK
./draw.sh construct life oru --pose "Salute" --azimuth -41 --elevation 12 --pass ink --out SALUTE
./draw.sh construct life --source SEATED/source.json --pass silhouette --out MASS
~~~

The character sets the costume, face and ease. The body sets the measurements. Try `oru`, `ama`, `tall` or `compact` with the same character. Keep the hip span and rest lengths fixed as the camera moves. Ama’s smock hangs over the waist. Oru’s fitted jacket follows the pelvis. A smaller waist is not a general sign of femininity. Keep each approved character design.

## Direct a pose

Start with a target you can name. For a weight shift, keep the soles on the floor. For a reach, keep the fingers together as the wrist moves. Use the shoulder and rib cage to check how far the hand can go.

~~~sh
./draw.sh construct life ama --pose standing04 --direct '{"body":{"by":[0.22,-0.18,0.047]},"chest":{"turn":[9,1,3]}}' --out WEIGHT
./draw.sh construct life oru --pose run01 --view 3 --direct '{"rightHand":{"by":[-0.12,0.53,0.2],"turn":[0,0,20]},"neck":{"turn":[-19,-11,0]}}' --out LIFT
~~~

The engine shifts the pelvis first. Both feet stay fixed during that shift. It then turns the chest, neck and head in that order. It moves the hand and foot targets last. The `--direct` option limits each requested move to the available reach. Read `reachLimited` in `report.json`. Review any affected target from a second angle. The `moves.json` file gives the actual moves to replay on the same source. Use `--move` for a different order or an exact target.

In the offline studio, choose **Edit pose**. Move a point or use the body part selector. Drag the paper to check another angle. Choose **Use this pose** to compare with the starting pose. Export the recipe before closing the tab. Changing the build applies the same request to a different set of limbs.

When a view looks wrong, check the whole volume. In a steep view the seat of the trousers can extend beyond every joint. Check that the chair back crosses in front of the back in a rear view. Follow the scarf from the nape. Keep negative space at the wrist and look for gaps at the waist as the body folds.

## Invent a variation

Edit the 3D targets, then run the solver again. Use one move at a time while diagnosing a drawing. The array runs in order. Give yaw, pitch and roll in degrees. The neck uses chest axes. Other three-angle moves use world axes. The engine applies roll, then pitch, then yaw. One standing height equals 7.4 units.

~~~sh
./draw.sh construct life oru --pose run01 --view 3 --move '[{"part":"neck","turn":[-21,-9,-3]},{"part":"rightHand","by":[0.05,0.08,0.03]}]' --out LOOK
./draw.sh construct life ama --pose standing04 --move '[{"part":"body","by":[0.065,-0.045,0],"hold":["leftFoot","rightFoot"]},{"part":"chest","turn":[12,0,0],"hold":["leftHand"]}]' --out SHIFT
~~~

- `body` turns around the base of the spine. Use `hold` to keep a whole hand or foot fixed.
- `chest` turns about the waist. Both feet stay put. Hold a hand when it touches a prop.
- `neck` turns the three links from the chest. Its end carries the whole head. Use `--move '[{"part":"neck","turn":[24,-14,4]}]'` to turn and look up.
- `head` turns around its own joint. Check the sight line after the move.
- `leftHand`, `rightHand`, `leftFoot` and `rightFoot` move all markers of that contact together. Give a relative `by` or an absolute `to`, with an optional `turn`.
- Use `--poles '{"leftArm":[1.2,0.1,-0.7]}'` when the action requires a particular bend. The pole is a point on the intended side of the reach. It is not the elbow location.

Read `report.json`. A residual means a reach limit prevented exact contact. Shorten the reach or move its root. Inspect the drawing again after every change. If a hand passes behind the torso, check a second angle before changing the length. Crossing errors can come from the layer order.

## Use a new reference

Pass a `life-pose/v1` cue file with `--cues FILE`. Copy a generated `pose.json` for the exact field names. Keep anatomical left and right separate. X points toward the character’s left in the reference pose, Y points up and Z points toward the front. Use open-source reference measurements or your own character. A silhouette by itself cannot supply reliable hidden joints.

For a shot, transfer the approved construction and fixed contacts to the production rig. Carry the same card through the action. Do not switch automatically among inferred elbow directions when the arm nearly straightens. Inspect the transition in the [rig](../../svg-agent-rig/SKILL.md). A still pose has no timing or balance guarantee.

## Read the score

The previous rules adapt the old leaning-arm and free-knee directions to the same inputs. The simple fit combines five directional cues with a fitted taper. The trained option uses the selected elbow, knee and contour rules. All three use the same body fit and camera. The fit estimates the bend from the hand or foot, the trunk and the reach. It estimates the two edges separately at three points along each limb.

The score compares 24 forearm and shin edge points with MakeHuman in one view. Lower is better. It does not evaluate acting, footwear, the face or the complete silhouette. Test the simple fit on difficult elbow turns, especially archery. Compare all three methods on Hip turn and Concentrate. The earlier method had lower mean edge error on those two poses. Free camera views, hand edits, new references and replayed recipes have no certified target score. For the exact methods and measurements see `examples/life/README.md` in SVG-Agent.
