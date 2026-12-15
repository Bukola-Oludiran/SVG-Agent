# Film v1 contract

`FilmProject` is defined by `src/film/core.ts`. It embeds a registry of ordinary Studio projects; each shot references a registry key. `version`, `id`, `title`, `width`, `height`, `fps`, opaque six-digit hex `background`, `projects`, and ordered `shots` are required. `notes` is optional.

Each shot has `id`, `project`, positive integer `durationFrames`, optional nonnegative `motionStartFrame` (default 0), `camera`, `visibility`, and `notes`. A camera key has `frame`, `x`, `y`, positive `scale`, and optional motion easing name. The first key must be at frame 0; subsequent keys strictly increase within the shot. Camera x/y are y-down composition pixels. Scale 1 with the composition center is the full view. Easing belongs to the outgoing key.

A visibility cue is `{frame,target,visible}`. Every cue-controlled target needs an explicit frame-zero state and strictly increasing subsequent frames. These cues override rendered opacity after motion evaluation; conflicting motion opacity tracks are rejected. Pose variants should have mutually exclusive visibility.

Shots abut in array order. At a boundary, the incoming shot owns the frame. End-of-film seeking holds the last valid frame. Motion time is `(shotLocalFrame + motionStartFrame) / fps` seconds. Film evaluation is independent of seek history. Ordinary motion still uses seconds, degrees, and positive-upward displacement; camera coordinates have a different y direction.

Use `parseFilm`, `evaluateFilm`, `totalFrames`, and `exportShot` from `svg-agent/film/core`. `exportShot` bakes visibility cues into ordinary hold-opacity tracks so the result opens correctly in Motion Studio. `bakeAttachment` takes an evaluated y-down composition anchor, fixed offset and rest point, then emits ordinary x/y motion tracks at each requested frame. It does not infer a hand anchor or solve geometry.

Film playback fixes the composition dimensions before camera and responsive scaling. Standalone Studio screen-pixel motion can differ at another viewport size; inspect interactions in the film capture at the authored resolution.

`createFilm(container, film, options)` from `svg-agent/film/player` starts paused and returns play/pause/seek/revert/destroy, time and diagnostics. Await seek before capture. Reduced motion disables play but permits explicit seeking. Revert returns to the first film frame. The container needs nonzero width and height. Keep the offline package's `player.js` alongside `film.html`.

CLI `capture` defaults to first/middle/last frames of each shot, or accepts `--frames 0,23,24` for exact probes. `render` writes every PNG and an H.264/yuv420p MP4. With a Film audio plan, the renderer includes stereo AAC and writes a separate WAV. Without audio the video is silent. Check the sample count, peak and clipping report. The rehearsal SRT remains a sidecar. The manifest records hashes and rendering/encoder versions; compare PNGs only within the same rendering environment. Video encoding is lossy. The default evidence is local smoke evidence, and `visualReview: pending` requires an actual visual review recorded separately.

### Shot timing extension

An optional `performance` declares an ID, linked baked track IDs, optional facing, gaze, grip and a shot-local hold. Only the selected tracks hold. The shot clock, camera and visibility cues continue. Use `film inspect` to compare both sides of cuts. Use `film portable` for older Film v1 readers. Keep the source film for shared artwork edits. See `docs/REPERTOIRE.md` in the checkout.
