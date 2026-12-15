# M85 · Motion paths in the final picture

At project frame 478 the original button starts to descend while the fingertip is 68.07 output pixels from its contact mark. In the revised take the finger travels with the button. Compare the frames between impacts. Both takes still reach their low points on 468, 473 and 481.

## Review the example

Install the checkout's Node dependencies and Playwright Chromium. Run from the checkout. Use a fresh output directory.

```sh
npm run film -- trace-demo output/m85
```

Open `output/m85/index.html` in a browser. The small fixture uses the original arm, button, motion and camera on a flat background. Supply the optional directory containing the original `Skip-Ad-Studio.zip` or its matching extracted `Skip-Ad` folder for the full composition.

```sh
npm run film -- trace-demo output/m85-full /path/to/archives
```

1. Select **Largest miss**. Read the film frame, shot frame and project frame. The isolated shot starts at project frame 459, so local frame 19 corresponds to project frame 478.
2. Step back to 477, then forward to 478. The square marks the support. The ring marks the subject. The path dots are one frame apart. The red line between marks shows a miss.
3. Choose **Relative to support** to remove the motion of the switch. Choose **Document view** to remove changes in camera position and scale. Toggle **Onion skin** for neighboring frames. Turn both overlays off to inspect the artwork.
4. Select **Shoulder / torso**. The guide is a fixed point in this drawing. Use a moving actor's actual torso group in a moving shot. Gray timeline cells mean no contact was requested. Purple cells have incomplete evidence.
5. Change the inclusive first and last film frames or the tolerance and select **Apply**. Save settings, reset and reopen the file. The settings are bound to the original source fingerprints and plans. They never edit the film. Export findings to preserve the selected range and thresholds with the results.

## Trace your own shot

```sh
npm run film -- trace film.json output/first trace.json
npm run film -- trace film.json output/pair trace.json revised.json revised-trace.json
```

For a comparison, match the film dimensions, frame rate, sampled range, pair names, contact windows and tolerances. Both inputs keep their own camera and source clocks. Use the same camera for a controlled movement comparison. Capture up to 360 frames per offline review to limit the size of embedded frame images. Split longer scenes at useful boundaries.

A plan is separate from Film v1. Use zero-based film frames and half-open intervals in JSON. This example samples a drawing substitution at frame 10 and a deliberate jump at frame 18.

```json
{
  "version": 1,
  "start": 0,
  "end": 24,
  "pairs": [{
    "id": "Hand / handle",
    "subject": {
      "target": "hand",
      "point": [34, 7],
      "swaps": [{"frame": 10, "target": "clasp", "point": [32, 5]}]
    },
    "support": {"target": "mug", "point": [11, 41]},
    "contacts": [[8, 16], [19, 24]],
    "breaks": [18],
    "tolerance": 2
  }]
}
```

- Enter points in the local coordinates of the named SVG element. A fixed guide can use the reserved target `$document` with a root SVG point. A replacement stays active until the next swap. Add a swap when reusing the earlier drawing. Use explicit breaks for jumps.
- Target IDs resolve in the active shot only. The frame record includes film, shot, project, camera and the original point. Document coordinates invert the root SVG transform. Screen coordinates remove the browser viewport and retain the final film camera. All positive y coordinates point down.
- A support-relative vector uses the inverse support transform, including reflection, rotation and scale. Step distance and signed change of direction use consecutive samples in the selected space. Repeated positions are holds. A turn requires two nonzero steps. Cuts, swaps, missing visibility and explicit jumps interrupt the path.
- The gap always uses output pixels. The maximum and longest miss include only requested, measurable contacts. A contact exactly at the limit passes. A run with no checked contacts or any unverified required frames cannot pass. A successful command means capture completed. Read `metrics[take][pair].ok` for the verdict.
- The output contains `index.html`, `trace.json` and `pictures.json`. The viewer works offline. The JSON report records the plan, samples, findings, browser version and source fingerprints. JPEG frames are for inspection. Measurements come from the actual player after a completed seek. Sound is omitted.

## Measurement boundaries

The browser checks the transformed point and the SVG paint stack. It distinguishes an invisible drawing from an otherwise visible point behind an unrelated opaque shape. An overlapping paired drawing can cover its support in a valid grip. This is a geometry check. It cannot establish pressure, contour quality or audience attention. Inspect translucent surfaces and joints in the frame.

The first release targets rigid SVG points across ordinary cuts. Missing and ambiguous IDs, hidden points, singular transforms, unsupported masks and lost visibility cannot certify contact. Deformed strips, path-rig projects, skinned meshes and particle overlays have incomplete coverage. A mesh with a moving group is tested as unverified. External transition plans are outside this command. Review the baked hard cut separately. Before certifying other backends, compare final deformed vertices with rendered markers and test coverage under masks and two-plate transitions.

## Implementation and checks

- `src/film/trace.ts` validates plans, groups misses and computes step data. `src/film/trace-browser.ts` mounts the real Film player into an empty container. Call `seek(frame)` in sequence and `destroy()` when done.
- `scripts/review/trace-cli.mts` drives Chromium and builds the offline viewer. The HTML and TypeScript files beside it implement navigation, comparisons and settings.
- `examples/performance/phase-7/switch/trace.json` pairs the original fingertip and shoulder with their references. The M84 retake supplies the corresponding split targets.

```sh
npm test -- --no-cache test/trace.test.ts test/performance-trial.test.ts
npx playwright test e2e/trace.spec.ts
```

The browser tests compare a projected marker with the independently measured center of green pixels in a real screenshot. They require less than one output pixel of error. They check a stationary marker during a pan, a mirrored and rotated moving support, a four-pixel slip, a repeated project, shuffled seeks, occlusion, hidden artwork, a clipped point, a moving mesh group and a settings round trip. The full switch example checks 11 declared contact frames at a two-pixel tolerance. The original misses all 11, including five consecutive frames from 478 through 482. The solved version stays below 0.001 px in the tested browser.
