# Ring Twice

A 22-second Poorly Supervised TV comedy. A hotel clerk wants to finish his nap. His guest wants service. The guest has a backup bell.

## Build from source

Use the SVG-Agent checkout with its Node dependencies, local Chromium, FFmpeg and the standard four drawing and film skills. The score builder uses Python 3, NumPy and SciPy. Use a fresh output directory for each run. Start in the repository root.

```sh
set -eu
export SVG_AGENT_DIR="$PWD"
F="$SVG_AGENT_DIR/skills/svg-agent-direct/scripts/film.sh"
OUT=$(mktemp -d)
cd examples/ring-twice
python3 score.py
node build.mjs "$OUT/films"
node verify.mjs "$OUT/films"
"$F" validate "$OUT/films/revised/film.json"
"$F" package "$OUT/films/revised/film.json" "$OUT/player"
"$F" render "$OUT/films/revised/film.json" "$OUT/movie" --fresh-svg --verify-all
```

The portable delivery contains both editable films and their standard artwork, motion and exposure sheets. Use the compiled film to keep the five cameras and sound. The shot builder alone produces the continuous stage. The source folder in the delivery can replace the example folder in these commands. No generator, tracing tool, paid voice provider or optional installed skill participates in the build. The Node loader in `scripts/image-rig/handoff.mjs` provides the same standard shot and Film compilers.

## Direction and timing

Frame numbers start at zero. All shots share one continuous 1920 × 1080 stage at 24 fps. The guest stays on screen right. The warm pendant and the moon stay on their own sides of the desk. The surf continues under each hard cut.

| Frames | Camera and beat | Continuity check |
|---|---|---|
| 0–102 | Wide, slow push. A tentacle interrupts the nap at 68. | Tip touches the brass button. The eyes open after the strike. |
| 103–166 | Bell insert. The guest accelerates. | Shorten lifts between hits. Keep the base planted. |
| 167–238 | Face close-up. Increasingly short blinks give way to a glare. | Ear flicks and flinches match the offscreen bell. |
| 239–355 | Medium. The clerk winds up, swats at 270 and goes back to sleep. | The far sleeve passes behind the coat. The desk hides the returning cuff. |
| 356–527 | Return to the wide shot. A second arm pushes in the giant bell. Strike at 465. | The cap leaves the skull, spins and lands in front of the forehead. Hold the forced grin. |

## Production record

One generated concept image established the raccoon, bellhop costume, brass service bell, coral tentacle, hotel and lighting. The image was a visual reference. No pixels, traced layers or generated inbetweens appear in the playable asset. The first timing pass used 15 rough poses across the five shots.

- `ink.mjs` supplies native vector primitives. `hotel.mjs` draws the room, key tags, desk and moving water. The seed fixes the placement of the highlights.
- `clerk.mjs` draws the eye apertures, changing pupils, fur, mouth shapes, uniform and paw. `props.mjs` draws the shell, separate plunger, two tentacles and articulated sleeve. The same bell geometry serves both sizes.
- `stage.mjs` owns the clock, exposure swaps and cameras. The arm uses a rear sleeve and a front paw. The first review showed the sleeve covering the lapel and the falling hat hiding behind the head. The second pass separated the sleeve and paw and changed the hat's paint order in flight. The shot also has a brief light pulse and camera kick on impact.
- `score.py` synthesizes the surf, snore, bell partials, impacts, sliding noise, whistle and plucked notes. Each sound is an editable Film cue. The piece uses no dialogue.
- The first cut has a red giant base and a strike at 461. The delivery uses teal and delays the final strike and its consequences by four frames. The ambient clock, earlier cuts, small bell and source sounds stay fixed. No new images were generated.
- A fresh viewer saw anonymous silent samples. The viewer understood the escalation and read the final expression as forced politeness. The sparse sample missed the flight of the small bell. A consecutive strip of frames 267–275 resolved the question.

## Workflow comparison

The first complete native build took about 10 minutes of wall time after the initial commit and concept setup. The final sound build followed about three minutes later. These estimates include blocking, set construction and checks. Rendering, packaging and later verification are separate. M104 measured isolated 36-frame actions with one author per cell. Its native meter and owl took 171 and 242 active seconds. The optional studies took 267 and 288 seconds. This 528-frame production has a different scope and does not measure a speedup.

The production used one concept call, one initial set of native drawings, one consolidated visual correction pass and one planned timing and paint revision. The optional M104 meter needed a corrected support assignment. Its owl needed tighter pupil masks and a native eyelid pass after binding. No tracing repairs were needed here. All moving parts needed drawing and direction.

Use generated art to explore the cast and environment. Draw faces, contact poses and moving props natively. Reuse the same approved stage for different camera crops. Reserve tracing for explicit conversions of supplied artwork. Keep the M101 station ident separate. No Spin Cycle production assets or settings are part of this short.

## Second take

The [image-guided study](guided/README.md) uses twelve pose references for the same edit. It records the arm defect found after the render checks.

## Articulated take

Use the [M106 instructions](../../docs/M106-ANATOMY.md) for the connected arm study and the per-frame SVG audit. Pass `anatomy` to the builder and verifier.
