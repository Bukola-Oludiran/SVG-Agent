# Author a swim along a spine

A swim plan pairs a body with a reusable recipe. The compiler writes ordinary position, rotation and bone angle tracks. Playback uses the existing Motion Studio v1 player with [weighted SVG path rigs](PATH-RIG.md). Keep the swim plan alongside the project for procedural edits. The project alone retains the source, rig and baked keys.

## Run The Temple Tide

Run from the repository root with npm dependencies and Playwright Chromium installed. Use fresh output directories.

```sh
node --import tsx scripts/swim-study.mts tide
node --import tsx scripts/film-agent.mts package tide/film.project.json player
node --import tsx scripts/verify-swim.mts tide player/film.html
node --import tsx scripts/film-agent.mts render tide/film.project.json frames
```

The last command requires FFmpeg and ffprobe. The 18-second film contains three six-second shots. The whale glides, then banks and climbs. The koi uses the same ascent recipe with a different body definition. The study also writes the rest projects, the three editable performances, their plans and compiler reports.

## Make an edit in Motion Studio

1. Open `tide/ascent.project.json`.
2. Expand **Swim along a spine**.
3. Use **Load swim plan** to open `tide/ascent.swim.json`.
4. Change **Stroke** from 10° to 6°.
5. Select **Update stroke**. The travel keys stay fixed.
6. Scrub to 1.5 seconds.
7. Select **tail** in **Section**.
8. Select **Correct at playhead**. The default correction adds up to 1° within 0.4 seconds of the playhead.
9. Select **Undo** to remove the correction.
10. Use **Save project** for the baked performance.
11. Use **Save swim plan** for the recipe and applied corrections.

For a fresh performance, open `whale.rest.json` and load a matching plan. Select **Bake swim**. To transfer the ascent, open `koi.rest.json` and load `transfer.swim.json`. The same anatomical names map to different bone IDs.

**Update stroke** regenerates the spine tracks and any compensating tilt. It reapplies corrections in the plan. It can replace manual edits to those tracks. Use **Correct at playhead** for a local edit. Keep a separate project copy for hand-keyed alternatives. Loading a project clears the plan selection.

## Specify a plan

Use version 1 with `body`, `recipe` and an optional `corrections` array. The separate files in `examples/swim` provide the body and recipe fields.

- The travel root is a direct SVG group with `data-motion-units="document"`. Its origin is a document-space pivot. The path rig uses absolute SVG pixels. Put the controlled paths and the rigid attachment groups directly inside this root without local transforms. Keep artwork transforms inside each attachment.
- List 2–16 connected joints in parent order. Give each a unique anatomical name, a bone ID, a width in pixels and a local angle limit in degrees. An optional guide point between the pivot and tip shapes the rest spline. The compiler estimates arc length with 64 subdivisions per Catmull–Rom segment. Wave delay uses the distance to each section midpoint.
- Set `period` in seconds, `amplitude` in degrees and `lag` in cycles over the full spine. Use one `taper` gain per joint name. The effective turn limit is the smallest of the section angle limit, the curvature limit times arc length and the width-derived limit of 1.6 times arc length divided by width. The last two terms are radians. The curvature limit is in radians per document pixel.
- Travel keys use seconds, rightward x, upward y and positive nose-up bank for a right-facing body. Start at time zero. End after 1–32 whole cycles of 0.5–30 seconds each. The compiler uses 32 linear intervals per cycle and matches the two one-sided angular velocities at each unedited cycle boundary.
- A mount names a joint, its rigid SVG attachment group and a rest point in document pixels. Multiple named points can use the same group. For a level platform, specify a direct child group in `level.target` and a maximum absolute tilt in degrees. The compiler counters the parent chain and bank at the union of their key times. This requires linear rotation keys.
- A correction names a joint, time, radius in seconds and angle change in degrees. Its cosine weight falls to zero at the interval edges. Leave at least one key interval clear at the beginning and end. Local corrections can intentionally break repetition. A correction that exceeds a limit or triggers a geometry diagnostic fails before publication.

The compiler checks marked widths, seams and foldovers at keys and midpoints. Review the rendered result after changing the rig. The width and curvature checks are discrete approximations. They do not prove that every point of a continuous surface stays valid.

## Use the project CLI or MCP

```sh
node --import tsx cli.ts project init history tide/whale.rest.json
node --import tsx cli.ts project swim history tide/ascent.swim.json --mode bake --revision CURRENT --request-id ascent-01
node --import tsx cli.ts project export history --revision STAGED --out candidate.json
node --import tsx cli.ts project commit history --revision STAGED
node --import tsx cli.ts project undo history --revision STAGED
```

Replace CURRENT with the initial revision and STAGED with the returned candidate. Inspect the candidate in Motion Studio before committing. For films, select a project with `--asset ascent`. The project commit only changes the local project history.

MCP exposes `motion.swim` with `asset`, `revision`, `requestId`, `mode` and `plan`. Use `bake` to write travel and stroke, `stroke` to preserve existing travel, or `correct` to apply only the new corrections in the request to existing keys. Supply only the incremental corrections in `correct` mode. Reusing a committed request ID with the same input returns its revision. A stale base revision or a conflicting track fails. Inspect the changed tracks and width range in `comparison`.

## Review evidence

The verifier compares actual Chromium screen matrices with an independent calculation of joint rotations, banking, translation, the cropped viewBox and the moving camera. It checks the 432 frames forward and backward. The output includes three marked frames and `verification.json`. The error threshold is one document pixel. The cycle test measures spine angles and angular velocity. The animal travels forward during the stroke, so its absolute position changes. Film export also compares 12 reverse captures by pixel hash.

The bundled study uses a 1920 × 1440 stage and a 240-pixel viewBox offset. Its verification script is specific to that composition. Use measured anchors and the appropriate camera transform when testing other films.
