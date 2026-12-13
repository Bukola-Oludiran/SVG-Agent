# Bézier deformation in Motion Studio

Use an SVG project with an optional `asset.pathRig` to animate weighted cubic curves alongside ordinary SVG groups. Existing rigid SVG and mesh projects keep their renderers. The standalone path player still requires `experimentalPaths`. Lottie remains experimental.

## Open the Studio study

Run these commands at the repository root with npm dependencies and Chromium installed. Choose a new output directory.

```sh
node --import tsx scripts/path-study.mts path-study
node --import tsx scripts/verify-path-study.mts path-study
node --import tsx scripts/film-agent.mts render path-study/film.project.json path-film
```

1. Open `path-study/whale.project.json` in Motion Studio. For Film Studio, use `film.project.json`.
2. Select **bend** under **Parts & bones**. Scrub to 5.90 seconds and then 8.90 seconds.
3. Under **Shared Bézier edge**, change **First X** from 674 to 680. Select **Apply to both paths**. The diagram shows the rest curve. The stage shows the current pose.
4. Select **Undo**. Check that the field returns to 674.
5. Select **Redo**. Save and reopen the project. Check that both sides still share the edited curve.

The study keeps the original catalog whale in `source.text`. The prepared SVG in `asset.source` replaces the overlapping tail and body with two paths that share one edge. It binds the flukes and jewel as rigid attachments. The two original rotation tracks drive bone angles. The other eight tracks still drive SVG groups. The arm and pennant also open directly from `examples/path-rig`. Load `bend.json` after a bare rig to add motion. The whale needs its generated project because the rig alone has no attachment artwork.

## Binding rules

- Match each rig path to one untransformed SVG path by ID. SVG paint, stroke widths and stacking order come from the prepared artwork. Use even-odd fill for cutouts.
- A seam pairs two oppositely directed cubic edges on closed outer contours. Edge `k` goes from knot `k` to the next knot, wrapping at the end. Both paths must share a parent. The endpoints, handles and corresponding weights must match in reverse order. Do not reuse a seam knot or mark it smooth. The exterior handles must already share a tangent at rest.
- Use one angle track per moving bone. Apply overall motion to a common parent. An attachment maps an untransformed SVG group ID to a bone in the same coordinate frame. Do not nest controlled paths or attachments inside an attachment.
- Invalid poses show the rest curves. Check the named curve in the diagnostic. The offline path exporter refuses invalid poses. Use Film Studio to render projects with attached artwork.

## Supported example ranges

| Rig | Tested bone range | Frames at 24 fps | Observed local width relative to rest |
| --- | --- | ---: | --- |
| Arm | lower −38° to +38° | 72 | 94.55–100% |
| Pennant with cutout | lower −38° to +38° | 72 | 94.55–100% |
| Whale | bend −12° to +10°, fan −12° to +15° on the catalog timeline | 384 | 96.30–103.86% |

The verifier samples each main bend at one-degree steps with other bones at rest. It also checks every timeline frame in both seek directions. The ranges apply to these rigs and weights. Recheck after editing. The whale measurement covers the authored combination of bend and fan angles.

At 1× and 4× the verifier rasterizes the posed SVG path data on a transparent canvas. It checks the centers of cutouts and samples the shared edge at 601 positions with three horizontal offsets. It excludes decoration and background. Normalized alpha coverage must differ by less than 1% between scales. This is an area check, not pixel equality. A separate control-point bound checks the entire shared cubic against 0.5 document pixels. The report in `results.json` includes maximum tangent error in degrees, width ratios and the expected failures at 145°. Review the full film and the isolated curves at frames 65, 142 and 214. The stills use the frame number and scale in their filenames.

## Standalone arm comparison

Use a checkout with npm dependencies and Playwright Chromium installed. Run from the project root. Choose a fresh directory.

```sh
npm run demo:paths -- bend-lab
```

1. Open `bend-lab/index.html` in a browser with WebGL enabled.
2. Scrub to frame 36. Check the outline, stripe and round cutout.
3. Select **4×** to inspect the joint. Compare the outer edge against the 320 × 180 mesh texture.
4. Select **Play**. The player stops at the endpoint. Reduced motion disables automatic playback and keeps scrubbing available.
5. Read `report.json`. A missing WebGL renderer fails this comparison. An absent Lottie player leaves the Lottie measurements null.

