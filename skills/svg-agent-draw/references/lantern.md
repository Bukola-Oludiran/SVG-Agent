# Show the weight of a hanging object

Use this study for a suitcase, bucket or lamp with a moving handle. Give the actor a reason to take the weight. Let the viewer see the reach, impact, recovery and new support in one shot. Use the close shot to check the grip.

## Set up a fair comparison

1. Block two takes on the same floor. Match the object, camera, fall, light, eye line and reach through first touch. Work in head lengths. In this study one head equals 0.228 m.
2. Use the same exposure clock in both views. Frame 1 of the study is frame 477 of the film. The film includes Ama. The study isolates Oru.
3. Change how far the wrist gives and how long the actor takes to stop the handle. Follow through the elbow, shoulder, chest, hips and knees. Leave room between the moving object and the thigh.
4. Turn the free arm away from the load. Show a recovery step only when the original stance is insufficient. Let the trailing boot settle after the catching boot.
5. Keep the study silent. Ask which load is heavier before you show numbers. A pixel difference proves that two drawings differ. A viewer must judge how the movement reads.

## Draw the grip and the swing

- Set the palm under a round spindle. Fit the actual pads for this hand size. In `src/construction/lantern/grip.ts`, `cradle` places a left hand. `bear` applies pressure to the seated surfaces. `gaps` checks the glove against the bar. Keep the thumb web and heel of the thumb clear. Check the contact along the axle as well as the gap.
- For a palm-up catch, make the little finger and ring finger close first. Let the thumb lock last. The palm touches at row 52. All five fingers are seated by row 57. Follow the contact through the lift and release of the load.
- Draw the glove, shaft and bearings in the same depth test. Let the bail rotate around the grip. Draw the glass around a second joint. Use a section of the glass that encloses the visible shell for clearance tests.
- Use `movingFloor` to place each heel, toe and print in deck coordinates. Carry the support into the world at each sample. Drive `suspend` with the world position of the handle. Express the pendulum axis back in the deck frame before you draw it. A heavier object on an equal-length rod has the same free period. The actor changes the path of the handle.
- Check the support of the loaded pose with `balanceOnDeck`. The polygon includes only the heel or toe sections that touch the deck. The line projects the combined mass estimate along world gravity. A negative margin places it outside the polygon. Moving poses can pass outside it. The estimate omits inertia and friction.
- Compare the line to the initial footprints and then the new footprints at the same instant. Inspect row 72. Before a plant, keep the airborne sole out of the support area. Check the far elbow, cuff, sash, hem and rail in the second view. Keep some clear background between the bent legs.

## Try the study

Run these commands from the SVG Agent checkout. Use a new folder per drawing. Each folder contains the drawing, settings, source and contact report.

~~~sh
node --import tsx cli.ts construct lantern aisle --frame 52 --pass lines --out FirstTouch
node --import tsx cli.ts construct lantern wing --frame 57 --pass flat --out Closed
node --import tsx cli.ts construct lantern aisle --frame 72 --pass silhouette --out Recovery
node --import tsx cli.ts construct lantern wing --frame 72 --load light --out Light
node --import tsx cli.ts construct lantern wing --frame 72 --load heavy --out Heavy
node --import tsx cli.ts construct lantern film --frame 548 --out Deck
node --import tsx cli.ts construct lantern film --frame 519 --through 548 --check --json
~~~

Check `ok` and `errors`. Inspect the heel, toe and handle at the same frame in both cameras. If a sleeve crosses the glass, change the elbow path. If the thigh hits the lantern, move the new footprint and solve the pelvis and leg again. Keep the contact intact. Check adjacent frames after each change.

Use `examples/life/lantern/README.md` for the full audit and the silent comparison. See `docs/COMPACT-TAKES.md` to store a study, change its load or open one cut in OpenToonz. Keep the original study when you paint an overlay.
