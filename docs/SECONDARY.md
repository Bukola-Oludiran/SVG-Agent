# Wind and articulated flight

Milestone 28 adds editable motion tracks for hanging parts and folding wings. The compiler uses the seeded jitter and damped follow presets in the motion core. It checks the result with `analyzePrinciples`. The player only evaluates keyed channels. A direct seek does not need earlier frames.

## Run The Lantern Wind

Use a checkout with npm dependencies and Playwright Chromium installed. Run the commands at the repository root. Give each output a new path.

```sh
node --import tsx scripts/secondary-study.mts wind
node --import tsx scripts/film-agent.mts package wind/film.project.json player
node --import tsx scripts/verify-secondary.mts wind player/film.html
node --import tsx scripts/compare-secondary.mts wind compare.html
node --import tsx scripts/film-agent.mts render wind/film.project.json frames
```

The render command requires FFmpeg and ffprobe. The study builds on [the spine example](SWIM.md). It keeps the catalog crane body and draws separate wing sections. It also adds a silk fringe to each catalog lantern. The source files in `examples/secondary` are templates. The study writes complete plans with the target IDs and pivots.

## Edit a shot

1. Open `wind/ornaments.project.json` in Motion Studio.
2. Expand **Wind and wings**.
3. Select **Load motion plan** and open `wind/ornaments.secondary.json`.
4. Scrub to 1.5 seconds.
5. Select **Reverse wind**. Check the direction of the lantern strings.
6. Select a part and set **Angle** to 15°.
7. Select **Set angle at playhead**. This blends the requested angle over a quarter second on each side.
8. Select **Undo** to remove the local edit.
9. Use **Save project** for the drawing and baked keys.
10. Use **Save motion plan** for the recipe.

Open `wind/cranes.project.json` and load `wind/cranes.secondary.json` for the second shot. Change **Glide** to 0.85 seconds. Select **Apply motion**. The period changes and the birds retain their individual offsets. Select the shoulder, elbow or tip in the part tree for direct keyframe edits. Keep the saved plan if you want to regenerate the keys. Applying a plan replaces the tracks it owns. Save hand-keyed alternatives separately.

The comparison page uses the first six seconds of travel. Change the stroke, reverse the wind, correct the tail and select **Undo**. Select **Transfer to koi** to apply the same stroke to another shape. The two body definitions use different bone names. The comparison and the eight-second ornament study have different wind sampling periods.

## Author a plan

- Set `version` to 1. The plan contains an integer seed, gravity, wind, an array of swings and an optional flight. Bake up to 60 seconds per shot. A plan must specify at least one moving part.
- Set gravity in degrees measured from vertical down toward the right. Strength and signed horizontal wind values use document pixels per second squared. Positive wind blows right. Wind keys start at zero seconds and increase in time. Gust strength ranges from 0 to 1. The rate is in changes per second. Set the last wind key to zero to let the motion settle.
- Put a swinging SVG group under a travel root with `data-motion-units="document"`. Specify the rest pivot in SVG document pixels. List rotating parents from outermost to innermost. Use point pivots in document space for rotation tracks. Use `sign: 1` for ordinary SVG rotation and `sign: -1` for a reflected coordinate system or a positive-up bone angle. Apply the same convention to the swinging group.
- The solver reads root translation and the declared parent rotations. It estimates pivot acceleration with samples 0.1 seconds apart. It filters the effective gravity and wind direction, then cancels inherited tilt. Frequency is in Hz. Damping is a ratio. The angle limit is local to the parent. List the lantern before its child tassel. A moving scale, shear or undeclared parent is outside this model. Reapply the plan after editing a driver.
- Each override specifies time, local angle and radius in seconds. The angle must stay within the local limit. Nearby overrides blend in list order. Clipping and invalid parameters are reported.
- A wing has nested fold, shoulder, elbow and tip groups. Give it three rest pivots in document coordinates and an offset in seconds. Positive offsets delay the wing within its repeated cycle. Each wing uses a positive projected scale and three separate rotation channels. The five poses are high, crossing, low, folded recovery and glide. The example keeps 0.276 seconds between distant birds and 1.10 seconds between the foreground pair. The two sides also have a 0.105-second offset.

## Stage with the CLI or MCP

```sh
node --import tsx cli.ts project init history wind/blocking.project.json
node --import tsx cli.ts project secondary history wind/cranes.secondary.json --revision CURRENT --request-id flight-01
node --import tsx cli.ts project export history --revision STAGED --out smooth.project.json
node --import tsx cli.ts project commit history --revision STAGED
node --import tsx cli.ts project undo history --revision STAGED
```

Use the revision from initialization for CURRENT and the candidate revision for STAGED. Review the exported performance before committing it to project history. Use `--asset cranes` or `--asset ornaments` when working on the film. The MCP tool `motion.secondary` takes the same plan, asset name, revision and request ID. It returns a staged revision and a comparison with target IDs, warnings and volume findings. Repeating a committed request returns its previous revision. Invalid and stale requests leave the active revision intact.

## Read the checks

A scale track can declare `projection` with reason `wing-fold` or `foreshortening` and positive min/max ratios. The label applies to one independent scale axis. The report still shows the change. An out-of-range ratio, an unmarked change or a rotation beyond `angleLimit` can trigger a warning. Older strict parsers can reject the new optional track fields. Use the supplied player or a milestone 28 build.

The verifier checks all 336 frames in both directions. It compares hinge coordinates through the rendered parent and child matrices in a 1920 × 1440 viewport. It measures world tilt over the last six frames of the first shot. It saves the nearest crane at frames 223, 231, 239, 247 and 255. The verifier uses the study's specific group layout and dimensions. The projection measurement covers the authored scale ratio. It does not measure occluded pixels or simulate aerodynamics.

The example retains advisory warnings for similar translations within the flock, similar rotations on nearby lanterns and a manually keyed eye blink. Inspect those separately from the hinge measurements.

## Material dynamics

See [Material dynamics](DYNAMICS.md) for pinned strips, strands, ripples, collisions and local rebakes. Keep using the follow and jitter presets for simpler parts.
