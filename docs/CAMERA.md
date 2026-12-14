# Direct a camera by subject

Use a separate camera plan to direct an SVG shot. The compiler measures the animated artwork in Chromium, then replaces the selected shot's camera with ordinary Film v1 keys. The source film and other shots remain unchanged. The description records the director's intent. The poses and windows control the camera.

## Try The Chime Above the Clouds

Use the original film from The Wandering Bell Studio archive as `bell/film.project.json`. The example depends on that drawing's IDs, its original group order and 24 fps clock. Run from a milestone 30 checkout with dependencies and Playwright Chromium installed. Give each command a new output directory.

```sh
node --import tsx scripts/camera-study.mts bell/film.project.json study
npm run film -- camera study/source.json close examples/camera/reveal.json
npm run film -- package close/film.project.json player
npm run film -- render close/film.project.json export
```

Open `study/director.html` offline. The left view starts on the close reveal. The right view tracks the same performance from a wider position.

1. Select **Close reveal · new path** for the working shot.
2. Scrub to frame 102. The eye closes in both views.
3. Scrub to frame 240. Compare the flight paths against the sun.
4. Select **Pin frame** to keep that view.
5. Select the reveal pose. Change its frame from 216 to 230.
6. Select **Update pose**. Inspect the warnings. The original visibility window still requires a wide view from frame 216.
7. Select **Undo** to restore the original timing.
8. Save the film for playback. Save the plan separately for revisions.

Each path uses the 15 planes from [Camera depth and coverage](DEPTH.md). The compiler bakes the scenery pan first. The second camera frames that moving plate. The study names the original saddle and temple shapes and gives the whale 90% of its original size to leave room for tracking. The five poses start on the bell, push closer, move to a lantern on the roof, follow the blinking eye and reveal the whale at nine seconds. The wide version uses one follow pose.

The second flight path moves right and up after six seconds. The revised source film contains the first camera as a baseline. The plan preserves frames 0 through 143 and solves frames 144 through 383. To reproduce that revision, keep the matched changed source and plan together.

```sh
npm run film -- camera study/reveal.changed-source.json revised study/reveal-after.camera.json
```

## Direct another shot

Open the shot's SVG to find named subject groups. Supply the film, a new output directory and a plan to `npm run film -- camera`. The command writes `film.project.json`, `camera.json`, `report.json` and a standalone `director.html`. The editor uses measurements embedded for that specific performance. Rerun the command after changing the artwork or subject motion.

The following plan needs an SVG shot called `arrival` with at least 97 frames and named groups for the bell and carrier.

```json
{
  "version": 1,
  "shot": "arrival",
  "margin": 0.04,
  "poses": [
    { "frame": 0, "mode": "locked", "target": "bell", "scale": 5 },
    { "frame": 72, "mode": "reveal", "target": "carrier", "lead": 0.03 }
  ],
  "windows": [
    { "start": 72, "end": 96, "target": "carrier", "rule": "inside" }
  ]
}
```

Use zero-based shot frames. Ranges include both endpoints. Start with frame zero. Give each subsequent pose a later frame. The compiler samples subject motion at the shot's actual motion offset. This includes holds, visibility cues, parent transforms and path deformation. It measures the SVG with a neutral camera at composition resolution.

| Mode | Behavior |
| --- | --- |
| locked | Fix the center at the pose's measured location. Use one pose for a stationary shot. |
| follow | Track the subject's center. Use a constant focal scale through a hold. |
| push | Move to a larger scale. The report flags a reversed or stationary zoom. |
| pullback | Move to a smaller scale. The report flags a reversed or stationary zoom. |
| reveal | Without an explicit scale, fit the largest measured extent through the next pose or shot end. |

The camera blends moving centers and logarithmic scale with a quintic curve. Its blend has zero first and second derivatives at pose boundaries. A symmetric nine-frame filter reduces subject jitter. Hard plate limits, changing artwork and manual locks can still cause abrupt motion. Inspect the velocity checks.

- Set `scale` to 1 for the full plate. Omit it for automatic fit.
- Set `lead` to a signed fraction of screen width. Positive values leave room on the right. Positive `lift` leaves room above the subject. The camera stays within the original plate when possible.
- Set `margin` to the minimum fraction of width and height on each side. A pose or an inside window can specify its own margin.
- Use an `inside` window to require visible bounds. Use `outside` to withhold a visible subject. The report also checks the target at each pose.
- List possible foreground groups in `occluders`. Use a window's `allow` list for intentional crossings. Overlap is a conservative rectangle test. It does not determine pixel visibility, paint order, masking or stroke extent.
- Use `locks` with inclusive start and end frames to preserve camera samples from the input film. The planner still checks those samples against revised artwork.
- Use `overrides` for a pinned view or local correction. Specify frame, x, y, scale and a positive radius in frames. X and Y are the camera center in composition pixels, with positive Y down. Corrections taper to zero at the radius. Their centers must be unlocked and their ranges cannot overlap.

## Interpret the report

Read `issues` before export. A conflict leaves a playable candidate and a suggestion. A missing target, invalid frame range or overlapping edit stops compilation. Use the frame numbers to inspect the result. The planner checks plate boundaries and camera motion on every frame. Subject checks apply to declared poses and windows.

Speed combines center displacement in screen widths and heights with the change in log scale per second. Acceleration measures the change in this velocity vector per second. The default warning thresholds are 2.5 and 9. Set `maxSpeed` and `maxAcceleration` in the plan to adjust them. A passing report cannot establish the artistic quality of the move.

Use `measureSubjects` in `src/film/camera-browser.ts` for browser measurement. Call `directCamera` from `src/film/revisions.ts` with the same film, plan and measurements. The planner requires one sample per shot frame and supports SVG artwork. It accepts up to 256 poses and 500,000 subject-frame pairs per shot.
