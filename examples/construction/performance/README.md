# Six drawing lessons

Use the same constructed volumes through gesture, camera, expression, design, composition and light. This directory contains the measured exercises. The artist's guide is in [six-lessons.md](../../../skills/svg-agent-draw/references/six-lessons.md).

## Try the drawing tools

Run these commands at the SVG Agent project root. Use a fresh output folder for each drawing.

```sh
./skills/svg-agent-draw/draw.sh construct learn "Pepper & Carrot line weights and shadows"
./skills/svg-agent-draw/draw.sh construct schema performance
./skills/svg-agent-draw/draw.sh construct draw sixth-bell --out out/bell
./skills/svg-agent-draw/draw.sh construct draw sena --perform '{"finish":{"mode":"both","touch":"light"}}' --out out/sena
```

Open `out.png` to inspect the drawing. Keep `out.svg` for the artwork and `plan.json` to change the construction. Check the selected view and warnings in `report.json`. The equivalent agent input is the `performance` JSON string in `drawing_method`.

The default finish uses the second pressure pass. Choose `touch` set to `off` to see the first pass with the same pen size. Use `light` for a manual reduction on fine seams. Use `handLines` set to `full` to see all the finger marks. The small-hand simplification and lighter touch are separate artist controls.

## What SkillOpt changed

A local adapter feeds measured observations to Microsoft's SkillOpt `ReflACTTrainer`. Each editable instruction has a small set of allowed values. The first task proposes one change at a time. The other tasks propose related changes together. The proposal code sees the training values. SkillOpt accepts or rejects an edit on a separate validation set, using a continuous score. The adapter uses no network service, language-model calls or neural weight updates. Backend names in the trainer configuration are required placeholders.

The trainer saves the selected text, the measurements, the inputs and their SHA-256 digests before the exercise opens its test split. The selected rules are explicit TypeScript constants in `src/construction/*-policy.ts`. A replay writes only to a new folder. It cannot install its candidate. For each exercise, the verifier compares the selected text, measured scores and engine rule.

The exercise order follows action, foreshortening, facial acting, character design, staging and final line work. The first five lessons use construction exercises informed by Stan Lee and John Buscema's *How to Draw Comics the Marvel Way*. The measurement targets and pass limits are our own. The characters, poses and props are original *A Song for Six* drawings.

The recorded selection tried 196 edits across 13 runs. SkillOpt accepted 28 edits. The table counts test cases that met each exercise's limits. The last column counts decreases in the continuous score. The same pose can appear in more than one exercise, so do not add the rows into one success rate.

| Exercise | Check | Before | Selected | Score fell |
| --- | --- | ---: | ---: | ---: |
| 01-motion | Action landmarks | 12/48 | 36/48 | 0 |
| 01-recoil | Recoil and clear limbs | 0/20 | 16/20 | 1 |
| 02-depth | Leading form and depth | 4/20 | 20/20 | 0 |
| 02-separation | Space around limbs | 11/20 | 18/20 | 7 |
| 03-acting | Brow, lid and mouth landmarks | 10/96 | 96/96 | 0 |
| 04-design | Head and body proportions | 0/24 | 24/24 | 0 |
| 04-silhouette | Body mass and support | 0/18 | 17/18 | 0 |
| 04-variation | Changes to an existing design | 0/12 | 12/12 | 0 |
| 05-composition | Two readable subjects | 11/20 | 19/20 | 0 |
| 05-spacing | Gap before contact | 12/20 | 17/20 | 3 |
| 06-pressure | Three groups of lines | 0/10 | 9/10 | 0 |
| 06-shadow | Form and cast contrast | 0/10 | 10/10 | 0 |
| 06-turn | First vs second pressure pass | 12/12 | 12/12 | 1 |

Read `results.json` in each run for the actual metric, thresholds, failures and individual cases. These tests cannot judge appeal, originality or the meaning of an expression. A stronger pass count can still hide losses. Compare the two cameras at thumbnail size and inspect the negative space around the arms.

## Pepper & Carrot

The source artwork is by David Revoy, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). These exercises derive statistics from the ink and paint in his layered Krita files. Only numeric measurements and source metadata are included.

