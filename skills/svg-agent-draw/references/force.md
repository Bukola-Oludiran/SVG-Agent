# Natural poses and shifts of weight

Use this guide for an action that feels posed, weightless, stiff or disconnected. It applies to drawings, rigs and keys. These are original exercises based on Michael D. Mattesi, *Force: Dynamic Life Drawing for Animators* (2006). The 39 exercises in the engine cover the six chapters. Use them with the construction and [head](head-construction.md) guides. An arc can describe a weight shift. It cannot determine bone length or the actual force in a muscle.

## Start with an observation

1. State one visible fact, such as a low right shoulder. State the intention separately, such as listening. Test the idea by trying the action or by finding the preceding and following instants.
2. Draw the action small enough to read without a face. Compare two versions. Change the leader, direction or support in one version. Retain the one that best communicates the verb and preserves the observed contact.
3. Place the feet and any hand, seat, strap or other support on the stage. Distinguish a touch from a load. Imagine removing the prop. Which part would have to move first?
4. Rehearse a long stroke from the leading mass through the torso. Press into the main change of direction. Release through it. Carry the exiting direction into the next turn. Explain the turn by the incoming action, a joint or a resistance.
5. Try a bow on either side, then a crossing from either side. Choose the sweep that best joins the ribs to the pelvis in this view. Continue through the carrying knee to its support. Branch into the free leg. Add a separate route for a loaded arm. Leave a gap that makes the free limb readable.
6. Build through the gesture with one camera. Draw the hidden volumes. Mark the rib and pelvic axes, the compressed and stretched sides, and a cross section at each strong turn. A near cross section can own most of a short projected limb. Preserve actual segment length. Never obtain this pose by shearing the drawing.
7. Draw one confident contour against a quieter return. Stagger the main turns across adjacent shapes. Let the calf and forearm differ. Check which side is fuller from the joint and the view. Do not impose one curve on both sides of every limb.
8. Hang cloth from its anchors. Wrap seams around the underlying section. Group folds inside a bend. Leave a longer pull outside. Give a soft sleeve several small turns where a stiff sleeve takes one broad turn. Preserve the waist, the room in a boot and the approved character proportions.
9. Compare a small silhouette, the construction and a clean drawing at final size. Check gaze, support, negative space, the leading edge and the treatment of the far side. Redraw one weak passage from its cause. Compare the new result at the same size and angle.

## Find the relevant exercise

Use the printed ranges below with `Force p25`. The equivalent file page is `F42`. The PDF counter is 17 ahead of the printed number in this edition. The supplied file is unnecessary at run time. Each exercise has a drawing task, a check and a revision.

| Printed pages | Exercise | Test |
| --- | --- | --- |
| 1–22 | Intention, direction, pressure, applied force and leading edge | Can you place the next mark from the incoming one? |
| 23–53 | Four torso paths, legs, gravity, props, load, travel over form | Cover the details. Trace the action through both ends. |
| 55–95 | One to four point perspective, blind study, sections, overlap, foreshortening | Turn the view. Track both ends and the hidden continuation. |
| 97–140 | Shape and countershape, straight against curve, stagger, interpretation | Fill the figure. Read the action and the character from the edges. |
| 141–168 | Texture, suspended cloth, material, seam and costume | Remove a wrinkle. Retain only marks that explain the material or pull. |
| 169–192 | Observation, intervals, reversals, pairs and crowds | Draw the gap first. Let one figure or body mass lead the other. |
| 193–224 | Animal footing, suspended trunk, swimming, species, tail, wing and review | Mark each support. Locate the heel and wrist before fur or feathers. |

On location, take brief notes on what people actually do. For an exchange, draw the space between the people as a single shape. Look for work in the hands of an otherwise still person. Group a crowd by direction and spacing. For an animal, compare the whole foot, the toe and the hoof against the same floor. Balance the front and back pairs under the trunk. Use the trunk to show a swimmer's action. For a climber, show where the grip bears weight. For a bird, change the wrist before the feather tips.

## Run the exercise

Run the commands from this skill folder. Give each export its own new directory. Start with an upright, unmounted figure with free limbs. Preserve a commissioned rig or an existing grip by inspecting its rhythm in place.

```bash
./draw.sh construct learn 'Force p25'
./draw.sh construct lesson force-prop
./draw.sh construct exercise force-rhythm
./draw.sh construct draw sprint --step rhythm --out RHYTHM
./draw.sh construct force oru-ready --beat touch --pip --out TOUCH
./draw.sh construct force oru-ready --beat lean --pip --out LEAN
./draw.sh construct force ama --beat sit --side left --material soft --out STOOL
./draw.sh construct force oru-ready --frame 63 --out RELEASE
./draw.sh construct force replay --source RELEASE/source.json --out REDRAW
./draw.sh construct force ama --sequence listen --frame 39 --side left --out REACH
./draw.sh construct draw oru-ready --perform '{"force":{"beat":"lean"},"finish":{"mode":"line"}}' --out NATIVE
```

