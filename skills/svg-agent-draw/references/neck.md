# How the head sits on the neck

Start with one look direction and one reason for the turn. A small change in gaze can use the eyes alone. A nod carries the head. For a large change of attention, let the chest follow. Keep the far shoulder and the supporting hand where the action needs them.

## Draw through the junction

1. Turn the rib cage. Place the notch at the top of the breastbone between the collar roots. Mark the back of the neck where it meets the shoulders.
2. Draw the cranium through the hair. Find the underside of the back of the skull. Seat the head on the top of the neck inside that mass. Keep this pivot inside the head even when the ear is visible on the silhouette.
3. Mark the ear canal. Put the jaw hinge a little in front of it. Find the mastoid behind and below it. These two landmarks and the deep skull pivot have different jobs. Swing the lower jaw from its own hinge when the mouth opens.
4. Draw the nape from the back of the skull down into the shoulders. Let the surface flare near the base. On the front, keep a visible change of direction between the underside of the jaw and the throat.
5. Trace the sternocleidomastoid from the mastoid to the top of the breastbone and inner collarbone. Wrap its two lower attachments over the moving volume. Use a short tapered accent on the visible plane. Avoid two equal ropes.
6. Turn the camera. In profile, follow the jaw over the throat. In a rear three-quarter view, check the nape under the hair. From above, check which parts the chin and collar hide. Draw the overlap again from depth.
7. Compare a lift, a nod and a side tilt. A lift opens the throat and shortens the back. A nod covers the throat and lengthens the nape. A tilt compresses the near side of the bend. Check both shoulders before changing the width.

For anatomy, see [the skull landmarks](https://openstax.org/books/anatomy-and-physiology-2e/pages/7-2-the-skull) and [how the neck moves](https://www.ncbi.nlm.nih.gov/sites/books/NBK557555/). For the drawing method, see [the detailed head](head-construction.md) and [the shoulder](shoulders.md).

## Set the turn

Run the examples from the drawing skill folder. Choose a new destination for each drawing.

~~~sh
./draw.sh construct life oru --pose 23 --scarf none --azimuth -43 --elevation 2 --direct '{"neck":{"turn":[28,-18,-4]}}' --portrait --out LOOK
./draw.sh construct life --source LOOK/source.json --azimuth -127 --pass form --out NAPE
./draw.sh construct life --source LOOK/source.json --neck classic --portrait --out STRIP
./draw.sh construct life ama --pose 23 --azimuth 47 --move '[{"part":"neck","turn":[-14,4,6]},{"part":"head","turn":[0,3,0]}]' --portrait --out LISTEN
~~~

- `neck.turn` gives yaw, pitch and roll in degrees in the chest frame. A negative pitch raises the chin on an upright figure. Three links share the turn. The skull gets the full angle. The neck carries its pivot through space.
- `head.turn` uses world axes at the current skull pivot. Use it for a separate adjustment. The `--direct` order is body, chest, neck, head and contacts. Use `--move` to specify a different order.
- `--neck classic` restores the earlier painted strip. It leaves the supplied pose intact. Replay the same `source.json` to isolate the contour. To compare movement, compare a fixed pivot with a moving one at the same final head angle.
- `--portrait` adds `portrait.svg`, `portrait.png` and `portrait.json`. Check the ink with the costume and the scarf. Inspect `construction.svg` and `form.svg` separately. All Life passes share the [same head construction](turn.md) and cranial mount. For the color proof, specify `--pass color --portrait`. For a separate close-up, choose `--bust --quality detailed`.
- In the figure studio, open **Edit pose**. Choose **Neck**. Turn on **Guide**. Check the movement from two cameras. Select **Head** for a small adjustment. Export the recipe or the ordered moves.
- For a constructed figure with a local `head` turn, set `"neck":{"motion":"fitted"}` in its figure item. Keep the existing width, length and shoulder slope settings. The default for existing figure plans keeps their previous motion.

## Keep a measured bend

When the matching MPFB default rig is available, use `attach_neck(rig, sparse_card)` in `examples/life/neck/armature.py`. It reads both hidden joints and preserves axial twist. Save the returned card and supply it with `--cues`. This helps when a deep reach, a lean or a bent back makes the head direction ambiguous. Never infer a unique bend from the chin alone. The **authored** report label means the card already contains link controls. Keep measured inputs out of a blind comparison.

## Check a moving drawing

Use a fresh copy of the same source for each key. Animate the turn in three dimensions. Recalculate the face, near ear, jaw edge, throat and collar from the new view. Keep the attachment point in head coordinates. A screen-space shift or skew can make the skull slide.

Read `report.json`. The four positions in `neck.chain` run from the chest end to the skull base. The first and last are observed. Interior positions come from the fit unless `neck.source` says `authored`. Preserve the three `neck.lengths` through a directed turn. A small difference from `restLengths` can come from fitting to the observed endpoints. Review `fitLimited` if the proportions lie outside the fitted range.

The red line shows the rig controls, the dark joint shows the jaw hinge, and the green diamond marks the attachment behind the ear. The simple guide uses surface landmarks, and `jawPivot` is the rig's midline control. Use the detailed guide to inspect the lateral hinge on the constructed face. Three rig links approximate a flexible column. They do not count vertebrae.

In TypeScript use `neckTurnTo(source, target)` to keep a directed look on an existing shot. Apply that turn once to the source with `editLifePose`. Keep the body in the same pose for the conversion. Compare the three head axes in world space. Let the new pivot travel. Check hand contacts, the collar and the line of sight across the whole shot.
