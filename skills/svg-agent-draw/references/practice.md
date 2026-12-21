# Construct the drawing before the finish

Use this sequence for original forms, including a stylized head, a prop, a building or a moving figure. Use the approved design and the intended camera. For a color change, keep the existing construction. Scale the work to the change.

## Work from the whole to the part

1. **Draw the gesture.** State the action in one verb. Trace the line of force through the leading mass and the support. Check the action at thumbnail size. Locate the load on the foot or hand. For flight, trace the path of the center of mass. For an object, mark its main axis, base and purpose.
2. **Build the forms.** Draw the big boxes, wedges, spheres and cylinders through their hidden sides. Mark centerlines and cross sections at joints and changes of plane. Turn each section around its own axis. Join the volumes before fitting details.
3. **Set one perspective.** Fix the horizon, camera, target and ground. Project the near and far ends under that camera. Check parallel edges from the same direction against one vanishing point in a rectilinear view. Check the ellipse of each cut against its own plane. Locate props and the support in the same space.
4. **Check foreshortening.** Keep the model lengths. Project both ends and the intervening cross sections. Trace the nearer edge across the farther one. Terminate the hidden contour at the overlap. Check the remaining negative space. If the action disappears, test a change of pose or camera within the brief.
5. **Fit the smaller forms.** Set the skull, face wedge and jaw in one frame. Seat eye spheres in the sockets. Wrap the lids on the spheres. Use the projected bridge to hide the far eye only where the surfaces overlap. Wrap the mouth on the dental arches. Fit the costume to the moving body.
6. **Check the finish.** Inspect plain ink, silhouette and shadow groups at delivery size. Use line weight for contact, overlap and depth. Keep the lit edge light when the design permits it. Compare the final paths against the same projected forms. Repair the first wrong volume and rebuild the dependent paths.
7. **Check motion.** Inspect the extreme, a breakdown, both sides of an overlap change and the release. Track the load, bone lengths, grip and supporting surfaces. A visible gap or unstable contour in the final frame needs a drawing correction even if all the landmarks pass.

## Isolate the effect of the camera

Open **Turn one solid** in the drawing study. It uses the engine camera on a cylinder four units long. This separate exercise keeps the form and the target scale fixed.

1. Set **Turn** to 0°. Check the full length of the axis. Follow the sections in the overhead view.
2. Set it to 60°. Half the length lies across the picture plane. In the near camera, the projected axis measures about 54.5% of its side view.
3. Select **2× farther**. Keep the angle fixed. Compare the end sizes and the projected axis.
4. Select **Parallel**. The end sizes match. The projected axis measures 50% of the side view.
5. Select **Near** and turn to 85°. Switch off **Draw through**. The cap hides the entire side before the two projected centers coincide.
6. Reverse the turn. Identify the edge that now hides the other end. Apply the same test to the nearest and farthest forms in the shot.

## Test a real plan

Run these commands from the drawing skill. Give each study a new destination. Omit the ID for all items. A selected ID filters the measurements while the other objects stay in the scene.

~~~sh
./draw.sh study NEW_FOLDER plan.json actor-id
./draw.sh head HEAD_FOLDER plan.json actor-id
./draw.sh study --check
~~~

Use the first command with a single-view construction plan. Use the second for the whole head before adjusting a feature. With no plan, `study NEW_FOLDER` runs a sample reach. Use the sample to learn the method. Check the actual subject separately.

1. Open `index.html`. Inspect the action, blocks, depth, through lines, contours and shadow as applicable. Open a drawing to inspect the SVG. Check warnings and omitted passes.
2. Read `projection.txt` and `observations.json`. Model length is the distance between the named points. The transverse fraction is the component across the camera divided by that length. A value of 1 means the axis is parallel to the image plane. A value near 0 means it points along the viewing axis.
3. In a perspective view, compare the same pose at twice the camera distance. The lens changes to keep the target plane at the same scale. A change in pixel length or relative size comes from projection. At a fixed orientation, the transverse fraction stays constant. A long lens can still show strong foreshortening. Parallel views keep scale constant with depth. Curved views require local inspection.
4. Check the visible contour, crop and contact in the actual shot. For camera movement, check the [edges of the camera view](../../svg-agent-direct/references/shot.md#check-the-edges-of-the-camera-view). Endpoint distances include hidden parts. A near hand can cover the forearm. A visible sliver of the far eye can disappear between adjacent poses. The measurements alone cannot prove visibility.
5. Save the plan and the corrected drawing together. Repeat the check after changing the camera, limb direction, principal proportions or final contour. For custom rendering, inspect the final image beside the matching construction. Identify any approximation that affects the result.

For the figure, use [figure construction](figure-construction.md). For the full face, use [the head workflow](working-methods.md#construct-the-whole-head). For acting, design, staging, ink and shadow, use [the six drawing lessons](six-lessons.md). Find other methods in [the engine guide](engine.md).
