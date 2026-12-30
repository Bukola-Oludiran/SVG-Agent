# Draw the shoulder in motion

Use this study when the arm looks pasted on, the neck pinches, or the torso turns with a reaching hand. The `construct life` renderer uses this fitted construction for new drawings. For a close-up, keep the detailed portrait and use the same head frame throughout the comparison.

## Check the figure

1. Decide which hand bears weight. Set its contact first. Mark the direction of the pull or push.
2. Open `construction.svg`. Follow the open circle at the collar root through the diamond to the round arm socket. Orange marks the nearer side. Teal marks the other side. Each chain turns independently.
3. Read the diamond as the intermediate pivot in the MakeHuman rig. Its cue name is `Scapula`. It is a control point. Use the rear rib surface to construct the full shoulder blade.
4. Open `form.svg`. Check how the neck slopes into the deltoid. Follow its cap down the arm. The two section lines turn with the upper arm. Check both the front and back folds at the armpit. They overlap differently when the arm rises.
5. Turn the camera toward the back. Verify that the socket stays below the shoulder surface. Check that the collar root stays with the chest while the arm reaches. A tilted torso can put the two shoulders at different heights.
6. Open `drawing.svg`. Follow the shoulder into the sleeve. A seam can turn across the surface. A heavy contour belongs where one form hides another. Avoid closing a circle around the head of the humerus.
7. Look at the pose at reading size. Keep Oru’s fitted jacket and Ama’s loose smock distinct. Do not reduce the shoulder or waist to match another build.

## Use the controls

The commands below run from `svg-agent-draw`. Give each command a fresh output folder.

~~~sh
./draw.sh construct life ama --pose Overhead --azimuth 37 --elevation 6 --out RAISED
./draw.sh construct life --source RAISED/source.json --azimuth 136 --pass form --out BACK
./draw.sh construct life --source RAISED/source.json --shoulders classic --out PREVIOUS
./draw.sh construct life oru --pose Perch --direct '{"leftHand":{"by":[0.36,0.55,0.29],"shoulder":"follow"}}' --out OFFER
./draw.sh construct life oru --pose Perch --move '[{"part":"chest","turn":[-1.7,4.8,14.1]},{"part":"rightHand","to":[-0.975,-0.26,-0.79],"shoulder":"brace"}]' --out SUPPORT
./draw.sh construct life ama --pose Wave --move '[{"part":"leftShoulder","collar":[6,2],"socket":[9,4]}]' --out ADJUST
~~~

Use `--direct` for a hand displacement. The default response is `follow`. The solver moves the shoulder and checks reach, then saves the moves for replay. Use `fixed` to retain the captured socket. Use `brace` for an intentional support. This is an artistic adjustment. Check the contact and balance yourself.

Use `--move` for a precise target or rotation. Raw hand moves preserve their original behavior and keep the shoulder fixed unless you set `shoulder`. Manual `leftShoulder` and `rightShoulder` moves turn the links around their pivots. Each pair gives lift and forward sweep in degrees in the upper chest frame. Positive values raise the link or bring it forward on either side. These rotations preserve both link lengths and leave the wrist target in place. They can make a target unreachable.

Check `unreached` in the command output or `report.json`. It lists gaps over 0.00001 rig units after the solve. A gap on a planted hand calls for a chest turn, shoulder adjustment or closer target. Use `parts.leftArm.residual` or `parts.rightArm.residual` for the exact amount. Review `reachLimited` to see which directed requests the solver changed. Inspect `shoulders.pivots` and `shoulders.fitLimited` if a body falls outside the learned range. A wrist alone cannot select a unique elbow plane. Set `--poles` when the pose needs a different bend.

## Check a hand in front of a face

Start with Oru in `Beckon` at azimuth 57° and elevation −15°. Turn the camera to −123° and 15°. The near sleeve must hide the corresponding part of the head. In the reverse view, the head must hide the sleeve. Verify the transition in `form.svg` and `drawing.svg`. Keep the hand and sleeve connected at the wrist.

## Adjust a shoulder while holding the wrist

In the offline study, select the arm. Open **Adjust the right shoulder** or **Adjust the left shoulder**. Raise the collar first and then sweep the socket. Compare the shoulder slope with **Joint guides** on and off. The angle labels show the actual change when the elbow reaches its bend limit. Use **Save source** to keep the result for `--source`.

With the TypeScript API, call `shoulderPivot(pose, side).planted([lift, forward], [lift, forward])`. The first pair turns the collar. The second turns the socket. Use the returned `collar` and `socket` angles in a shoulder move. A `fraction` below one indicates that the wrist limited the turn.

## Know the limits

The engine estimates adult rest shape from measurements and blends up to four bone motions per vertex. Body contact, muscle contraction and fabric simulation still need artistic judgment. An overhead pose can hide a badge as the arm turns. Do not paste it back over the face or chest.

The `--compare` score still measures forearm and lower leg edges. Use the separate shoulder study to evaluate the collar, socket and sleeve. The `--shoulders classic` switch restores the earlier garment and chest frame. It does not undo edits already baked into a saved pose.