- [Episode 6, The Potion Contest](https://www.peppercarrot.com/en/webcomic/ep06_The-Potion-Contest.html) supplied pages 1–5 for training, 6–7 for validation and 8–9 for the reference test. We used 8, 7 and 10 constructed views respectively. The first pressure and shadow tests use the same ten views. These page numbers refer to the art pack. The separation applies to measurement and selection. The source art was already familiar.
- [Episode 5, Special Holiday Episode](https://www.peppercarrot.com/en/webcomic/ep05_Special-holiday-episode.html) supplied pages 1–3 for the separate pressure check, after selection. The 12 drawings use new views of familiar characters. Page 2 supplies a flat colour selection. Use it only to help classify edges. The independent shadow check uses paint on pages 1 and 3.

For each reference page, measure ink across the local normal and integrate alpha. Use the underlying character paint to separate outside edges from interior lines. A large colour change is a proxy for an overlap. On the drawing, measure the distance between the two rails of each variable-width path, weighted by visible length. Compare the 10th, 25th, 50th, 75th and 90th percentiles for each of three groups. Normalize to the median outside edge before averaging pages. The first pass cut mean relative width error from 0.28308 to 0.12090. Fine marks on a turned view of Sena missed the limit. On episode 5, the original, first and second passes scored 0.29413, 0.10338 and 0.08610. One wry view of Sena lost ground from pass 1 to pass 2.

For shadows, measure the local brightness drop across an edge in similarly coloured paint, away from ink. Assign a lower contrast to the form as it turns and a higher contrast to a blocked surface. This assignment is a drawing convention. The artist's layers do not label the two phenomena separately. The engine projects actual occluders onto receivers from a second camera along the light. It keeps a single colour where the core and cast shapes meet. Mean error fell from 0.09346 to 0.03574 relative to one tone with no cast shadow. The score combines area-weighted form error (50%), cast error (23%) and the difference between contrast percentiles (27%). Bright highlights, eye whites and teeth stay clear. The engine keeps the old spot controls for existing drawings.

## Verify the results

For a workbook alone, change into the extracted `Evidence` folder. This command uses only the Python standard library.

```sh
python3 verify.py . --metrics-only --all
```

For the full check, run the next command from the matching SVG Agent checkout. Replace the path with your extracted folder. This also compares the recorded code digests and each installed policy.

```sh
D=examples/construction/performance
python3 "$D/verify.py" "/path/to/Six Drawing Lessons/Evidence" --all
```

A successful check ends with `Verified 13 runs and 196 proposals.` The checker reads saved observations. To regenerate them, run the course.

## Replay the course

Use the project dependencies from `npm ci`. The reference environment used Node 26.3.0, Python 3.12.4 and the local Microsoft SkillOpt checkout 0.2.0 at commit `61735e3922efc2b90c6d6cab561e62e98452ca90`. Use a Python environment that can import that checkout's `skillopt.engine.trainer`. Selection is local. The reference measurements needed for a replay are in `reference/`.

```sh
export SKILLOPT_DIR=/path/to/SkillOpt
export PYTHONDONTWRITEBYTECODE=1
D=examples/construction/performance
python3 "$D/course.py" out/six-lessons
python3 "$D/verify.py" out/six-lessons --all
```

To run just the pen and shadow work, use a separate directory.

```sh
python3 "$D/course.py" out/pen-and-light --only 06-pressure 06-shadow 06-turn
python3 "$D/verify.py" out/pen-and-light
```

For a single exercise, use `--only 03-acting` or another identifier in the table. Each run has `train.json`, `validation.json`, `rules.json`, `run/best_skill.md`, `freeze.json`, `test.json` and `results.json`. The trainer writes proposals in `run/`. The packaged workbook also keeps the detailed trainer logs in `process.zip`. A replay can have different timestamps and paths.

## Check the reference measurements

This optional audit needs NumPy and OpenCV. The original run used NumPy 1.26.4 and OpenCV 4.10.0. Supply the original [episode 6 art pack](https://www.peppercarrot.com/0_sources/ep06_The-Potion-Contest/zip/ep06_The-Potion-Contest_art-pack.zip) and [episode 5 art pack](https://www.peppercarrot.com/0_sources/ep05_Special-holiday-episode/zip/ep05_Special-holiday-episode_art-pack.zip). The readers check each archive digest before reading its named layers. Do not use Python's optimization flag.

```sh
D=examples/construction/performance
python3 "$D/pepper.py" /path/to/ep06.zip out/measurements train
python3 "$D/pepper.py" /path/to/ep06.zip out/measurements validation
python3 "$D/pepper.py" /path/to/ep06.zip out/measurements test
python3 "$D/holiday.py" /path/to/ep05.zip out/measurements
diff -rq out/measurements "$D/reference"
```

The diff should print nothing. A separate post-selection study compares contrast at two print sizes. It uses the same local contrast sampler on the original paint and the rendered SVG paths. It excludes ink with a separate line mask and excludes the page with a silhouette mask. The three alternatives keep identical line paths. `deep` is an optional manual change to the strength of the cast shadow. Use `finishDrawing(plan,{recipe:strongCast})` or set `recipe` to `{"turn":"round","plane":"deep","cast":"dark"}` in the finish request.

The three-way comparison required 12 usable paint samples in each view and setting. Only one view at 1,240 px and none at 2,200 px met this condition, because the single-tone version produced too few qualifying edges. The subsequent two-way comparison is exploratory. For the trained and darker versions, 11 of 12 small views met the same sample requirement. Mean absolute error fell from 0.1172 to 0.0556. For the 12 larger views, it fell from 0.1189 to 0.0523. These are the same drawings at two scales. Those numbers measure local differences on the rendered page. Keep them separate from the area-based score used during training.

```sh
node --import tsx "$D/paper-test.mts" out/printed
python3 "$D/paper_test.py" /path/to/ep05.zip out/printed out/contrast.json
```

## Rebuild the offline notebook

Use the extracted workbook as input. The source folder must already have `Drawings`, `Studies` and `Evidence`. Build into a working copy because this step replaces `Start Here.html` there. The final command needs Playwright with Chromium.

```sh
D=examples/construction/performance
W="/path/to/Six Drawing Lessons"
node --import tsx "$D/workbook/reopen.mts" "$W" out/reopened
node --import tsx "$D/workbook/build.mts" "$W"
node --import tsx "$D/workbook/check.mts" "$W/Start Here.html" out/notebook-check --all --standalone
```

The first command regenerates each SVG from its matching plan. Look at `reopened.json` for exact matches and any thumbnail differences. The close views in the camera lesson deliberately frame part of the body. The notebook bundles the drawing code, plans and compressed examples. Use a current browser with Web Workers and `DecompressionStream`. Imported fonts, external scripts and a local web server are unnecessary.
