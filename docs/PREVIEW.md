# Milestone 21 · Recoverable previews

A native resvg-js 2.6.2 abort ended the original still preview of *The Wandering Bell*. Both rasterize and the project preview aborted on the final SVG in the reference environment. The film player uses Chromium and continued to work.

## Reproduce the checks

Use Node with the installed dependencies, local Playwright Chromium, FFmpeg and ffprobe. Choose new output directories. Run from the repository root.

```sh
npx vitest run test/preview.test.ts test/project.test.ts
node --import tsx scripts/preview-check.mts out-m21
npm run film -- render out-m21/film.project.json out-m21-film
node --import tsx scripts/preview-verify.mts out-m21-film
```

The check process deliberately aborts a disposable subprocess, forces one to time out and exercises two expected errors. It needs no model or credentials. A missing Chromium installation fails the fallback test. The separate linked-master test runs when VECTORCRAFT_CLI points to the installed binary.

- The runner unpacks the pinned 16-second film in `examples/preview/bell.json.gz`. The drawing and motion are embedded. The score and MoonXML are identified by hash in `reference.json` and remain in the original production package. This export is silent.
- `inputs.json` records the environment and four fixture hashes. `requests.json` records the 100 requests. `results.json` describes the edit, protected pixels, motion hash and restored revision. The first request per scene approximates a cold load. The remaining requests share a host but start fresh native processes.
- The production lantern has no individual paint ID. The runner names the existing orange ellipse under lamp4818 in a copy, then checks that the original preview hash still matches. It stages a color change, checks the mask and motion, commits the local fixture revision, reopens it and undoes the change three times. These are project revisions inside the test directory.
- `manifest.json` includes frame hashes, capture times, stage durations, the host process peak RSS through each stage, failure details if available and up to 12 repeat seeks. For the reference film, the verifier reads every PNG and compares it with both the manifest and the frozen original. It requires the pinned Chromium version. Investigate platform or font differences separately. Never silently replace reference hashes.

## Recovery contract

Use `rasterizeDetailed(svg, options)` or `store.previewDetails(asset, revision)` to get bytes, dimensions, renderer, elapsed time, child peak RSS and the number of adjusted shapes. The CLI includes metadata alongside the output path. MCP returns the PNG followed by the metadata. The byte-only APIs still return images and log any fallback to stderr.

The native worker uses a separate process. The host bounds the input at 16 MiB, each output dimension at 4096 px, the V8 heap at 256 MiB, output pipes at 72 MiB and native execution at eight seconds. The worker samples native process RSS every 25 ms with a 512 MiB cutoff. Sampling can miss a brief spike. Browser and encoder memory are outside the Node host figures. Project previews also enforce the prior intrinsic dimension limit.

The minimized failure in `examples/preview/offscreen.svg` contains a single translucent triangle under a scale and translation. Moving it into view or removing opacity avoided the abort in the pinned environment. In a temporary rendering copy, the worker moves object opacity to fill opacity for simple unstroked offscreen ellipses and absolute paths whose entire control hull lies outside the viewport. It skips shared effects and uncertain transforms. The artwork and motion data are never rewritten.

If the worker aborts, exits unexpectedly or times out, compatible stills get one offline Chromium attempt with a 15-second worker deadline. The project SVG validator restricts input before an inert Image decode. No navigation to the artwork is required. The result identifies the original failure. Invalid requests and limit violations return errors. Exact pixel measurements use native pixels only. A failed comparison stops staging before publication. Reopen the original revision, inspect the diagnostic and correct the source or retry the operation.

## Reference run

Apple M2, macOS arm64, Node 26.3.0, resvg-js 2.6.2, Playwright 1.61.0, Chromium 149.0.7827.55. No system fonts for the still benchmarks. These timings apply to this local run.

| Check | Observed result |
| --- | --- |
| Mixed requests | 96 native images, two successful browser recoveries and two expected errors. The host survived. |
| Bell still at 640 × 360 | 233 ms first request, 220 ms median subsequent requests. 535 offscreen shapes adjusted. |
| Independent grid of 12,000 rectangles | 129 ms first request, 121 ms median subsequent requests. |
| Single-lantern edit through staged preview | 1.83, 1.63 and 1.53 seconds at 640 px. Six changed pixels, none outside the mask. |
| Full export | All 384 PNGs matched the original. All 12 reverse seeks matched. The encoded film scored 44.66 dB PSNR. |

Isolation adds startup cost, especially on a small drawing. The small lantern took about 98 ms on repeat requests versus a few milliseconds in process. For M22, first measure worker reuse and the four native raster passes used in a staged comparison. Keep a clean full render as the reference. Measure the planned 960 × 540 latency goal separately.

## Timed authoring study

Freeze the original brief and require a cropped opening on the swinging bell, the blink, a complete wide reveal, two foreground cranes, synchronized score and an editable film. Give both workflows the same starting materials. Record operator ID, prior familiarity, active minutes for planning, scripting, drawing, correction and review, render waits, retries, cost and final approval. Keep the original workflow available to the comparison operator.

The original production recorded no human labor times. A scripted rebuild verified identical MoonXML, SVG, motion, project and score. It measures computation only. Leave the human baseline open until a timed reconstruction is observed.
