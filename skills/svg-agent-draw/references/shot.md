# Draw a new shot

Use the shared file names in `docs/SHOT-HANDOFF.md` under `SVG_AGENT_DIR` (default `~/Code/SVG-Agent`). Carry the brief and camera size into `brief.md`. Put the reusable source in `source/` and record art decisions and missing views in `review.md`. The worked example uses a moving signal lamp. Use the user's own subject.

## Read the shape first

1. Check a solid subject mask against a plain ground. Separate hands from the face and leave space for the action's destination. Remove the background from a proof copy if the silhouette is a black rectangle.
2. Group light, middle and dark. Reduce to 112 pixels wide. Follow the largest value contrast to the focal point. If a background edge competes, lower that contrast first.
3. Set the eye line and vanishing direction before adding seams or reflections. Use the M76 perspective guide for related ellipses, receding planes and hard props. Check the orientation of a palm in the same view.
4. Use a continuous tapered liner for a long contour, a fixed chisel nib for a rim, and spaced dry marks for rough cloth. Use the M73 brush sheet to compare the same spine at final scale. Keep pressure knots sparse. For M74 shape editing, inspect anchor IDs before moving a handle. Save the edit and undo recipe. Read the matching sections of `docs/ILLUSTRATION.md` for the source format.
5. Separate base color, cast shadow, reflected light and specular marks. Use M75 shade comparisons to check which edges receive the key. Reserve near-white for a few hard highlights. On a curved transparent surface, thicken the rim, vary edge thickness and let some of the background show through. Keep glints attached to the object unless the light direction changes.

## Pass to rig

Save `source/art.svg` with a `0 0 width height` view box. Keep the original MoonXML or generator when applicable. The draw wrapper compiles MoonXML and JSON IR. Use the rig wrapper's inspection mode on native SVG. For the single-shot builder, use paths, groups, basic shapes, clips, masks and local gradients. Use explicit presentation attributes and unique IDs. Keep each editable gradient private and name the stops that will change. Separate color targets from the lighting pass. Keep the hand behind the prop and the covering fingers in front where the grip demands it. Record local grip points and any hidden art that needs another drawing.

Check a full-color frame, a grayscale thumbnail, the isolated silhouette and a focal crop before polishing texture. Repeat at the most foreshortened pose. Avoid building a new set of features from presets when a few original curves can carry the likeness.
