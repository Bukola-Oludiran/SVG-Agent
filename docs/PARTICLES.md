# Add particles to an SVG film

A Film v1 shot can carry one optional particle recipe. The player draws sparks, mist and petals on a transparent canvas over the artwork. It leaves the SVG, bindings and motion tracks unchanged.

## Reproduce the passage

Start with the Moonrise film from [Illustration lighting](LIGHTING.md). Run these commands in the repository root. Use a new output directory for each command.

```sh
npm run film -- particles moonrise/film.project.json passage examples/particles/passage.json passage
npm run film -- package passage/film.project.json player
npm run film -- render passage/film.project.json movie
```

The last argument of the first command selects a shot by ID. The command replaces that shot's recipe in a new film. It writes the normalized recipe to `particles.json` and the preview and final budgets to `report.json`.

Open `player/film.html` offline. At frame 96, switch **Particles** between Full, Preview and Off. The whale's eye should stay in position. These settings affect the view only. Save the film to keep the recipe. To change the final result, edit the recipe and run the first command again with a new output directory.

## Carry weather across a cut

Use the same seeds, emitter settings and density on both shots. The optional plan field `frameOffset` advances the simulation by that many frames at the start of the shot. Its default is zero. Keep each birth interval on the shared clock. Set its end to cover the full sequence. Extending a very short birth interval can change its initial distribution, so set the same intervals up front.

For example, after 264 frames, set `"frameOffset": 264` on the next shot. Its frame zero now samples particle frame 264 through the new camera. The optional plan field `"fadeOut": [102, 143]` uses local shot frames. It keeps full opacity through frame 102 and eases the whole layer to zero at frame 143. Reduced motion still suppresses the layer. Older players with strict schemas need an updated player bundle for these fields.

## Emitter settings

| Field | Meaning |
| --- | --- |
| id, kind, seed | Unique emitter name, spark, mist or petal, and an unsigned 32-bit integer seed. Use different seeds for independent paths. |
| count | Maximum number of concurrent slots in this emitter before density and budget limits. |
| birth | First permitted birth frame and exclusive end frame, on the particle clock. A negative start fills the scene before frame zero. |
| lifetime | Positive whole number of frames. The first birth in each slot has a seeded offset. It repeats every lifetime while births are permitted. A particle can survive the end of the birth range. |
| origin, spread | Center and full width and height of the birth rectangle in composition pixels. X increases right. Y increases down. |
| velocity, wind | Base velocity and shared drift in pixels per second. Velocity has seeded variation. Wind adds the same offset to all paths in the emitter. |
| depth | Zero follows the screen. One follows the shot camera. Intermediate values interpolate camera center and scale. Higher values draw later. |
| size | Minimum and maximum size in pixels before camera scaling. The spark halo extends to four times this size. |
| color, opacity | Six-digit hex color and maximum opacity from zero to one. |

The sampler derives the generation and age directly from the shot frame. It never integrates from a previous frame. A cut starts a new clock. Motion offsets and performance holds do not stop the weather. All particles draw above the artwork. Depth does not mask particles behind individual SVG elements. Motion blur is disabled.

## Budgets and accessibility

- Set `density` from zero to one. The requested count is the total slot count multiplied by density, rounded down. Zero removes all particles.
- Set `maxActive` to a whole number from 0 to 1200. Each emitter receives a proportional share. The sampler caps work before it evaluates positions. Offscreen particles still count toward the cap. It skips drawing them once their full extent leaves the frame.
- Set `previewDensity` from zero to one. Draft and verify use this fraction of the capped slots. Each selected slot follows the same path in the final film. Verify compares against a clean preview at that density. Final mode always uses a new full-density player.
- The player honors reduced motion on load and when the preference changes. It hides decorative particles and stops playback. Manual seeks remain available. Offline render and HyperFrames use the authored density.
- Inspect `particleStats` on the player or `frames[].particles` in the capture manifest. The report lists requested and allocated slots, selected counts in emitter order, active, culled and visible counts. Reasons include `active-cap`, `preview-density` and `reduced-motion`.
- Keep the Film v1 project for editing. The compatible film and single-shot Motion Studio exports omit the overlay. PNG and MP4 contain the rendered effect. A raw SVG does not include it.

## Measure preview performance

Run the [M22 preview benchmark](INCREMENTAL.md) in two separate processes.

```sh
node --import tsx scripts/preview-speed.mts baseline
node --import tsx scripts/preview-speed.mts particles examples/particles/passage.json
```

The second trial uses full density in both players. Each trial checks the same 30 edits on three scenes at 960 × 540 and 20 lantern paint times. Compare median retained and clean capture times in `speed.json`. Divide hostPeakKiB by 1024 for peak Node RSS in MiB. This excludes Chromium and graphics memory. Capture times include PNG creation.

### Reference measurements

Chromium 149.0.7827.55 produced these results on the development host. The last two rows used separate sequential runs of the same checkout. Both runs passed the retained versus clean image comparisons.

| Trial | Retained median | Clean median | Ratio | Lantern p95 | Peak Node RSS |
| --- | ---: | ---: | ---: | ---: | ---: |
| M22 original | 64.8 ms | 464.8 ms | 7.18× | 147.4 ms | 325.4 MiB |
| M32 without particles | 64.6 ms | 485.0 ms | 7.51× | 149.8 ms | 337.5 MiB |
| M32 with 500 slots | 131.5 ms | 590.8 ms | 4.49× | 206.3 ms | 254.7 MiB |

Full density roughly doubled the retained capture time. The 500-slot trial still met the M22 targets of at least 2× speedup and a lantern p95 below one second. Memory can vary across runs. The lower host peak in this trial does not establish a memory saving. The painting surface lives in the browser.
