# One head in every view

Use one `life-drawing/v1` recipe for an actor. Keep its body, camera, expression and gaze when changing the rendering pass. The head, eyes, teeth, moving jaw, ears, hair and accessories come from the same construction. The fitted neck uses the skull attachment. The jaw has its own hinge.

## Draw the comparison

Run these commands in the drawing skill directory. Use a new folder for each result.

~~~sh
./draw.sh construct life oru --pose 23 --scarf none --azimuth 32 --elevation 5 --expression happy --quality detailed --pass color --bust --out LOOK
./draw.sh construct life --source LOOK/source.json --pass structure --bust --out GUIDE
./draw.sh construct life --source LOOK/source.json --pass flat --bust --out FLAT
./draw.sh construct life --source LOOK/source.json --pass shadows --bust --out VALUES
./draw.sh construct life --source LOOK/source.json --azimuth 122 --bust --out BACK
./draw.sh construct life ama --pose 23 --scarf none --azimuth -32 --elevation 5 --expression listen --quality detailed --pass color --bust --out LISTEN
~~~

- `drawing.svg` is the full figure. `--bust` also writes `bust.svg`, `bust.png` and `bust.json`. The fitted close-up includes the upper jacket and dress collar. Use the full figure for hand contact, props and trailing cloth.
- `--quality standard` and `--quality detailed` change contour sampling. Use detailed color for a close shot. Standard quality keeps the same head and pose.
- `--pass` accepts `structure`, `form`, `silhouette`, `lines`, `ink`, `flat`, `shadows` and `color`. For an extra ink proof on the portrait drawing board, add `--portrait`. With an explicit `--pass color --portrait`, the extra proof is in detailed color.
- Set `--blink`, `--mouth` and `--strength` from 0 to 1. A blink of 1 covers both irises. Use `--gaze '[0.3,-0.1]'` for the two eye controls. Omit a control to follow the expression or keep a value from a saved recipe.
- `construct force` uses the same head for named Oru and Ama studies. Keep the Force study's pose and costume. Use `--quality detailed` for its close contours. Neutral studies retain their own design.

## Check the construction before painting

1. Compare `structure` with `flat` at the same angle. Find the base of the skull, ear canal, jaw hinge and throat. Check how the collar covers the neck.
2. Follow the cheek from the cheekbone down toward the jaw. The dental arch supports the lips. Its outer edge must fade into one broad cheek surface before the side of the face. A second lip-shaped patch beside the mouth can come from the surface itself.
3. Hold the expression still. Remove color and cast shadows. Move one light over the unpainted surface. If the patch persists, inspect the surface normals and the depth across the cheek. Keep the central profile, lip corners and tooth rows fixed while testing a cheek correction.
4. Check the far lid against the bridge. Test one full blink. Move through both profiles one degree at a time. Check the glasses against the nose and the hairline above the nape.
5. Compare the open and closed mouth under the same light. Check the opposite cheek. Keep the jaw hinge separate from the neck pivot.

## Animate a full turn

For a camera study, orbit a fixed pose. For a performance, rotate the actor through the turn. Let the eyes lead and the chest follow a limited [neck turn](neck.md). Rebuild every exposure from its source. Keep the camera still. Never twist the neck through a full circle.

In the SVG Agent checkout, see `examples/life/turn/README.md`. `performance.mts` sets gaze, blink, mouth, neck and body timing. `orbit.mts` measures steps through a full turn. `surface.mts` records normals and measures the second rise in brightness. Compare the end pose to the start, then play the last frame directly into the first. Avoid a duplicate end frame.