- Use `wait`, `listen`, `sit`, `touch`, `lean` or `push`. Use `--travel 0.4` with `lean`, `push` or `listen`. Choose a zero-based `--frame 0` through `--frame 107` in place of a beat for the 24 fps scene. Pip rides the hand through exposure 63. The first separate position is 64. Use `--sequence listen` for the second action. Compare frames 15, 39 and 61. The glance precedes the turn. The hand rises from the hip and curls near the ear. Keep both heels planted.
- Use `--path left-bow`, `right-bow`, `left-to-right`, `right-to-left` or `auto`. Left and right belong to the actor. This choice changes the guide. To change the body, change the action or the pose. Compare `--shape even` and `--shape trained` on the same view.
- Inspect `flow.svg`, `support.svg`, `volume.svg`, `silhouette.svg`, `ink.svg` and `color.svg`. Use `source.json` to rebuild these projected studies. In the offline studio, use **Source JSON** for the drawn frame or **Pose JSON** for the underlying figure and prop. Only the illustrated studies show the study costume and optional Pip. Use `plan.json` for the native editable figure and prop. Keep the actual character design for production. The native plan and the illustrated study have different contours.
- For another figure use `construct force PLAN.json --actor ID --beat wait --out NEW_FOLDER`. For an existing pose use `construct draw PLAN.json --step rhythm --out NEW_FOLDER`. In an editable figure, `rhythm.path` sets the sweep and `rhythm.leg` selects a branch. Use `construct schema performance` for a new pose request.

## Compare builds

For a measured static gesture and a choice of body types, open [the MakeHuman study](life.md). Use the Force action below for the timing of contact and release.

In the offline studio select **Hear a sound** and choose **Other actor** in the study view. Compare the high hip, elbow arc and ear contact. The actors use the same timing and camera angles. The engine obtains each hand target from that actor’s head and pelvis. It uses each build’s own limb lengths. For another cast member, keep the same action brief and change one variable at a time. Match tilt and support before judging contour. When using an external pose reference, reset the camera and match the ground plane. Keep the character design independent from the reference body.

## Check the elbow and knee against a rest rig

Use **MPFB joints** in the left studio pane. Start at frame 61 of **Hear a sound**. Turn the view to 55°. Inspect the bend in the arm before you look at the numbers. The rust ring shows the cast joint. The teal dot shows the second solve. Check whether the elbow clears the shoulder and the near edge of the chest. A small screen change can hide a large displacement toward the camera.

The comparison uses two fractions from the [standard MPFB rig](https://github.com/makehumancommunity/mpfb2/blob/master/src/mpfb/data/rigs/standard/rig.default.json). Measure shoulder to elbow to wrist and hip to knee to ankle in three dimensions. Skip the twist joints. Divide the second length by the sum of both lengths. For a posed reference use its actual joint centers. The standard file's default positions describe the rest rig only.

Use `segments.forearmShare` or `segments.shinShare` in a figure to test other fractions. They must be between zero and one. Preserve the total length of each limb. Keep the original camera. Check the hand contact and planted foot again. For a file on disk use `./draw.sh construct force ama --sequence listen --frame 61 --mpfb-rig rig.default.json --out ALTERNATE`. The two measurements travel with the new source and plan. The character library stays intact.

Use the alternate shape as a reference. Compare negative space, overlap and the acting intention before you change a design. A single rest figure cannot define the right proportions for the cast.

## Verify support and movement

The rig starts from the same free figure on each exposure. Set the pad in the initial frame. A bench anchor uses [x,y,z] in head lengths in that frame. Keep the heel pads on the ground. Solve the shoulder and elbow to the wrist. Keep the palm and sole in the same place as the pelvis moves. Check the actual contact drawings in the final camera. A close numerical reach cannot detect every collision or fold.

In `report.json` inspect `force.error`, `force.support.margin` and `force.support.bearing`. A positive margin places the estimated center inside the support area. `bearing.without` is the margin if the prop goes away. A negative result with a positive full margin gives a reason to keep the prop. `bearing.gap` compares the pad and the declared target. A touch or a detached pad does not count. `bearing.share` is the possible interval of vertical load on a level support. A missing interval means there is no such estimate. Divide world distances by figure scale for head lengths.

The estimate covers the figure alone. It assumes level, stationary supports and vertical reactions. It ignores prop mass, grip, torque, slip and acceleration. Verify the physical surface even when the declared pad is aligned, especially when `prop:false` suppresses generated furniture. In travel, inspect the next catch and the timing. Do not pull a moving figure back into static balance.

For an action reversal, let the ribs or the hips start the change first. Look for a crossover between opposed bows. For a lift, keep the object in hand space through the release. Transfer it to stage space at the same point. Check the first gap and direction. Inspect the frames before and after each change of overlap. Draw the moving forms again.

## Use the contour fit within its limits

The editable rule in `src/construction/force/policy.ts` assigns about two thirds of the bow to the chosen side. The calf has more overall fullness than the forearm. Use the actual flexion plane to choose that side. Fade the extra turn on a limb that points at the viewer. Inspect calves carefully. Four of eleven held-out contours got worse. The comparison measured deviations on the two edges of selected lower limbs with the stronger edge already identified. It says nothing about the quality of a whole pose. See `examples/force/README.md` in the checkout for the test and a way to reproduce it.
