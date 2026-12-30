# Drawing contact and follow-through

Use this method for an arrival, a tool on a moving surface, a mechanical animal or a change of camera. The working example is *The Last Minute of Night* in `examples/life/keeper`. The rig functions live in `src/construction/keeper`.

## Give the action a cause

1. Start from the previous action. Check the outgoing frame, including the pose, the focus of the eyes and the position of the prop.
2. Let one actor come to a stop first. Give the other a separate last step.
3. Show the obstruction clearly. Return to the same angle when the action succeeds. In the film, compare frames 331, 368 and 763.
4. Let the eyes start a decision before a hand moves. Use different timing for the partner. See the change in focus on frames 391–465.
5. Hold the contact long enough to see it. Let the spring, catch or surface move under the load. Give it room to rebound.
6. Show a consequence at a different scale. A single spark releases a clock. The opening eye reveals the people who woke it.

## Stop a moving figure

- Place all prints in the set before choosing a lens. Use each actor’s own stride and build. Shorten the final steps and widen the base under the pelvis.
- Call `arrival(path, run, at)` on the checking heel strike. Give it another short step on the same level and two spare marks. Use the returned `sample(t, bearing)` with lateral shift, height and advance in head units.
- Keep the checking heel fixed as the last foot advances. Follow the toe roll until `flatAt`. After the roll, verify both heels and both toes against the original floor marks. Project them through both the figure and the camera.
- Keep the supporting legs at their fitted lengths. Blend the pelvis and ribs in the final support frame. Let the shoulders, forearms and fabric continue to move as the legs settle. Check a bent wrist in the hand frame. Change the orientation of the object before adjusting the wrist limit.
- For a key, keep three points under pressure. Measure the finger surfaces and the bosses again after each change. A painted highlight cannot establish contact.

## Attach a moving tool

1. Use a right-handed, orthonormal basis for the moving object and another for the target. In `docking(from, to, tip, goal, gap, extent)`, give the gap in the target basis and the scale in target units per tool unit.
2. Draw the target first. Get its goal from the same geometry that supplies the visible edge. The clock hand uses `keeperTime(t).spark`. The jewel uses the local position in Ama’s grip.
3. Build the beak from its hinge and tip. Rotate and scale the whole bird to solve the contact. The root moves freely. Keep the wing, bill and tail poses independent.
4. Close the gap along three axes. Preserve zero separation for every loaded row. Check separation on the previous and next row. Test both the 3D miss and the distance between the independent screen projections.
5. Inspect a clean pass before adding light. Check a second camera to catch a false overlap. During the release, move the carried point with its new owner.
6. For the whale, rotate the spine links and both fins in sequence. Attach the edges and joints to the same rings. Delay the trailing edge and flukes. Keep the clock and town fixed to the main shell. Apply the same length test to each fish.

## Keep a hand clear of the body

Choose the relation for each pair. A free hand needs space. A brush may slide on a surface. A loaded pad must keep the same material point and positive pressure. None may cut through the surface. Exclude only the sewn join at the armhole. Keep the rest of that sleeve in the test.

Use `src/construction/contact` with the travel rig. Place the elbow and wrist in the moving chest frame. On an inward sweep, bring the elbow forward before the palm crosses the belt. Let the clavicle follow. For a low hand, open the elbow to clear the hip. Preserve both bone lengths. Move a carried key and its gripping hand as one unit. Solve the free fingers around the teeth.

Check the still and the full movement from the draw skill folder.

```sh
./draw.sh construct keeper dawn --check --frame 431
./draw.sh construct keeper dawn --check --frame 391 --through 465 --samples 4
```

Read `contact.arms` for the correction and `contact.crossings` for the surfaces. Check `contact.problems` as well. A boot can lose support without cutting another surface. A negative result at one instant says nothing about the next instant.

If a pair crosses, adjust the approach and release. Keep the camera, light and frame clock fixed for comparison. Inspect from above and play at normal speed. Watch for a sudden jump when the closest obstacle changes. Recheck the grip, foot pivots and partner's sleeves, including parts outside the crop. Start a fresh take when the rig changes.

## Check the entire figure in the set

