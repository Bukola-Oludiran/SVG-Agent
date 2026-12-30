# Construct a figure from gesture to contact

Use this guide for a standing pose, a reach, weight transfer or an anatomy study. Use the local SVG Agent engine. All drawing plans remain editable. Keep the same camera when comparing a rough with its contour. Save a neutral unlit view before changing light, fabric or hair.

## Build the gesture first

1. Mark the action from the head through the pelvis to the supporting foot. Check the silhouette at thumbnail size.
2. Give the rib cage and pelvis separate centerlines. Wrap a cross-section around each mass. Decide which side of the waist stretches and which side compresses.
3. Mark the outer ends of the collarbones and the high points of the pelvic crests. Compare the tilt of these two axes.
4. Turn the head around its seat under the skull. Check the nose and the angle of the chin against the new shoulder height.
5. Carry the upper arm from the socket. Set the elbow hinge before rolling the forearm. Attach the legs inside the hip sockets.
6. Establish the palms, the ball of each foot and the ground. Verify the grip and the supporting pads. Only then select the edges to show in ink.

For a new figure, add `"physique":{}` to the figure item to use the articulated torso and pelvis. A figure with `neck` or `face.planes` also gets the skull mount, shoulder and arm attachments. A classic plan with none of those controls retains its original construction. To change only a drawing step, preserve the figure settings.

## How the head sits

Find the small pivot beneath the back half of the skull. The back of the neck reaches the occipital mass. Leave the underside of the jaw free in front. The mastoid lies behind the ear canal. Keep it separate from the hinge in front of the canal, the ear lobe, the angle of the jaw and the junction of the jaw with the lower skull.

Run each sternocleidomastoid down from the mastoid. Split its lower attachment toward the manubrium at the top of the breastbone and the inner clavicle. Check the notch between the collarbones from the front. At the back, locate C7 and spread the trapezius toward the shoulders. In a turn use the head's local axes inside the rib cage frame. In a nod the seat moves a little with the cervical column. Inspect one profile, one turn and the nape.

For a figure plan, add `"neck":{"motion":"fitted"}` and set `head` to the local turn. This uses [three measured neck links](neck.md) for the movement. Omit `motion` to keep an existing figure plan unchanged. A standalone bust has no independent chest turn.

The other `neck` controls are `length`, `width`, `advance`, `throat`, `muscle` and `slope`. Set `slope` to `fitted` or `simple` to compare the shoulder transition. On a standalone head use `bust:true` with `planes`, or provide `neck`. Look for `neck-construction`, `atlas`, `c7`, `nape`, `occipital-anchor` and `head-neck-seam` in the control report. The seam count measures contact against the head mesh. Check the visible contour too.

## Adult variation

`physique.template` selects `neutral`, `female` or `male`. These are adjustable examples inspired by figure studies. Individuals vary widely. Do not infer identity or impose one set of ratios on every person. Preserve a named character’s model sheet and the user’s direction. Keep height, stance, camera and head identical when comparing construction differences.

| Editable structure | Controls inside `physique` |
| --- | --- |
| Neck, shoulder frame and cage | `neck`, `shoulders`, `cage`, `lowerRibs`, `chestDepth` |
| Basin and joint positions | `pelvis`, `pelvicHeight`, `pelvicDepth`, `inlet`, `sacrum`, `socketSpan`, `pubicArch` |
| Soft tissue | `waist`, `seat`, `pectoral`, `breast`, `breastLevel`, `breastSpread` |
| Limb mass | `upperArm`, `forearm`, `thigh`, `calf` |

An explicit control replaces that template value. Most are factors applied to the authored frame. `pubicArch` uses degrees. `breast` is added projection in head units. `breastLevel` is a station along the trunk. `breastSpread` is a lateral fraction of the half width. Read `construct schema figure` for bounds. Inspect `body-construction` for the measured shoulder, cage, crest and waist spans in world units. A change in `shoulders` need not force a change in `cage`.

Build the cage as a sloping egg with a raised front costal arch. Spread the pectoral layer over it. Add the breast on that layer and allow the raised side to pull up and flatten. In profile compare the base, muscle and skin. At the waist keep space for the sides to shorten independently. The pelvic basin has two wings, an inlet, a central sacrum, a pubic arch, two seat contacts and two sockets. Check the view along the inlet. Use a true front view in the frame of the basin to measure the arch angle.

## Raise the arm and keep it attached

