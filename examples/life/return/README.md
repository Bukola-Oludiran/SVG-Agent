# The Return Trip

*A Song for Six · Chapter VII*

One silent performance runs from drawing 1 through drawing 240 at 30 fps. Ama returns the brass key to Oru. As the gate closes, Oru stops and turns. She offers her empty hand. This time she waits.

## Make one drawing

Run from the SVG Agent checkout with the project dependencies installed. Use Node 26, Python 3.12 and FFmpeg with libx264 for the film tools. Use a new output folder for each version.

```sh
node --import tsx cli.ts construct return river --frame 125 --width 3840 --out Stop
node --import tsx cli.ts construct return tower --frame 125 --width 3840 --out Reverse
node --import tsx cli.ts construct return close --frame 234 --out Last
node --import tsx cli.ts construct return tower --frame 36 --pass silhouette --out Sharing
node --import tsx cli.ts construct return river --frame 55 --carrier ama --delay 6 --out Second
node --import tsx cli.ts construct return tower --source Second/source.json --out SecondReverse
node --import tsx cli.ts construct return river --owners Second/owners.json --frame 117 --out NewRunner
```

`river` tracks both bodies. `tower` looks back across the stage and moves in for the fingers. `close` is a tighter framing on the river side. All use the detailed Life construction. The drawing modes are `color`, `flat`, `lines` and `silhouette`. The last three put the figures on plain paper. Use `--layers Rear,Front` with color for transparent actor plates.

Each folder contains an editable SVG, a PNG, a frame recipe, a take, two ownership keys and a physical report. The take stores the receiving actor and delay. The frame recipe adds the camera, drawing mode and selected levels. The owner keys can bind the same exchange to a body plan. The film ledger starts at 0. The Xsheet starts at 1. An owner record does not encode a finger release. Keep the take with it.

## Direct the action

| Drawing | Cue | Check |
| --- | --- | --- |
| 1 | Present the shaft | The left palm supports the key. The receiving glove is open. |
| 18 | Reach the bow | The incoming hand closes without carrying the load yet. |
| 29–40 | Share the weight | Six supports on the shaft and three on the bow share one rigid prop. |
| 40 | Transfer custody | The receiver has the full load. The outgoing fingers begin to open. |
| 52–63 | Release and withdraw | The palm leaves the shaft and the key moves into the run. Delay adds 0–6 frames. |
| 94–172 | Close the gate | The vanes and the solid opening use the same radius. A small central aperture remains. |
| 106, 121 | Plant two steps | The braking heel lands before the body settles. |
| 125–178 | Stop and turn | The front foot takes the weight. The free arm continues across the turn. |
| 192–215 | Offer the hand | Let the receiver open the free hand and wait. |
| 230–240 | Make contact | The fingertips meet on a shared plane. Ownership stays fixed. |

Use `score.mts` to set beat times and gestures. The exchange is a value of type `Exchange` from `src/construction/performance/actions.ts`. Use `owners` and `bind` to exchange custody with a body plan. Use `runner` after withdrawal to get a shared carrier for `travel/runner.ts`. Omit the older per-actor key switch when using a shared carrier. The two settings must agree if both are present.

Put new steps in `blocking.mts`. Use world marks for the toes and heels and a chest-relative offset for carrying. Give each actor their own hip height, swing, elbow pole, hand dimensions and costume. Do not scale the key to the hand. `meeting` in the story is a touch. The code in `performance/touch.ts` moves the other wrist to place the actual skin surfaces against each other. It gives neither hand a new load.

Set the lens after the pose. Both plates share a pivot on the key during the exchange and on the meeting area during the final touch. The heads and hidden edges are drawn again through the lens. The prop has one visible drawing. Its depth still occludes the other fingers. The near hand has a matching depth holdout at the end. The role of a level can change with depth. See the two cast columns in each OpenToonz project's `extras/Cast.csv`.

## Inspect the motion

```sh
F=examples/life/return
node --import tsx cli.ts construct return tower --frame 1 --through 240 --samples 2 --check --json
node --import tsx cli.ts construct return river --carrier ama --delay 6 --frame 39 --through 80 --samples 2 --check --json
node --import tsx "$F/proof.mts" audit oru 0 1 240 2 > run.jsonl
node --import tsx "$F/proof.mts" controls
node --import tsx "$F/proof.mts" retime ama
node --import tsx "$F/withdraw.mts" --all
```