1. Name the moving part, obstacle and intended relation. Separate clear motion, permitted contact and support. Exempt only a real sewn join, pivot or attachment. Check hidden parts before projection.
2. Build the actual head with the current jaw, hair, eyes and accessories. Test the collar and pin. If the head lowers, let the top edge of the collar bend locally. Keep the jaw pose and lower seam. Check the other actor in world coordinates.
3. Register fixed prints on a finite surface. At heel strike test the heel. Test both ends while the sole is flat. During toe roll test the toe. Route the recovery ankle past the opposite boot and trouser leg. Let the correction fade to zero before the next print. Check the complete shoe, including the turned cuff and far edge of the sole.
4. Attach the knot to the outer layer. Let each free tail leave its own side in the waist frame. Check the tails against each other and the body. Fit the apron and coat separately over the rising thighs. Keep the loose part below the sewn band in the test. Use open geometry for an unlined badge or a strip.
5. Give each solid obstacle an origin, heading and dimensions in set units. Use the hollow arch for the moon gate, boxes for its posts and actual surface heights for the bridge and turntable. Check the inner edge, outer edge and depth. Never close the opening with a rectangle. Test a raised rim or a missing floor to make sure a bad pose fails.
6. Use the same construction for lines, flat color, shadows, silhouette and detailed color. Inspect the original and revised movement with a matched lens. Rotate both models together to see a hidden crossing.

From the draw skill folder, use these checks for a boot pass, the gate, a rising knee and the chin.

```sh
./draw.sh construct keeper dawn --check --frame 35 --through 37 --samples 16 --swept boots
./draw.sh construct keeper dawn --check --frame 69 --through 80 --samples 4 --swept walls
./draw.sh construct keeper dawn --check --frame 117 --through 122 --samples 8 --swept hem,skirt
./draw.sh construct keeper dawn --check --frame 417 --through 431 --samples 4 --swept collar
./draw.sh construct keeper dawn --check --frame 16 --through 22 --samples 4 --swept sash
./draw.sh construct keeper dawn --check --frame 427
```

For a still, inspect `contact.environment.people` for support, slip, collar movement, clearance bounds and material checks. For a range, inspect `stage`, `faults` and `crossings`. Check the sample count. Actor-free shots have no character samples. The sweep uses moving spheres and cloth points between samples. It resets at a cut. The actual surfaces are checked at each sample. Increase the sample count near rapid motion. A zero lower bound on clearance calls for a closer look at the geometry.

For close sleeves on two actors, read `stage.armReviews`. A negative estimate means that the protective volumes overlap. The engine checks the moving triangles on a shared time interval. A positive `bound` with `clear: true` certifies separation along those straight vertex paths. Treat an unresolved interval as a fault. Do not shrink a sleeve, hide the overlap or relax the test to clear a warning.

For a close pass, add `--swept all` or select the relevant surfaces. Read `stage.panelChecks`. Start from the interval given by `from` and `to`. Check `closest`, `unresolved` and the actual drawings. The boot, jaw, sash and hem checks compare moving triangles. The skirt check excludes its sewn edge. The wall check uses boxes around the whole motion, so a narrow passage may need review. Keep an unresolved interval as a fault. A positive bound applies to the straight paths between solved poses. It is a lower bound on separation. The deck and all head accessories still require the ordinary pose checks.

Before exporting a Keeper scene after timing edits, run `python3 examples/life/keeper/check_exposures.py "/path/to/OpenToonz/scenes/The Last Minute of Night.tnz"` from the engine root. It checks the actual exposure calls and compares registered PNGs with their construction records. A mixed pose can require a new solve even when the cels look aligned. Recheck peg, camera and FX edits separately. Use the supplied *Exposure edits* scene to verify that the test catches a missed bill contact and a held character under another camera.

## Direct a retake

Run these from the `svg-agent-draw` skill folder. Each output directory must be new.

```sh
./draw.sh construct keeper dawn --frame 636 --check
./draw.sh construct keeper dawn --frame 636 --pass lines --layers Ama,Pip --out Seat
./draw.sh construct keeper dawn --frame 636 --orbit 11.8 --lift -5 --wing 13 --only offer,spark --out Turn
./draw.sh construct keeper dawn --source Turn/source.json --frame 641 --out Release
```

The opening shot stays fixed. A take can set `orbit`, `lift`, `yaw`, `wing`, `tide` and `shoal`. Restrict a change with `only`, a list of shot names. Read the shot table in `examples/life/keeper/README.md`. Compare the first, loaded and last frames of each target. A camera change must preserve the planted marks. Check the original Xsheet and a copy with held drawings before approving the retake. Use `check.mts` for the full geometry rehearsal. Review the encoded film at normal speed and listen to the effects through the end.
