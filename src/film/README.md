# Film Studio

Inspect final screen paths, local positions and moving contacts with [Motion paths](../../docs/M85-MOTION-PATHS.md). Run `npm run film -- trace-demo output/m85` to compare both versions of the switch press offline.

`npm run film:studio` opens `/film.html` alongside Motion Studio on port 5175. `npm run studio:build` builds both pages. Film Studio loads portable film JSON, plays/scrubs across shots, and downloads the film or current shot. Downloaded shots include film visibility as ordinary motion keys and open in Motion Studio.

```ts
import { parseFilm, evaluateFilm, exportShot } from 'svg-agent/film/core'
import { createFilm } from 'svg-agent/film/player'
const film = parseFilm(json)
const controller = await createFilm(container, film)
await controller.seek(8) // incoming shot owns the boundary
controller.play()
controller.pause()
controller.destroy()
```

The container needs nonzero dimensions. Playback starts paused, stops at the endpoint, suspends hidden/offscreen time, and honors reduced motion. Explicit seek remains available. `revert()` pauses at the first film frame. The core has no DOM or Pixi dependency; the player lazy-loads Pixi only for mesh projects.

Film v1 embeds ordinary Studio projects in a `projects` registry. Shots contain `id`, `project`, `durationFrames`, `motionStartFrame`, camera keys, visibility cues, and notes. Film dimensions and integer fps define a fixed composition. Camera keys are y-down composition centers and positive scale, starting at frame zero. Their optional easing applies to the outgoing segment. Shots abut; the film endpoint holds the last frame. The optional audio extension adds a soundtrack. Cuts have no transition frames.

Visibility targets need frame-zero state, ordered cues, and no competing opacity track. The renderer applies visibility after motion. Film motion amplitudes are resolved in the fixed viewport before camera/display scaling; ordinary motion consumers retain existing screen-pixel behavior. `MotionOptions.referenceViewport` supplies this coordinate reference to the SVG renderer. Rig-generated textures preserve 2x detail but crop transparent margins; optional `texture.rect` carries placement for static WebGL fallback. Existing full-document textures still work.

`bakeAttachment` accepts an evaluated hand/prop anchor in y-down composition pixels and emits per-frame x/y motion keys; it does not infer anchors, retarget rigs, or solve constraints. `exportShot` preserves source/rig data and bakes visibility cues. Motion start offsets remain reflected in the exported timeline.

```sh
npm run film -- validate film.project.json
npm run film -- inspect film.project.json
npm run film -- capture film.project.json /tmp/review-new --frames 0,191,192,383,384,575
npm run film -- package film.project.json /tmp/offline-new
npm run film -- render film.project.json /tmp/render-new
npm run film -- hyperframes film.project.json /tmp/hf-new --start 2
```

Output directories must be new. Packaging embeds all project data and bundles the browser player: open `film.html` with `player.js` beside it, including from file://. Capture defaults to first/middle/last shot frames. Render drives exact frame seeks and writes a PNG sequence plus an H.264 MP4 (CRF18/yuv420p). Films with audio include a stereo AAC track. Chromium, FFmpeg, and ffprobe must already be installed. Encoding metadata and input/frame hashes are recorded in `manifest.json`; missing FFmpeg leaves PNGs but fails MP4 completion. Runtime diagnostics and static WebGL fallback fail capture/export. Deterministic raster hashes are scoped to the same browser environment; encoded video is lossy.

`npm run film -- hyperframes film.project.json /tmp/hf-new --start 2` bundles `src/film/hyperframes.ts` as `svg-agent-film.js` (global `SVGAgentFilm`) and writes `snippet.html`, a HyperFrames clip with the film inlined. `mountHyperFramesFilm(container, film, { start })` listens for HyperFrames' `hf-seek` event, renders film time `max(0, time − start)`, and passes that render to `detail.waitUntil` so HyperFrames captures after it. Playback, reduced-motion and off-screen pausing are disabled: HyperFrames seeks every frame. The listener is registered synchronously so no early seek is lost, and the container must already have a size.

Run `npm test -- test/film.test.ts`, `npx playwright test e2e/film.spec.ts e2e/film-hyperframes.spec.ts`, and the existing motion/Studio checks after shared-renderer changes. Visual review remains necessary for story readability, prop handoffs, pose changes, and foot contacts.

## Camera depth

See [Camera depth and coverage](../../docs/DEPTH.md) to stage SVG groups, check overscan, and export standard Film v1 tracks.

## Camera direction

See [Direct a camera by subject](../../docs/CAMERA.md) to plan a reveal, pin frames and compare two camera moves offline.

## Illustration lighting

See [Relight an SVG film](../../docs/LIGHTING.md) to change materials and time of day, protect selected paints and verify export compatibility.

## Particles and atmosphere

See [Add particles to an SVG film](../../docs/PARTICLES.md) for seeded sparks, mist and petals, preview settings and frame budgets.

## Synchronized audio

See [Soundtracks and cues](../../docs/AUDIO.md) for local WAV input, Web Audio playback, performance timing, offline packaging, and AAC export.

## Mechanical review

See [Review and repair an SVG shot](../../docs/REVIEW.md) for explicit constraints, frame evidence, protected regions, reversible key edits and blind review packets.

## Six-shot production

[Build and check The Wandering Bell II](../../docs/BELL-II.md) from the two lighting passes, shot boards and synthesized stems. The guide covers the separate blind review.

## Acting beats

[Direct acting beats and review deliberate holds](../../docs/M86-ACTING-BEATS.md) with a separate beat sheet. Compare stepped poses and directed timing, then verify named releases against the original film clock.

## Reach and impact

[Edit a reach and verify contact](../../docs/M87-REACH-PATHS.md) against a moving button. Compare the two paths and inspect the wrist, shoulder and fingertip.

## Character coverage

[Find the first broken frame](../../docs/M87-1-COVERAGE.md) by comparing the foreground and underlying fills, paint order and projected pivot distance.

[Edit and verify a facial backing](../../docs/M87-2-FACE-COVERAGE.md) through a blink, compare protected features and reverse the patch.

[Repair a neck and sleeve](../../docs/M87-3-JOINT-COVERAGE.md) with local anchors, a separate hand view and checks for contact and palm size.

[Inspect the face, joints and prop handoff together](../../docs/M87-4-MOTION-INSPECTION.md). Save a view, reproduce the frames, undo both edits and collect an independent ballot.
