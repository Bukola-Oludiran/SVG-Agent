# Production trial · Local results

Ten scripted briefs passed all 30 revision checks. Each brief had one paint request, one timing request and one shape replacement. The paint request ran three ways. Count it once per brief. These examples were available during development. Independent approvals, unseen briefs and human labor measurements are still open.

## Reproduce the run

Run from the checkout with the locked npm dependencies and Playwright Chromium. Install FFmpeg and ffprobe for video delivery. Set `VECTORCRAFT_CLI` to an absolute executable path to include the integrated backend. Keep it unset for a native run. Use a new directory.

```sh
npm ci
npx playwright install chromium
npm run trial:check
npm run trial -- local-trial
```

1. Read `local-trial/inputs.json`. It records the environment, limits and hashes of the ten inputs before the first scored edit.
2. Open `local-trial/results.json`. Check `failed`, `missing`, `summary` and `paintParity`. A missing optional tool leaves its checks unverified. A failed check or unequal paint screenshots gives a nonzero exit status.
3. Open `local-trial/player/film.html` offline. Use **Open film** to compare `original.film.json`, `vectorcraft.film.json`, `timing.film.json` and `product.film.json` inside `fox-pickup`. Use `native.film.json` if VectorCraft was skipped. Each edit starts from the original film.
4. Inspect frames 59 and 60. The fox lifts the cup across a cut. Check the hand and handle during the lift. The release moves from frame 120 to 126 only in the timing version.
5. Open `fox-mascot/product.html`. Select **Wave** and then **Cancel** during the gesture.
6. Inspect `shot-reach.project.json` and `shot-toast.project.json` in Motion Studio. Use the film to check the camera. The shot exports retain the source motion clock.
7. Check the `delivery` row and `render/manifest.json`. Play `render/fox.mp4` at normal speed. A human must assess acting and clarity.

## Edit and recover a revision

Use a copy of the store to preserve the evidence. The commands below apply to a fresh native trial store, including the native store from a run with both backends.

```sh
cp -R local-trial/fox-pickup/native recovery-copy
node --import tsx cli.ts project inspect recovery-copy
```

Copy the current `revision` value into `CURRENT`. The store contains a committed cuff edit with an original parent.

```sh
CURRENT=replace_with_current_revision
node --import tsx cli.ts project undo recovery-copy --revision "$CURRENT"
node --import tsx cli.ts project export recovery-copy --out recovered.film.json
```

Compare the recovered project with `fox-pickup/original.film.json` as JSON. Use the revision returned by undo for a new edit. [The project guide](VECTORCRAFT.md) covers staging, inspecting, committing and redoing a change. To repeat the test with the linked master, copy `fox-pickup/vectorcraft` instead. Keep its hash-named files together.

## Reference results

The reference machine was an Apple M2 running macOS on arm64. The run used Node 26.3.0, Chromium 149.0.7827.55, VectorCraft CLI 0.12.0 and FFmpeg and ffprobe 9.0.2. Preparation took 802 ms before browser launch. Each timed row had a 30 s budget, with a separate 150 s limit for delivery.

| Operation | Passed | Median edit time | Median including checks |
| --- | ---: | ---: | ---: |
| Browser DOM fill | 10/10 | 1.5 ms | 92.4 ms |
| Native SVG-Agent fill | 10/10 | 102.6 ms | 199.4 ms |
| SVG-Agent with VectorCraft fill | 10/10 | 162.6 ms | 307.6 ms |
| Six-frame hold | 10/10 | 0.9 ms | 2.7 ms |
| Template path replacement | 10/10 | 0.8 ms | 88.2 ms |

The browser baseline sets one attribute and reparses the film. The managed edits also initialize the store, measure the change, commit, undo and redo. VectorCraft additionally saves and reopens a master. All three use SVG-Agent playback. Durations include machine work only. The results do not measure authoring labor, inference cost or the speed of a standalone VectorCraft artist.

## Compatibility and limits

| Combination | Observed result | Scope |
| --- | --- | --- |
| Summit and sprout logo reveals | Passed | Badge fill, delayed reveal and alternate silhouette |
| Route and cycle diagrams | Passed | Marker fill, rotation hold and alternate marker |
| Fox and robot nod | Passed | Same characters as the other scenes, with a separate head action |
| Fox and robot interactive wave | Passed | Offline start, cancellation and return to idle in both characters |
| Fox and robot pickup | Passed | Two shots, independent handles, fixed camera keys and replacement cup bodies |
| Ten consecutive edits and ten undos | Passed with each backend | Native took 0.77 s. VectorCraft took 1.52 s. A missing target left both histories intact. |
| Offline player and silent MP4 | Passed for the fox paint edit | Six seconds at 24 fps, 144 frames at 1280 × 720, 50.84 dB PSNR. Rendering and encoding took 12.29 s. |
| Linked geometry replacement, mesh texture edits, other browsers and other VectorCraft versions | Unverified | A template path change creates a separate SVG copy. It does not rebind a master. |

Every paint lane preserved all 65 named bindings across the ten inputs. Each edited shape changed the sampled picture. Hiding it restored the same protected pixels. All three paint lanes produced the same complete screenshot per brief. This pixel comparison covers one selected pose per brief. The timing test compares motion channels over all 888 frames across the ten films. It checks the affected action against a delayed source clock and leaves the other channels on the original clock.

Pickup tests measured the hand and handle in Chromium at device scale 1. They sampled all 144 frames forward and backward for each version. The largest grip gap was below 0.001 CSS px and reverse seek drift was zero. The 95th percentile for seek and landmark measurement was about 0.2 ms across 132 measured forward seeks per version after warm-up. This excludes screenshot capture, encoding and display latency.

## Failures and open decisions

The first run failed on ten pickup rows. An injected TypeScript helper was unavailable inside the browser. Inlining the coordinate calculation in the browser callback fixed the measurement. A failed measurement cannot pass. The regression tests also reject changes to other layers, a moved camera, wrong hold length, invisible edits and duplicate scores.

For a comparative release decision, freeze unseen briefs, reference approvals, budget and versions before testing. Use the same model for direct SVG, standalone VectorCraft, native and integrated workflows. Include a video model for shared video tasks. Assign anonymous clip IDs before independent review. Keep project editability scores separate. Record failed attempts, time to approval, human corrections, rendering, inference and rigging costs. Compare accepted versions at quantities 1, 10 and 100. Report the denominator for each applicable workflow.

Keep `releaseApproved` false until those results exist. The proposed gate requires 27 of 30 revisions, complete binding preservation, at least 25% lower median human revision time and no drop in blind approval. The scripted results alone cannot establish this gate.
