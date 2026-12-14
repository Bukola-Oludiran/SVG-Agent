# Material dynamics

Milestone 38 adds an offline 2D solver for scarves, ribbons, hair and water. A single gust can reach all four. Each material can lag behind the gust and settle at its own rate. Use [follow and jitter](SECONDARY.md) for simpler motion.

## Try Mirror Lake

Run from the repository root with the project dependencies installed. Select a new output directory for each run.

```sh
node --import tsx scripts/dynamics.mts examples/dynamics/lake.svg examples/dynamics/lake.dynamics.json lake-bake
npm run studio
```

1. Open `lake-bake/baked.project.json` in Motion Studio.
2. Expand **Material dynamics**.
3. Load `lake-bake/motion.dynamics.json`.
4. Change **Right (+X)** to 330. Check the force plot before running the solver.
5. Select **Bake dynamics**.
6. Scrub to 2.1 seconds. Toggle **Show previous bake** to compare the scarf and hair.
7. Select a strip. Use **Read pin at playhead** to load its position.
8. Change the root coordinates. Select **Set pin here and bake**.
9. Use **Undo** to restore the prior project and recipe.
10. Save both the project and the recipe if you want to revise the simulation later.

The command also accepts an SVG Studio project with the same duration as the recipe. It writes `motion.json` for ordinary playback and `report.json` for timing and error measurements. The project contains standard editable property keys. The separate recipe stores the solver version, seed, material controls, pins and resets. Playback needs no recipe or simulation state.

## Artwork and units

- Give each segment a unique SVG group ID and `data-motion-units="document"`. Use document coordinates for the drawing and its rest joints. Keep the groups as siblings in an untransformed coordinate system. The compiler rejects nested driven groups and competing transform tracks. Paint the strip with a small overlap at the joints.
- Set `version` to 1 and `solver` to `pbd-1`. Use seconds on a 120 Hz grid. Use SVG viewBox units with positive X right and positive Y down. The compiler negates vertical displacements when writing Motion v1 keys. Positive rotations turn clockwise.
- Supply an ordered list of `targets` and one more `rest` point than targets per chain. The first point is the root. The optional `pins` array gives absolute root positions at increasing times from zero. The solver interpolates them linearly and holds the final position. Give adjacent hair strands separate chains. Strands can share a root.
- `gravity` and gust `force` are acceleration vectors in document units per second squared. Gusts use a smooth pulse with seeded modulation. Overlaps add. An impulse adds `velocity` once in document units per second. Material `lag` delays the force clock. `windage` multiplies wind. Damping is exponential in inverse seconds. Stiffness pulls toward the translated rest shape in inverse seconds squared.
- Water targets are ordered, evenly spaced strips of reflection or surface detail. The end heights stay fixed. `speed` is the wave speed in samples per second. Stiffness restores the level surface. Horizontal wind drives a traveling pressure pattern and vertical wind pushes the surface directly.
- Circle collisions project chain nodes outside a fixed circle. They do not cover whole edges, self-collision or water. Unsupported shapes, unresolved contacts and excessive constraint errors stop the bake. Use `reviseDynamics(project, recipe, previousBake)` to retain the last good result with a warning. Studio leaves the live project untouched if an edit fails.
- The compiler owns track IDs of the form `dynamics:<target>:<property>`. Rebaking replaces those tracks, including manual edits to their keys. Save a copy first to keep hand adjustments. Other motion can remain in the project.

## Cuts and rebuilds

Use the same recipe and absolute tick clock across a camera cut. For separate jobs, pass the previous checkpoint to the next range. A checkpoint contains positions, velocities, continuous angles and water heights. Each range includes both endpoints.

```ts
import { dynamicsSchema } from '../src/motion/secondary'
import { simulate } from '../src/motion/dynamics/solver'

const plan = dynamicsSchema.parse(recipe)
const first = simulate(plan, 0, 239)
const next = simulate(plan, 240, 479, first.checkpoint)
```

