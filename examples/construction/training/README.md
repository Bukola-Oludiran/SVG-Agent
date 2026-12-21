# SkillOpt experiments for SVG Agent

This directory contains local rule training and the checks used to decide which procedures to retain. The 11 new comparisons cover drawing actions, ink, head construction, a shoulder curve and lesson search. The two earlier experiments are documented below. See [drawing sources](Sources.md) and [the method index](../../../docs/DRAWING-METHODS.md).

## How the training works

[Microsoft SkillOpt at 61735e3](https://github.com/microsoft/SkillOpt/tree/61735e3922efc2b90c6d6cab561e62e98452ca90) runs the ReflACT trainer. Local adapters propose one edit at a time from a finite vocabulary, measure each candidate and use validation to select a rule. The 11 runs record 142 proposed edits. The adapters use local functions for both proposal and evaluation. They make no model or network calls. Model weights stay fixed.

Each run saves its chosen rule, hashes and edit history in `freeze.json` before evaluating the reserved examples. The task checks then compare the rule to the current implementation or recompute the score. A selected candidate can lose on new examples. Keep the failed proposals for comparison. Some pages appear in earlier work or in other experiments. Treat these as small, reserved sets within each task. Use new material for future estimates.

## Arm and torso

The neck-to-shoulder task fits a two-control-point curve. It compares normalized distance from the neck at seven heights in a drawing, then averages the errors. A 252-member rule space yields the frozen controls in `shoulder-performance.ts`. The mean error rises on the training sample from 7.26% to 8.63% of the horizontal run. It falls on validation from 10.15% to 7.99% and on the 12 further drawings from 9.60% to 8.10%. The 3 misses are the two H107 rough contours and H113. This is a check of the neck slope.

The raised-arm solver is a separate construction exercise. The collarbone turns about the sternum. The upper arm has a shoulder cap. The armpit has two folds with a hollow between them. A rigid blade follows the back. The mesh test casts rays inside the compiled surfaces. The section test intersects a transverse plane with the ribs and skin through the lower tip. See `figure/verify-motion.mts` one directory up.

| Check | Cases | Result on the included constructions |
| --- | ---: | --- |
| Raise either arm through 0–180° in six directions | 2,184 | Collarbone length held. The arm frame remained continuous. |
| Solve again by matching the wrist | 456 | Maximum residual below 0.00001 world units |
| Check both ends of the connecting surface | 176 shoulders | 352 of 352 ends inside the correct solid |
| Test three blade landmarks in each trunk mesh | 528 points | Free triangle 193 inside, fitted triangle 528 inside |
| Compare the lower tip to the transverse section | 1,425 | Positive clearance on both sides |
| Sweep three templates, four shrug levels and seven directions | 7,644 | Three landmarks within the continuous back estimate and positive hollow depth at or above 90° |

These samples include both sides, two-arm raises and twisted postures. The tests cover selected ranges, templates and sample points. They do not reproduce a clinical motion study or establish lifelike anatomy. Inspect ink with the guides hidden. The first comparison row comes from saved SVG Agent drawings. The second uses the same input plans and regenerates all geometry. The joint solve can change the wrist position. A fixed end target requires `reach`.

## Results on reserved examples

The first three counts are training, validation and test examples. Errors are lower when a placement is closer to its reference. The action and ink scores are local weighted measures out of 100. Their values are meaningful within a row. Drawings of Oru test the tools. None of them define the reference for the learned proportions.

| Run | Counts | Measurement | Starting value | Selected value | Decision |
| --- | ---: | --- | ---: | ---: | --- |
| shoulder | 7 / 4 / 12 | Horizontal error, % of shoulder run | 9.60 | 8.10 | Use, 9 wins |
| jaw | 5 / 2 / 6 | Corner error, % of ear-to-chin distance | 15.25 | 8.85 | Use, 5 wins |
| sweep | 9 / 4 / 8 | Lower outline error, % of ear-to-chin distance | 2.62 | 3.48 | Retain previous curve |
| heads | 13 / 12 / 15 | First mouth mark error, % of outer eye span | 8.06 | 10.46 | Retain simple thirds. Equilateral guide scored 18.22. |
| profiles | 4 / 3 / 3 | Side profile station error, % of head height | 6.81 | 6.35 nominal | Joined forms scored 7.89. See below. |
| turns | 26 / 8 / 17 | Mouth center, span and opening error, % of eye separation | 13.70 | 11.32 | Use, 11 wins |
| ears | 4 / 2 / 8 | Six landmark errors, % of ear height | 4.39 | 4.01 | Optional, 5 wins |
| action | 48 / 24 / 54 | Action pilot | 84.66 | 84.10 | Keep for comparison |
| depth | 144 / 72 / 144 | Action, shape and visibility | 82.14 | 83.28 | Use, 43 wins, 90 ties and 11 losses |
| ink | 24 / 12 / 20 | Legibility at two sizes | 70.29 | 84.01 | Use for the selected finish, 18 wins |
| cues | 152 / 60 / 84 | Requests matched in the first three | 57 | 62 | First place rose from 44 to 47 |

The side profile fit predicts 12 independent stations. The joined head uses a rounded rear skull, separate jaw, eye globe and attached ear. These constraints move some stations. `profiles/assembled.json` measures the joined version directly. Retain the requested landmarks. Do not claim an improvement in the whole side profile on this check.

For the mouth, [David Revoy’s Pepper & Carrot measurements](heads/turns/CREDITS.md) provide the targets. The nine extra examples from episode 13 changed from 17.28% to 14.08%. The lower jaw sweep includes examples from this artwork as well. The ear fit missed three examples on H73. In search, first-place matches on the two earlier books alone fell from 33 to 32. Use an exact ID for an exact reference.

The ink run compares 108 recipes per pose and uses an outline plus the first ink recipe as reference points. The test outline scored 49.39. The scoring procedure in `direction/proof.py` measures both ink structure and stability after reduction. The action measurements use projected separation and independent masks. The evaluation does not grade taste, character identity or story.

## Reproduce the current runs

Start in SVG Agent with project dependencies installed. The recorded environment used Node 26.3, Python 3.12.4, NumPy 1.26.4, SciPy 1.14.0, Pillow 10.4.0 and SkillOpt core dependencies. Set `SKILLOPT_DIR` to the checkout containing the `skillopt` Python package. The checked-in coordinates and tasks suffice. The optional `direction/reference.py` reads a local copy of the supplied edition when remeasuring page statistics.

```bash
export SKILLOPT_DIR=/path/to/SkillOpt
C=examples/construction
WORK=$(mktemp -d)
bash "$C/training/direction/replay.sh" "$WORK/runs"
bash "$C/build-book.sh" "$WORK/book" "$WORK/runs"
BOOK="$WORK/book/Action and Ink"
node --import tsx "$C/figure/check-book.mts" "$BOOK/Start Here.html" "$WORK/check-index"
node --import tsx "$C/figure/verify.mts" "$BOOK/Figure Studio.html" "$WORK/check-figure"
node --import tsx "$C/direction/verify.mts" "$BOOK/Oru.html" "$WORK/check-head"
node --import tsx "$C/lab/verify.mts" "$BOOK/Drawing Lab.html" "$WORK/check-lab"
```

The browser checks require Playwright with Chromium. The book builder creates 18 pairs of study sheets, 23 editable projects, five passes of The Clock Key and the offline viewers. The index includes 12 comparisons from matching plans. In **Forms**, inspect both muscle folds and the bones at the same view. The exported SVGs retain their full plan frame.

For a shorter test, run a single comparison or just the geometry. Choose a new folder for each training run. Use the full run for a book with evidence from all 11 studies.

```bash
bash "$C/training/direction/replay.sh" "$WORK/single" shoulder
node --import tsx "$C/figure/verify-motion.mts" "$WORK/motion.json"
node --import tsx cli.ts construct draw raised-arm --step shoulder-map --out "$WORK/arm"
```

## Earlier experiments

These two experiments change drawing procedures. Each uses the ReflACT trainer from [Microsoft SkillOpt at 61735e3](https://github.com/microsoft/SkillOpt/tree/61735e3922efc2b90c6d6cab561e62e98452ca90). A local adapter proposes edits to one rule at a time. SkillOpt applies each edit and evaluates it on a separate validation set. The winning text and the engine rule are checked separately.

No model inference, weight updates or network service take part in either run. The provider labels in the adapter configure SkillOpt’s interface. The local adapter implements the rollouts and proposed edits. The training input consists of original simulated poses and labeled requests. The PDF pages stay outside these datasets.

### Choose an oblique view

Use `construct draw reach --stage --out out/reach`. The ranker compares separation, limb shortening, joint crowding and the direction of the face. Its measurements use named joints. The reference measurement uses independently rasterized depth. The engine keeps the final art in vector form.

| Split | Poses | Fixed | Selected | Improved | Same | Worse |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Training | 48 | 87.40% | 91.58% | 35 | 1 | 12 |
| Validation | 24 | 88.59% | 90.67% | 14 | 1 | 9 |
| Held out | 40 | 87.66% | 90.76% | 30 | 2 | 8 |
| Two unseen actions within held out | 8 | 81.66% | 87.00% | 5 | 0 | 3 |

- Each of 112 poses has 24 candidates. The fixed camera uses +30° azimuth relative to the figure and +6° elevation. The selected rule considers elevations of +6° and −12°.
- The teacher uses a 336 by 336 depth buffer. For each body region, divide visible pixels by the projected footprint. Weights are 36% for hands and feet, 20% for limbs, 14% for the head, 16% for the least visible extremity and 14% for eyes.
- The held-out mean increased by 3.10 percentage points. A paired bootstrap over the 40 synthetic poses gave a 95% interval of 1.63 to 4.84 points. Related poses share action templates. The interval only describes this dataset.
- The count with each extremity at least 75% visible rose from 32 to 35. On the two unseen actions that count fell from 5 to 4. Mean head visibility on the full held-out set also fell slightly. Inspect the intended focal point every time.
- Ten proposals produced three accepted changes. The engine uses `trainedView` in `src/construction/staging.ts`. The policy rates a single figure. It has no measure of prop importance, acting, silhouette appeal or composition quality.

### Find a useful drawing method

Use `construct learn "How can I show the underside of a shoe?"`. The scores below cover the frozen `searchLessons` function. The CLI, drawing agent and lab now use `findDrawingMethods` to handle possessives and prioritize five types of measurement questions. These later changes have separate regression checks. The figures below exclude them. The original ranking indexes lesson names, tags, examples and text. The selected rule gives everyday problem descriptions extra weight. The vocabulary, candidate rules, labels and reserved prompts were fixed before evaluation. The four added workshop studies stay outside that ranking corpus.

| Requests | Count | Original first | Selected first | Original top three | Selected top three |
| --- | ---: | ---: | ---: | ---: | ---: |
| Training | 100 | 57 | 92 | 73 | 98 |
| Validation | 40 | 29 | 40 | 35 | 40 |
| Reserved | 52 | 23 | 33 | 35 | 40 |

Each row accepts one or more lesson IDs. A match in the first three earns 0.8 plus 0.2 divided by the first accepted rank. A match at rank four or five earns only the reciprocal term. All other ranks score zero. The adapter tries single-rule neighbors against training scores. It keeps a final rule only if validation improves with at least as many top-three hits.

Nine proposals produced one accepted change. The engine uses `trainedSearch` in `src/construction/search-policy.ts`. On the reserved set seven requests gained a top-three hit and two lost one. Twelve still missed. The labels reflect one author’s choices, and a useful related lesson can fall outside a label. Query by lesson ID or book page for an exact lookup.

### Reproduce the earlier runs

The original run used Node 26.3, Python 3.12.4, the project dependencies and the SkillOpt checkout above. Use a local Python environment with the SkillOpt core requirements. Start at the SVG Agent project root. Replace the path to the SkillOpt checkout below. Keep the output directories new so a frozen result cannot mix with a later run.

```bash
export SKILLOPT_DIR=/path/to/SkillOpt
TRAIN=examples/construction/training
WORK=$(mktemp -d)

node --import tsx "$TRAIN/methods/measure.mts" train "$WORK/retrieval"
python3 "$TRAIN/methods/optimize.py" "$WORK/retrieval"
node --import tsx "$TRAIN/methods/measure.mts" test "$WORK/retrieval"

node --import tsx "$TRAIN/measure.mts" train "$WORK/views"
node --import tsx "$TRAIN/measure.mts" validation "$WORK/views"
python3 "$TRAIN/optimize.py" "$WORK/views"
node --import tsx "$TRAIN/measure.mts" test "$WORK/views"
python3 "$TRAIN/evaluate.py" "$WORK/views"
```

Inspect `freeze.json`, `run/best_skill.md`, `run/history.json` and `results.json` in each folder. The test commands check the selected policy against the installed one. The view evaluation also checks the baseline and selected angles from the engine. Keep the original test sets reserved for reproduction. Use new requests and poses for future estimates after changing the rules.
