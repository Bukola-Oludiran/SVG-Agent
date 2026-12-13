# Direct path deformation · Experimental

This prototype keeps a closed silhouette, a cutout and an open stripe as cubic SVG paths while the joint moves. It uses the motion clock and the existing bone transforms. It is opt-in and leaves Studio projects, Film v1 and the default players unchanged. Keep the mesh renderer for textured art.

## Run the comparison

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