1. Work in the turning cage. Find the inner end of the clavicle near the sternum. Swing the outer end without changing the length of the bone.
2. Turn the triangular shoulder blade upward. Follow its lower point out around the ribs. Check the socket below the acromion. A rear three-quarter view makes this easy to see.
3. Put the humeral head into the socket. Wrap the three parts of the deltoid from the outer clavicle, the acromion and the spine of the blade to the lateral shaft. Preserve the shoulder cap as the upper arm passes horizontal.
4. Unfold the pectoral fan from the sternum toward the upper arm. Its lower border forms the front fold of the armpit.
5. Bring latissimus dorsi from the lower back toward the arm. Join the rear fold to teres major near the blade. Check the hollow between the folds from below. Keep the small opening between arm and neck when the pose calls for it.
6. Check rest, just below horizontal, just above horizontal and overhead with a fixed camera. Look for a square corner under the arm, a detached shoulder, a back line that stays still or a wrist that flips. Fix the joint, fold or transverse frame before refining the contour.

Use `leftArm` or `rightArm`. `spread` lifts sideways. `swing` tips the motion ahead or behind the chest. `swivel` directs the elbow plane. `bend` closes the elbow. `pronation` rolls the radius toward the palm. Use `shrug` only for an additional shoulder action. The shoulder movement is an artist's approximation. It includes glide around the rib cage, upward rotation and tilt.

For a deliberate reach, specify `"leftArm":{"raise":{"elevation":146,"plane":32},"bend":24,"swivel":-12,"pronation":63}`. Measure elevation from the downward vertical of the rib cage. The plane starts at the side. A plane of 90° points forward. Keep elevation fixed while turning the plane to compare side, diagonal and forward reaches. In a forward reach the inner border of the shoulder blade slides away from the spine. View the back and the top. In a high reach the biceps runs between the two folds, then under the front of the deltoid. Preserve a concave cross-section between the front fold and the thicker rear fold. Use the shoulder study to check the width of this hollow. Hide the guides and see whether the overlaps still read.

The `raise` control takes priority over `spread` and `swing`. Use `reach` with `target` and `pole` when a fixed wrist contact must take priority. The shoulder then follows the solved upper arm. Do not estimate its height from the hand alone. If the hand cannot reach, inspect the reported miss and change the gesture or the target.

In `report.json` look for `left-shoulder-girdle`, `left-arm-deltoid-form`, `left-arm-axillary-folds`, `left-arm-pec-insertion` and `left-arm-lat-insertion`. Replace `left` with `right` for the other arm. Check the relation of both folds to the raised arm. Their actual shared surface contributes to the silhouette.

### Cut through the lower tip of the blade

Use `--step shoulder-map` and inspect `controls[actor]["left-blade-section"]`. The cut lies across the torso in the local rib frame. The ring of skin rises asymmetrically, so use the sampled cut through the tip. A fixed row of points on the torso can give a different height. `clearance.ribs` and `clearance.skin` are radial distances in world units. Both should be positive, `complete` should be true, and `covered` should be true for this study. Check the upper corner and the root of the scapular spine against the back separately. The lower tip test cannot verify the entire shoulder.

In Figure Studio, select **Ribs**. Compare **Rest**, **Level** and **Overhead**. Follow the blue point around the same side of the rib cage. The section always looks down the trunk. Compare the **Shoulder** view from behind. The dashed shape shows the relaxed blade. A shrug changes the room between the shoulder and the neck. Preserve the rigid triangle, the collarbone length and space for the spine. In **Armpit**, look up at the hollow between the two folds. Then check the same pose in **Ink** with and without sleeves.

