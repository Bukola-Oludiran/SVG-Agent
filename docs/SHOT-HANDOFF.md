# One editable shot • M82

Start in a clean working directory. Use an SVG-Agent checkout with dependencies installed and the matching four skills. Set `S` to the absolute directory containing the four installed skill folders. A version check covers all four. Browser checks need Chromium, permission to bind a local port and a writable Vite cache in the checkout. Use approved local execution or a writable checkout if sandboxed. MP4 export uses FFmpeg.

```bash
export SVG_AGENT_DIR="$HOME/Code/SVG-Agent"
export S="${S:-$HOME/.codex/skills}"
D="$S/svg-agent-draw/draw.sh"
F="$S/svg-agent-direct/scripts/film.sh"
A="$S/svg-agent-animate/scripts"
R="$S/svg-agent-rig/scripts/rig.sh"
"$D" --version
"$F" --version
```

For a brush proof only, run `"$D" "$SVG_AGENT_DIR/examples/illustration/phase-6/gestures.xml" nib 600`. Inspect `nib/out.svg` and `nib/thumb.png`. Native SVG skips this step.

## File contract

- `brief.md` fixes the intent, framing, clock and protected features. Keep decisions, frame numbers, revision time and unresolved issues in `review.md`.
- `source/shot.json` sets the format. Example `{"title":"Beacon","width":640,"height":360,"frames":48,"fps":24,"background":"#102139"}`. Use even dimensions for video.
- `source/art.svg` uses a matching `viewBox="0 0 640 360"`. Use plain groups, paths, basic shapes, gradients, clips and masks with explicit attributes. Avoid CSS, filters, text and external resources. Name every motion, contact and paint target. Keep a generator or MoonXML alongside the SVG if used.
- `source/motion.json` is version 1 MotionSpec. Start with `{"version":1,"seed":1,"presets":[],"tracks":[],"sequences":[]}`. The builder sets preview duration. Track keys use seconds. For example `{"id":"turn","target":"head","property":"rotation","pivot":{"kind":"point","space":"document","x":320,"y":160},"keys":[{"time":0,"value":0},{"time":0.25,"value":0,"ease":"sine.inOut"},{"time":1,"value":15}]}`. See the animation skill's motion format.
- Optional `source/exposures.json` is an M79 sheet with the same fps and frame count. Example layer `{"id":"indicator","drawings":["lit","dim"],"ranges":[{"start":0,"end":12,"drawing":"dim"},{"start":12,"end":48,"drawing":"lit"}]}` inside `{"version":1,"frames":48,"fps":24,"layers":[...]}`. Use sibling groups under the named layer. Keep the sheet for later edits.
- Optional `source/events.json` holds local landmarks and times for contact probes. See the animation skill's event probes reference.

## Build and review

```bash
"$R" --inspect "$PWD/source/art.svg" > inspect.json
"$F" shot build source original
"$F" validate original/film.json
"$A/animate.sh" original/project.json - poses --duration 2 --frames 9 --size 384
"$A/events.sh" original/project.json - source/events.json contacts 512
"$F" capture original/film.json stills --frames 0,5,6,7,18,30,47 --fresh-svg
```

Use your duration and frame list. Skip the events command if no probes are needed. Review `poses/frames.png` and `poses/onion.png` for spacing, `contacts/report.json` for gaps, and `stills/frames.png` at the final framing. The builder creates a centered, silent, one-shot film. Use the full film workflow for audio, cuts, camera moves or mesh projects.

## Revise only the requested action

Save an edit in `edit.json`. Both operations are optional. Choose at least one.

```json
{"paint":[{"id":"glass","attribute":"fill","from":"#54dfcb","to":"#ff8065"}],
 "shift":{"tracks":["swing-turn"],"start":6,"end":31,"frames":3}}
```

Paint checks the exact existing hex value. Use fill, stroke or stop-color on a named stop of a private gradient. Check the inheritance of group colors. Select simple, frame-aligned, unrepeated track keys by a half-open range. The end may include a terminal key by setting it one beyond the frame count. Include the last hold before motion begins. Check neighboring interpolation. Redraw changed overlaps manually. Edit drawing exposures in the sheet and rebuild into a fresh directory.

```bash
"$F" shot revise original edit.json revision
"$F" validate revision/film.json
"$F" capture revision/film.json revised-stills --frames 0,8,9,10,21,33,47 --fresh-svg
"$F" render revision/film.json movie --fresh-svg
"$F" package revision/film.json player
```

Each build writes art, motion, project, film and a revision record. Revisions read `original/film.json` and check its digest against `original/record.json`. Generated sibling files are exports. Keep the source folder intact. Inspect `revision/record.json` for key moves and sampled timing differences. The check compares other motion channels on every frame. Parented children can move with their parent. Check the pixels and contact again. Deliver `movie/study.mp4` or the complete `player/` with the source and both versions.

## Run the worked example

From another empty directory after setting the environment above, run the following check. The lamp pivots around a stationary bracket. The indicator changes drawings on a separate clock. The edit changes the glass and delays the swing three frames.

```bash
bash "$SVG_AGENT_DIR/examples/illustration/phase-6/handoff/check.sh"
```