For a Lottie check, set `LOTTIE_PLAYER` to a trusted local `lottie_light.min.js` file before running the demo. The script executes that file in an offline browser page. The reference used lottie-web 5.13.0. The package is optional and is not bundled in the player.

The generated `mesh.project.json` opens in Motion Studio. Use `arm.json` and `bend.json` together with the path player. Keep both files to revise the vector performance. The generated `rest.svg` is the undeformed drawing.

## Mount the vector player

Give the host a nonzero width and height. Load the two JSON inputs from `examples/path-rig`. Pass the parsed values directly.

```ts
import { createPathMotion } from 'svg-agent/motion/path-player'

const player = createPathMotion(host, arm, bend, { experimentalPaths: true })
player.seek(1.5)
player.play()
// Call player.destroy() when unmounting.
```

The schema accepts a small, explicitly authored rig. It does not automatically bind arbitrary SVG files.

- Use document pixels with positive y down for bone endpoints and all points. Positive bone angles rotate counterclockwise. Only keyed `angle` tracks are supported.
- Give each bone a unique ID. Set a child's `parent` and place its pivot at the preceding tip.
- Each path has one outer contour. Additional closed contours are cutouts with even-odd fill. An open stroke has a single contour. Use solid six-digit hex paints, round joins and round caps.
- Each knot holds absolute coordinates for the anchor `p`, incoming handle `i` and outgoing handle `o`. Supply one weight per bone in array order. Weights must sum to one. Handles inherit the anchor weights unless `inWeights` or `outWeights` is present.
- Use `smooth: true` only where both rest handles form a tangent. After skinning, the renderer aligns those handles while retaining their individual lengths.
- Mark opposing anchor pairs in `sections` in order down a limb. The renderer checks these sections for inversion and width changes greater than 20%.

Every seek starts from the stored rest points. The renderer never fits new curves or changes the knot count. Geometry checks approximate curves with line segments at a tolerance of 0.12 document pixels. They flag contour crossings, collapsed or reversed areas, cutouts leaving the outline, tight reversals and marked width changes. Very small defects or pinching between marked sections can escape these checks. An invalid pose displays rest and records a diagnostic. Check `player.diagnostics` before approving playback. The exporter rejects invalid sampled frames.

## Export and verify

```ts
import { exportPathFrames } from 'svg-agent/motion/path-export'

const { svg, lottie } = exportPathFrames(arm, bend, 24)
```

The outputs contain vector paths at discrete frame times. They do not retain the skeleton. The animated SVG loops with SMIL. Use a static rest drawing for reduced-motion contexts when embedding an exported loop. The live player handles that preference automatically. The demo checks seven frames at 1× and 4×. It compares uncompressed RGB pixels against the live path renderer. Frame 72 is the end of the three-second interval. The export has frames 0 through 71.

## Reference run

On an Apple M2 with headless Chromium 149.0.7827.55, the motion sampled 72 frames and returned to the same geometry in reverse. The limb and stripe stayed connected without diagnostics over the example's −19° to +38° range. Deliberately extreme poses triggered width, foldover, crossing and cutout warnings in the tests.

| Check | Observation |
| --- | --- |
| Standalone 1280 × 720 playback | 95th percentile interval of 17.7 ms over 171 samples after warm-up. The target was below 33 ms. |
| Geometry and SVG update | 95th percentile of 0.2 ms across 216 iterations with a bounding-box read. This excludes full display latency. |
| Edge at 4× | One scan across the upper border found 0–1 partially covered pixels on the vector path and 10 on the mesh. |
| Animated SVG | Exact match on all 14 sampled images. |
| Lottie SVG renderer | Six of 14 images exceeded the trial tolerance. All six were 1× samples. Inspect frames 0, 12, 24, 48, 60 and 71. |

For Lottie, the provisional review threshold is a difference above 3/255 in any RGB channel on more than 0.1% of the image. The demo records this separately from exact SVG equality. Treat Lottie output as a preview. The measured edge advantage applies to this simple rig and texture size. It does not establish parity for a more complex character, other browsers or a higher-resolution texture.
