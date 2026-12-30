# Home from A Song for Six

Oru offers a hand. Pip lands, calls twice and leans forward. She stops short. He finishes the approach. Keep the change from worry to relief readable with the sound off.

This example uses SVG Agent’s projected drawing system, motion tracks and exposure layers. The eight-level OpenToonz scene carries the final camera composite, town blur and sound. The supplied film cut provided the timing and audio. All drawing sources here use geometry, paths, fills and projected landmarks.

## Run a take

Use the SVG Agent checkout with its normal Node dependencies. Each destination is new. A pass number of 0 uses the redrawn control. A number from 1 to 12 applies the selected rules in order. The full shot defaults to 12. Omit the WAV argument for silent output.

```sh
node --import tsx scripts/twelve.mts guide 11
node --import tsx examples/home/direct.mts 0 Control --source
node --import tsx examples/home/direct.mts 12 Performance --source
node --import tsx examples/home/home.mts HomeTake /path/to/Home.wav
node --import tsx examples/home/check.mts 12 Proofs flat line silhouette
node --import tsx examples/home/audit.mts all
bash skills/svg-agent-direct/scripts/film.sh validate HomeTake/film.json
bash skills/svg-agent-direct/scripts/film.sh package HomeTake/film.json Player
```

Open `Player/film.html`. The player loads from the same folder. A browser may require a play gesture to start the sound. Import `film.json` into the film editor. The plain SVG in `source/art.svg` shows only its initial exposure in a general SVG viewer. The film carries drawing changes, tracks and sound.

## Edit the movement

- `keys.mts` sets the principal drawings and charts. `block.mts` measures head and prop landmarks, solves the two rigid leg segments and pins both contacts.
- `passes/01.mts` through `passes/12.mts` stage the action. `direct.mts` reads the selected rules from `src/motion/acting/lessons.json`. `policy.json` preserves the study selection for comparison.
- `cast.mts`, `eyes.mts`, `mouth.mts` and `portrait.mts` construct each changed expression. Keep the full nasal volume. Stop only the visible line at the highest projected point of the far upper eyelid. Check the effect of tilt and blink in `audit.mts`.
- `kingfisher.mts`, `wing.mts` and `escapement.mts` form Pip. `tailor.mts` draws the coat, glove and individual digits. The plates and atmosphere use the same camera.
- `film.mts` writes SVG exposure changes and motion tracks. `home.mts` adds the dawn setting and the optional score. `export.py` records the rendered levels for this shot.

The cut is 105 frames at 24 fps. The two calls are at frames 38 and 46. Hold the hesitation from frame 59 through 62. Keep bill and nose together from 74 through 82. Frame 0 is Xsheet row 1. The audio source for this shot is 210,000 stereo sample frames at 48 kHz.

## Export a new OpenToonz project

Use Python 3.10 or later with Pillow, Playwright and its Chromium browser. Run the exporter from the SVG Agent checkout. Set `OPENTOONZ_AGENT_DIR` to the root of the OpenToonz AI checkout. That folder contains `agent/acting.py`.

```sh
python3 examples/home/export.py HomeTake Take
python3 "$OPENTOONZ_AGENT_DIR/agent/acting.py" build Take/sheet.json Take/scenes/Home.tnz
python3 "$OPENTOONZ_AGENT_DIR/agent/acting.py" audit Take/sheet.json Take/scenes/Home.tnz
```

For a performance test use `python3 examples/home/export.py Performance Study --review --sound /path/to/Home.wav`. A full take has eight layers. A review has Oru, the glove and Pip. Render the saved scene with `agent/ot.py`. Check the plate and each contact at delivery size. Keep the project tree together when moving it. Its level references are relative.

## Replay the study

The trainer needs the exact supplied transcript and Microsoft SkillOpt 0.2.0 at revision `61735e3922efc2b90c6d6cab561e62e98452ca90`. Set `SKILLOPT_DIR` to its checkout. The `learn` folder contains the local adapter, the exercise generators and one module per lesson. The adapter tests editable text clauses with a deterministic environment. It makes no remote model calls. This process leaves model weights unchanged.

The first lesson can run in a new directory. Set `TRANSCRIPT` to the path of the original transcript file.

```sh
node --import tsx examples/home/learn/bench.mts StudyRun 1 practice "$TRANSCRIPT"
python3 examples/home/learn/fit.py StudyRun/01/study
node --import tsx examples/home/learn/bench.mts StudyRun 1 test "$TRANSCRIPT"
python3 examples/home/learn/fit.py StudyRun/01/study --report
node --import tsx examples/home/direct.mts 1 StudyRun/01 --records StudyRun --recorded
```

The learning run used 14 practice cases and 7 validation cases per lesson. Freeze the skill before generating the 10 test cases. Each later lesson verifies the previous freeze, results, film and OpenToonz render report at `StudyRun/NN/render-normal-PNN/native.json`. The delivery’s `SkillOpt/Replay.md` explains the full sequence and how to replay it with the saved project data.

Use `--recorded` only to reproduce the exact historical film bytes. Those passes used the local lid height before the final correction for head roll. The normal commands apply the final drawing correction to every take. Rehearse a new shot with fresh cases and check it visually at normal speed.