The [shoulder motion study](https://pmc.ncbi.nlm.nih.gov/articles/PMC2841046/) describes the moving shoulder girdle. [The scapulothoracic review](https://pmc.ncbi.nlm.nih.gov/articles/PMC10078813/) discusses rotation and tilt. [Texas Tech's axilla guide](https://anatomy.ttuhscep.edu/schemes/axilla_ans.html) identifies the front and back folds. These sources inform the construction. The angles and clearances are drawing choices.

## Elbow, forearm and hand

Start with the hinge. The two epicondyles and the olecranon line up across a straight elbow in the rear view. When the elbow bends the tip moves out of this line. The biceps and triceps peak at different stations. Keep a wedge for the brachialis. Group the forearm into flexors, extensors and the outer ridge.

The ulna is wide near the elbow. The radius broadens near the thumb. Turn the radius around the ulna. Check the two bones when the palm faces forward, sideways and back. A straight elbow still needs a pole. Use `left-arm-forearm` to compare the wrist, the elbow triangle and the curve of the radius.

Start the palm at a wrist block. Raise its roof near the middle knuckle. Fan out the metacarpals. In this hand design the carpal region takes one sixth of the unit hand, the metacarpal region takes one third and the middle finger takes half. A finger uses a 9 to 6 to 4 length progression. Attach the thumb as a separate wedge with its own plane. Look at the knuckle arc and fingertip arc after foreshortening. For a grip solve the contact first. Draw the construction through those solved joints. Keep every pad and object attachment in place.

## Hip, leg and foot

Lead the femur out from the hip socket to the greater trochanter. Aim the main shaft back toward the knee. Compare the inner and outer thigh and carry the diagonal sartorius across the front. Wrap the patella over the hinge. Stay aware of the flatter shin against the calf mass. Offset the two calf peaks. Taper to a narrow Achilles tendon above the heel. Follow the fibula to the lower, outer ankle.

Build the ankle fork around the talus. Give the heel its own block. Use an instep wedge and a separate toe block. Turn the toe row across the direction of travel. Check two segments on the great toe and three on the smaller toes. Compare the inner and outer longitudinal arches, the transverse arch, and the three support pads at the heel and the first and fifth metatarsals. Test the side view at ground level.

The support polygon is a drawing aid for held poses. For a planted foot set `plant.at`, `plant.pad` and `plant.pole`. Check reach error, pad height and the balance report. An airborne pose can leave the ground intentionally. A lifted heel is not a three-point plant.

## Check the hollow from below

Use a low oblique camera along the lifted arm. The chest edge turns into the front fold. The rear fold comes up from the back. Look for a change in depth between them. Follow the outside surface where the torso, joint or arm covers part of that bridge. With a fitted sleeve, mark the seam and allow the cloth to cross the hollow.

1. Run `construct folds raised-arm --side left`. Use anatomical left or right, independent of the view.
2. Compare the three cuts. Their stations run from the chest toward the upper arm. Choose a station between 0.25 and 0.75 with `--at 0.5`. For multiple cuts use `--at 0.34,0.5,0.67`.
3. Read the state. A closed arm has no connecting surface to cut. A covered or smooth section has no measured pair of banks. Draw a hollow only where the edges separate. Check overlap from the chosen camera before adding marks.
4. Use `--json` for the samples. They run from front to back. Each sample gives a world point and the surface that forms the local outside edge. Depth is the distance along the outward axis from the hollow to the line between banks. Span is the distance along the section width. These are model units.
5. Inspect the unlit contour. A section is a cut through the local shoulder surfaces. A forearm, costume or prop can hide it in the final drawing.

The engine intersects each plane with the triangles of the trunk, girdle, shoulder, upper arm and connecting surface. It samples the outer edge at up to 97 widths. The section axes come from the body. A fitted sleeve adds a gusset and a sleeve cap. The cut stays fixed when the costume changes. Compare the same `at` and `x` coordinates on two versions of one pose. A sleeve with a smaller `y` than the body has crossed the skin along that ray. Check the full width of the fold. The midpoint alone can miss this error.

For a costume, bind the drape from shoulder through elbow to wrist with a fitted crown. Keep the ends of the gusset on the chest and arm. Give the middle room to span the hollow. Its smoothing may lift the fabric, but must not cut down either ridge. Ease the fabric back onto the body as the arm closes. Test a side lift, a forward reach and an overhead reach. For Oru, compare `construct folds key-flight --actor oru --json` with the corresponding undressed figure plan.

These measurements describe the drawing model. They do not define a human range of motion. The script at `examples/construction/figure/verify-sleeve.mts` tests the joins across both sides and three body templates.

## Inspect one study at a time

```bash
DRAW="$HOME/.codex/skills/svg-agent-draw/draw.sh"
"$DRAW" construct draw plan.json --step sweep --out gesture
"$DRAW" construct draw plan.json --step figure-map --out masses
"$DRAW" construct draw plan.json --step shoulder-map --out shoulder
"$DRAW" construct draw plan.json --step arm-map --out arm
"$DRAW" construct draw plan.json --step contour --out ink
"$DRAW" construct inspect plan.json
```

Use fresh output folders. `--step` selects a pass. `--stage` chooses a camera. Use `neck-map` for a neck study. Other local passes are `torso-map`, `pelvis-map`, `hand-map`, `leg-map`, `foot-map` and `support-map`. Hand and foot studies can also stand alone. In a figure, keep the same lens and crop around the part when comparing steps.

The source studies are Hampton PDF pages 87, 98–113, 118–126, 135–152, 166–183, 184–207 and 208–216, plus Lee and Buscema PDF pages 40–43 and 50–53. Use the examples to understand the relationships. Invent fresh silhouettes. See the training notes in the checkout for evidence and source links.
