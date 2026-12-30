# The Last Passenger

*A Song for Six*, chapter VIII. The film starts on the last close view of *The Return Trip*. Oru and Ama have the key. Two of the three signals light. Sena, the station captain, hears something through the wind.

## Watch for the acting

The first frame uses the closing drawing of chapter VII. The camera cuts to the train at frame 61. Sena checks the gate before she turns to Oru. At 244 they share the weight of the clock key. At 621 Pip lands on the free glove. The carriage interior starts at 781. The train clears the platform at 844.

Use [the station study](../../../skills/svg-agent-draw/references/station.md) for the construction checks. The earlier head study is in `examples/construction/workshop/sena.json`. The moving character file is `src/construction/life/sena.json`. The four pose builds stay independent of character identity.

## Draw a frame

Run from the SVG Agent checkout with its locked dependencies. Use a new output directory for each command. The picture, layers, camera and contacts use the same one-based frame number at 30 fps.

```sh
node --import tsx cli.ts construct station film --frame 669 --width 3840 --out Captain
node --import tsx cli.ts construct station turn --pass color --frame 42 --out Turn
node --import tsx cli.ts construct station exchange --pass lines --frame 244 --out Transfer
node --import tsx cli.ts construct station film --frame 621 --check --json
```

A drawing contains `frame.svg`, `frame.png`, `Take.json`, `source.json` and `contacts.json`. Reuse a saved view with `construct station --source Captain/source.json --out Repeat`. Use `--layers Front,Pip` to isolate a subject. Inspect the level order on the requested frame. It changes with depth and ownership.

| Setting | Values |
| --- | --- |
| `performance` | `film` for 1–1110, `turn` for 1–180, `exchange` for 1–306 |
| `pass` | `color` for the film. The studies also accept `lines`, `flat` and `silhouette`. |
| `releaseDelay` | 0–6 extra frames between the full transfer and the end of Oru's release |
| `arrivalDelay` | 0–4 extra frames before Pip touches down |

## Produce a film

Use `Captain/Take.json` from the first command, or save the following as a new take.

```json
{"releaseDelay":0,"arrivalDelay":0,"performance":"film","pass":"color"}
```

Use Python 3, FFmpeg, ffprobe and Node with `node:sqlite`. The sound effects also need NumPy and SciPy. `--agent` takes the directory that contains the trusted local `acting.py` from the OpenToonz agent. Omit `--agent` to render without the full Xsheet. A shorter range uses `storage shot` for native assembly.

```sh
node --import tsx cli.ts storage produce --scene station --take Captain/Take.json \
  --out Film --width 3840 --cels 1920 --jobs 1 --batch 6 --crf 14 --effects \
  --agent "$OT_AGENT" --verify-all
node --import tsx cli.ts storage shot Film/Take.sqlite --name main \
  --frames 239-249 --agent "$OT_AGENT" --jobs 1 --out Grip
```

The first command streams 1,110 drawings to the movie encoder. It measures each of the twelve HD layers in memory. `Film/main.mp4` has a 4K picture and stereo effects. `Film/Take.sqlite` stores the construction source, camera records, scene data and exact lengths and hashes of the editable levels. The separate movie can play without the renderer. The second command builds an 11-frame native project from the catalog. See [compact takes](../../../docs/COMPACT-TAKES.md) for timing changes, smaller tests and recovery.

## Check the performance

```sh
node --expose-gc --import tsx examples/life/station/audit.mts Captain/Take.json
python3 -B examples/life/station/study.py Sena.mp4 --take Captain/Take.json --batch 6
```

The audit covers the 843 frames with character staging, all 180 turn frames and the two contact intervals. It checks shoes, shoulders, arms, glove and key contacts, the two bird feet and the stage geometry. The exterior train shots have their own drawing checks. Passing this audit does not rule out every possible collision between samples. Review the rendered action.

The silent 12-second study shows the full turn in lines and color with a separate head view. The next four seconds use the film poses at frames 187–306. The final two seconds show frames 221–280 in close-up. The marker measures load transfer from Oru to Sena. The study uses Inter Bold from the checkout for its labels. The film uses no system fonts.

## Change the action

- Use `score.mts` to change the eyes, faces and performance. Use `blocking.mts` for marks and footsteps. Place the characters on the observation deck in `carriage.mts`.
- Use `exchange.mts` for the grips and `pip.mts` for the flight and landing. Keep the key at one scale. The glove surface moves under both feet.
- Set cuts and lenses in `camera.mts`. Use `scene.mts` for depth, occlusion and level order. `drawing.mts` is the common entry point for production and restoration.
- `foley.py` creates original stereo effects. `finish.py` joins a silent movie to that track. Add `--hd` to make an HD copy of the silent 4K render with sound. The partial-range arguments use inclusive film frames. `xsheet.py` preserves the corresponding sample range in a native shot.
