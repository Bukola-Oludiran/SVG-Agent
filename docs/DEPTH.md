# Camera depth and coverage

A depth plan assigns distances to SVG groups in a Film v1 shot. The compiler reads the shot camera and emits ordinary tracks on new parent groups. Flat films keep their existing behavior. Keep the original film and the plan for revisions. The baked film plays without a depth solver.

## Edit a shot

1. Open the source film in Film Studio.
2. Expand **Camera depth and coverage**.
3. Load the depth plan for the shot.
4. Scrub to a frame after the camera starts moving.
5. Select a plane. Decrease **Depth** to bring the plane closer.
6. Select **Apply depth**. Check the frame and the coverage message.
7. Select **Undo depth** to restore the preceding plan.
8. Save the source film and depth plan separately. Use **Download film** for playback.

The editor rebuilds the shot from its source. A second bake on projected artwork is rejected. Loading another film or changing shot timing ends the depth edit session. Apply timing edits to the original film before projection.

## Author a plan

For a 1920 × 1080 shot with two top-level groups, save this as `plan.json`.

```json
{
  "version": 1,
  "shot": "passage",
  "referenceDepth": 1,
  "layers": [
    {
      "target": "sky",
      "depth": 8,
      "overscan": { "x": -100, "y": 0, "width": 2120, "height": 1080 }
    },
    {
      "target": "trees",
      "depth": 0.5,
      "local": { "x": 8, "y": 0, "scale": 1 },
      "haze": 0.05
    }
  ]
}
```

Use a static SVG accepted by the artwork exchange validator. The SVG viewBox must have the same dimensions as the film. Its origin can be nonzero. Assign each visible top-level group exactly once. Keep definitions outside those groups. Give groups unique IDs and reserve the prefix `plane-` for generated wrappers. The plan supports up to 256 planes and 250,000 plane frames per shot.

- Higher depth values draw first. Equal depths keep the original SVG paint order.
- A depth equal to `referenceDepth` follows the camera exactly. A depth of half that value doubles pan displacement. Zoom applies to all planes.
- The compiler samples child motion before projecting the group. Local scale acts about the original composition center. Local translation uses composition pixels with positive Y down. The compiler converts to positive-up motion tracks.
- Haze reduces the plane's opacity and reveals the background through it. Values range from 0 to 1.
- Existing X or Y tracks on a plane can contain a prior camera pan. Remove old pan keys or set `"motion": "local"` to retain intentional travel. This check includes compiled presets and sequences on the group. Inspect descendants separately when importing an already grouped scene.
- For a single-shot film, add `"crop": {"policy":"center","width":1440,"height":1080}` to keep the central 4:3 area. This trims 240 pixels per side. The compiler converts normalized pivots to document points before cropping. The crop does not reposition subjects.

The compiler clones shared projects for the selected shot. It samples the shot's actual camera and motion time, including holds, and stores an identity camera on the result. Use the original film to edit camera keys. Reapply the plan after changing them.

## Check edge coverage

Declare `overscan` only for continuous opaque background rectangles. Specify bounds after static SVG transforms and before motion or local placement. Use composition pixels relative to the top left. A checked plane can have animated translation. Rotation, animated scale, visibility changes and haze on that group invalidate this check.

The report lists the checked groups. Each gap includes the zero-based film frame, shot frame, group ID and missing pixels on each edge, rounded up. Coverage is `unchecked` when no bounds are supplied. The report trusts declared bounds. It cannot detect internal holes, transparent child shapes or subject clipping. Inspect the rendered artwork separately.

## Run from the repository root

Use a new output directory for each command. The depth command writes the baked film, normalized plan and coverage report. A gap produces a warning and leaves a reviewable film.

```sh
npm run film -- depth source.film.json projected plan.json
npm run film -- package source.film.json editor --depth plan.json
npm run film -- package projected/film.project.json player
npm run film -- render projected/film.project.json export
```

Call `compileDepth(film, plan)` from `src/film/depth.ts` for the same result in TypeScript. Read `result.report.coverage` before approving export.

## Reproduce The High Pass

Use the original 24 fps film from The Wandering Bell Studio archive as `bell/film.project.json`. The study depends on its group IDs and coordinate frame. The archive is separate from the repository. The editor can also use the prepared source film and depth plan from The High Pass archive directly.

```sh
node --import tsx scripts/depth-study.mts bell/film.project.json pass
npm run film -- package pass/film.project.json player
node --import tsx scripts/verify-depth.mts pass player/film.html bell/film.project.json
npm run film -- package pass/source.film.json editor --depth pass/depth.json
```

The study reuses the final eight seconds of the original action in a wide shot. It replaces ten horizontal scenery tracks with fixed starting positions and a camera pan. A 15-plane plan separates the carrier, cranes, ridges, clouds and pines. The 4:3 crop intentionally trims the sides of the whale during parts of the shot. Use the wide version to see the full silhouette.

The verifier needs Playwright Chromium. It checks the sky rectangle on all 192 frames in each format, checks reverse seeks, and compares neutral projection with the unwrapped source at frames 0, 96 and 191. Supply the original film as the last argument to compare the opening wide frame with the original artwork. The short sky should expose the right edge on frames 112 through 191. The verifier checks the entire list against rendered bounds.