The default retiming comparison moves the release by six drawings. Use `retime ama 3` to test three. The withdrawal test covers delays of 0 and 6 by default. Add `--all` for every integer delay on both actors.

The range includes both endpoints. Two subdivisions give 479 actual poses and 478 intervals. `proof.mts audit` prints each pose. `proof.mts guard` runs the independent arm sweeps. Review the returned `ok`, `faults`, `unchecked` and `unresolved` fields as applicable. The controls keep the shifted grip mark and Chapter V coat crossing out of the delivered movie.

Each pose checks hand, key, full head, dressed body, boot marks, partner, parapets and gate. Between poses the checks use straight vertex paths for named pairs. The moving arm tests use the torso panel inside the sewn armholes. A 32-point relaxed palm and a 96-point tensioned palm have a common subdivision that preserves both triangle surfaces. The intended meeting uses a shared separating plane. The loaded fingers have separate pressure, mark and crossing tests. The extra withdrawal check rebuilds the metal and outgoing hand at 32 samples per frame around release.

These are kinematic tests. Load share is an authored estimate. The checks do not prove clearance for arbitrary continuous paths or solve forces. They do not measure the emotional clarity of the scene.

## Keep the edit compact

For a new two-camera render, start with a take such as `{"carrier":"oru","delay":0}` in `Take.json`. Run the following command from the checkout.

```sh
node --import tsx cli.ts storage produce --scene return --take Take.json --out Compact
```

Open the movies in `Compact`. Use `Compact/Take.sqlite` for revisions. It keeps the construction, hashed layer records and renderer source. Use [compact takes](../../../docs/COMPACT-TAKES.md) to plan a restore or pull a few drawings. To edit in OpenToonz, restore the full take and run `xsheet.py` as described there. The next section covers a full materialized render and its older release tools.

## Produce the films

The commands below expect new folders. The render streams raw color to FFmpeg. Each group of 15 frames can resume from its checked movie, records and cels on the same version. Use a new folder after a change to the source. The folder names below are relative to the checkout.

```sh
F=examples/life/return
mkdir -p Production/Main Production/Swap Production/Release
printf '%s\n' '{"carrier":"oru","delay":0}' > Production/Main/Take.json
printf '%s\n' '{"carrier":"ama","delay":0}' > Production/Swap/Take.json
python3 "$F/movie.py" Production/Main --jobs 2
python3 "$F/movie.py" Production/Swap --width 1920 --cels 0 --jobs 2
python3 "$F/finish.py" main Production/Main Production/Release
python3 "$F/finish.py" alt Production/Swap Production/Release
```

The optional cut uses the ranges in `Edit.json`. Each close view must have the same pose record as the main film.

```sh
python3 "$F/movie.py" Production/Main --angles close --first 1 --last 22 --cels 0 --cache Production/Details
python3 "$F/movie.py" Production/Main --angles close --first 54 --last 80 --cels 0 --cache Production/Details
python3 "$F/movie.py" Production/Main --angles close --first 188 --last 240 --cels 0 --cache Production/Details
python3 "$F/finish.py" edit Production/Main Production/Release
node --expose-gc --import tsx "$F/stills.mts" Production/Release
node --import tsx "$F/chart.mts" --write Production/chart.json
node --import tsx "$F/build.mts" Production/Release all Production/chart.json
```

For the editable scenes, set `OT_AGENT` to the OpenToonz AI Studio `agent` directory that contains `acting.py`. Run `python3 "$F/xsheet.py" Production/Main "$OT_AGENT"`. The two projects use eight 1920 × 1080 straight-alpha PNG levels at 120 dpi. The 4K image comes from the original SVG. Copy the complete `river` and `tower` project folders under `Production/Release/OpenToonz` for the viewer links. The four studies in `Frames/index.html` use six original drawings. Select Compare to inspect the handoff in silhouette or the two release times for Ama’s take. The production notes and audit summary are separate review files. The source link expects `Studio/Source.zip`.

Type check the shot with `./node_modules/.bin/tsc -p examples/life/return`. Run the project test suite with `npm run typecheck` and `npm test -- --no-cache --minWorkers=1 --maxWorkers=1 test/construction-return.test.ts`.
