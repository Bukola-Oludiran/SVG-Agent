# M53 · Hybrid scenes

**Just a Box** runs for 216 frames at 24 fps. Mira gets up, walks to Sol and hands over a talking parcel. A moving camera passes a gate, follows the exchange over the counter and pushes in on the passenger's reply. Play the nine seconds at normal speed first.

## Build and edit

Run these commands from the installed checkout. Each command that writes a scene needs a new directory.

```sh
npm run film -- hybrid demo bay
npm run film -- hybrid inspect bay
npm run film -- render bay/film.json movie --verify-all --fresh-svg
npm run film -- package bay/film.json player
```

Open `bay/review.html` offline. Use **Step** to check boot contact. At **Shared grip**, hide the counter. Check that Sol's body continues behind it and the fingers stay on the handle. Switch off the light strips to see the underlying surfaces. These switches affect inspection only.

Select frame 149. Move **Truck** to +14. Select **Rebuild**. Save the camera. To make a revised film, pass the downloaded array as the last argument.

```sh
npm run film -- hybrid bake bay revised camera.json
npm run film -- hybrid bake bay reopened
```

The camera move affects frames 112 through 162 inclusive. Frames 111 and 163 still use the original poses. `summary.json` identifies affected projections relative to the input stage. The current compiler rebuilds the complete shot. The report describes which frames changed, without claiming an incremental speedup. Keep the sound mix and the drawing banks.

| Input | What to change |
| --- | --- |
| `set.json` | World-space surfaces, fills, light strips, reflections, convex mask corners and outline weights. Keep each mask aligned with its solid. |
| `art.json` and `rig.json` | SVG drawings and body bindings. Preserve joint names. Update the rig and turn artwork hashes when replacing drawings. |
| `body.json` and `turn.json` | Foot plants, grips, action timing, facial drawings and mouth exposures. |
| `stage.json` | Lens keys, depth, contact planes and background placements. `camera.json` is a copy of the keys for the optional override. |
| `timing.json` | Film settings, audio, voice sources, permissions and cues. Keep the single shot and the same clock. |

`project.json` and `film.json` are compiled outputs. The native player needs no Blender process. The review page includes the inputs and mix. The camera download includes only applied keys.

## How it works

The stage solver projects planted feet, hands, props and background layers. The turn pass selects existing drawings. `addSet` attaches independent sets to a compiled SVG project. SVG-Agent stores 3D vertices once and samples the same lens per frame. A stepped `projectionFrame` track uses the motion clock for playback and seeks. The film camera stays at identity. The reviewer uses audio time to select the frame.

The terminal uses 161 surfaces and nine convex foreground masks. The player projects the corners, builds a convex hull in image space and uses that contour twice, for the clip path and the inked rim. Surfaces use SVG document units for line weight. Order visible faces clockwise in screen coordinates for culling. Keep the first three vertices non-collinear. An authored floor polygon supplies the desk shadow.

**Limits.** This is a foreground pass with explicit paint order. It supports the planned camera corridor. It does not resolve arbitrary mesh intersections or a character walking in front of the counter. Split concave objects into convex layers. Keep vertices in front of the near plane. The skyline, chair and cast remain drawings. New angles can require new views. Blender is an optional geometry check. Editing the exported Blender file does not update the SVG scene automatically.

## Check against Blender

Run the following with Blender on PATH. The script uses the courier's 960 × 540 design viewport. Blender frames 1–216 map to SVG frames 0–215. The exported file contains the set and keyed lens. SVG supplies final outlines, masks, actors and effects.

```sh
blender --background --factory-startup --disable-autoexec --python-exit-code 1 --python scripts/hybrid/terminal.py -- bay model
npm run film -- blender export model/terminal.blend model/points.json probes
npm run film -- hybrid check bay probes/cache.json
```

The M52 exporter reads back 48 corners of the gate, desk and worktop per frame. The check compares depth and projected coordinates with the native set. It rejects a difference over 0.01 design pixels or depth units. After the +14 camera edit, the old export fails at frame 112. Regenerate both the model and probes for revised geometry or camera keys.

## Verification

Run `npx vitest run test/hybrid.test.ts` and `npm run studio:e2e -- e2e/hybrid.spec.ts`. The browser test measures contacts in both directions, probes painted coverage, revises the camera offline, downloads the keys and restores the original mask. Compare the packaged film at frames 0, 48, 86, 122, 140, 155, 184 and 215 with PNG captures at the same 1920 × 1080 viewport and browser version. Compare lossless frames before video compression.
