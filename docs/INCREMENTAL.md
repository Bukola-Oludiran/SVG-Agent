# Milestone 22 · Incremental film previews

Compare alternatives to the same approved film. A batch holds the artwork open in one offline Chromium session. It does not write a new project revision. Publish approved edits through the existing revision workflow.

## Try the lantern example

Use the local Node dependencies and Playwright Chromium. Use new output directories.

```sh
node --import tsx scripts/preview-speed.mts m22-run
npm run film -- preview m22-run/lantern-film.json m22-views m22-run/requests.json
```

The benchmark adds an ID to an existing ellipse inside the main temple lantern group `lamp5541` in a copy of the original film. Frame 66 shows the lantern near the center. Open `m22-views/preview-000.png` through `preview-004.png`. The images show the original, paint alternative, motion alternative, camera alternative and original again. Check the PNG hashes and timings in `previews.json`. The first and last images must match.

## Author a batch

Use zero-based frames and key indices. Each item starts from the input film. The following example works with the benchmark copy.

```json
{
  "width": 960,
  "requests": [
    { "frame": 66 },
    { "frame": 66, "mode": "verify", "edit": { "kind": "fill", "project": "valley", "target": "lantern", "fill": "#00e2ff" } },
    { "frame": 66, "edit": { "kind": "motion", "project": "valley", "track": "leviathan-y", "key": 1, "value": -16 } },
    { "frame": 66, "edit": { "kind": "camera", "shot": "voyage", "axis": "x", "key": 22, "value": 1035 } },
    { "frame": 66, "mode": "final" }
  ]
}
```

- **Draft** is the default. It reuses the mounted SVG, updates the pose or a single named solid fill and reuses a PNG when the complete frame key matches. If a draft page fails, the session drops its cached data and makes one fresh attempt. The report labels this as `clean-retry`.
- **Verify** compares the draft PNG with a new player in a clean context. A byte mismatch fails the request, clears the cache and disables reuse for that session.
- **Final** bypasses cached frames and mounts the resolved project on a fresh page. This is a still at the requested width. Full film export remains independent.
- **MCP** exposes `film.preview` with the same request format and an optional revision ID. A call returns alternating report and image blocks. Send up to six alternatives in one call, at widths up to 1920 px. The CLI accepts up to 100 requests, with a maximum dimension of 4096 px.
- **TypeScript** callers can use `FilmPreviewSession.open(film, width)` from `src/film/preview.ts`. Await each `render(frame, edit, mode)` and close the session in a finally block. Open another session when the approved film, installed fonts or viewport changes.

## Invalidation and recovery

The frame key includes the complete base film digest, output dimensions, Chromium version, frame, evaluated camera, paint override and motion samples. The base digest includes definitions, ancestor transforms, visibility cues, pivots and attachments. Using the evaluated pose covers delayed, repeated and held channels. Unaffected samples can reuse a cached frame even if a distant key changes.

The dependency index tracks named descendants and consumers of gradients, masks and clips. A change to inherited transforms affects descendants. Bounds combine old and new screen rectangles. Unknown effects, strokes, changed camera or changed frame use the full viewport. Bounds are advisory. Chromium paints the retained scene and the screenshot covers the full frame. No tile stitching is used. The PNG cache holds up to 12 entries and 16 MiB per session. At most two source trees and two compiled shot motions are retained. Unsupported effects and mesh motion use the clean player. Paint edits require the existing static SVG exchange subset.

The native project store separately retains one comparison basis per open store. It reuses the original pixels, isolated mask and hidden-target pixels when source hash, target and width match. Font policy and renderer are fixed within that process. The candidate always renders and passes the protected-region check before staging. Each new CLI process starts cold. This measurement is separate from the timed Chromium alternatives.

## Verification

The speed script compares 30 changed images and 30 restores on three fixtures at 960 × 540. It adds 14 separate lantern colors to estimate the 95th percentile over 20 recolors. It also checks nearby frames in shuffled order, closes a live preview page, corrupts a cached copy on each fixture and confirms the clean recovery. No failed cache output can pass verify mode.

Use the ratio of the two medians for the speed target. The timing starts before resolving an edit and ends after PNG capture. A clean request includes creating and closing a fresh browser context within the same running Chromium process. Cold session timing includes bundling and browser launch. Node peak RSS excludes browser memory. The trials do not measure human authoring time, project commit latency or full video export throughput. Capture stays sequential.

### Local reference run

Apple M2, Node 26.3.0, Chromium 149.0.7827.55. All 30 affected frames matched clean PNGs and all 30 restores matched their original. All 14 extra color checks passed.

| Metric | Result |
| --- | --- |
| Warm median across three scenes | 64.8 ms |
| Clean median across three scenes | 464.8 ms |
| Ratio of medians | 7.18× |
| Lantern p95 over 20 colors | 147.4 ms |
| Cold Bell session | 822 ms |
| Host peak RSS | 325.4 MiB |
| Bell PNG cache after the trial | 4.83 MiB |

The main lantern recolor changed 189 pixels in a 17 × 21 region. The CLI and MCP returned identical hashes for the same five requests. The saved revision stayed unchanged.