A deliberate reset such as `"resets": [{"time": 4, "warmup": 1}]` starts from the rest shape at four seconds. Warm-up holds the incoming root and wind fixed. It skips impulses until the visible tick. The previous pose holds up to the cut. Use top-level `warmup` for the initial pose.

`compileDynamics(project, recipe, previous.cache)` compares evaluated pin positions and delayed forces in half-second blocks. Recompute starts at the first changed block and stops at an unaffected reset or the end. Changes to material settings, layout or resets trigger a full solve. Keep the returned cache private to the editor session. Treat it as immutable. Reports include runtime measurements, which are separate from the deterministic project.

The solver accepts up to 60 seconds, 96 groups, 16 segments per chain, eight circles and five seconds of warm-up per reset. It runs up to 48 constraint passes per tick. A 24, 30 or 60 fps playback frame spans five, four or two ticks. Key reduction bounds sampled error to 0.005 document units per translation channel and 0.01 degrees per rotation. Studio plots the force without running the solver during input.

## Verify

```sh
npm test -- test/dynamics.test.ts
npm run e2e -- dynamics.spec.ts --workers=1
node --import tsx scripts/benchmark-dynamics.mts
```

The tests check sampled and rendered seams, moving roots, three cut checkpoints, warmed resets, collision fallback, repeatability, zoom and undo. The benchmark edits the gust at 30 seconds in a 60-second sequence. It requires a byte-identical full and local project and reports both timings. Compare timings on the same machine.

## Continuous cloth and moving reflections

The second Mirror Lake study keeps the original gusts and adds two optional controls. Bake it with the following command.

```sh
node --import tsx scripts/dynamics.mts examples/dynamics/silk.svg examples/dynamics/silk.dynamics.json silk-bake
```

Open `silk-bake/baked.project.json` in Motion Studio. Load the matching `motion.dynamics.json` under **Material dynamics**. Compare the scarf at 2.25 and 2.75 seconds. Inspect the water at 4 and 4.42 seconds, then again after the wind subsides.

### Cloth

Set `flutter` on a chain to a value from 0 to 3. A nonzero value adds pressure across the direction of the wind. The pressure travels down the strip. Bending resistance distributes curvature across neighboring joints before the solver corrects segment lengths. The effect follows the shared gust strength. Leave the field out or use zero to retain the original behavior.

To make the hem and surface pattern move together, draw them as closed profiles. Keep the document-unit driver groups as siblings. They can be empty. A separate SVG group names their IDs in order and supplies the last rest point. The following example assumes two 30-unit segments starting at (0, 0).

```svg
<g id="a" data-motion-units="document"/>
<g id="b" data-motion-units="document"/>
<g data-motion-strip="a b" data-strip-tip="60 0">
  <path fill="#ce3041" d="M0 -5H60V5H0Z"
        data-strip-profile="0 -5 2 -5 2 5 0 5"/>
</g>
```

Each profile contains pairs of station and offset values. Station 0 is the root. Station 1 is the first joint. Station 1.5 is halfway along the second segment. Positive offsets point down on a right-facing horizontal strip. Set the SVG `d` attribute to the rest drawing. The SVG-Agent player reconstructs the centerline from the translated pivots and final tip rotation. A cubic curve interpolates the joints. Each profile follows its local normal. The player restores the rest drawing when the animation stops and reverts. No solver runs during playback. Older players without strip support show the rest path.

### Water

An optional `reflection` object adds two crossing waves to the wind-driven surface. Use `swell` from 0 to 5 for the background disturbance, `phase` from −20 to 20 radians to offset neighboring layers, and `spread` from 0 to 1 to control highlight width. The surface slope drives X displacement, horizontal scale and opacity. Keep each group near its visual center because horizontal scale uses the group bounds. Use a small spread for marks that span the lake. The first and last samples are fixed boundaries. Leave these groups empty for an uninterrupted reflection.

With no reflection object the water still generates only vertical keys. The revised example uses separate layers for the main sun reflection, smaller glints and surface shadows. Their additional tracks increase project size. These are stylized 2D effects. They do not model cloth self-contact or optical ray tracing.
