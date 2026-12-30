# Drawing natural poses

Use [Gesture and support](../../skills/svg-agent-draw/references/force.md) to develop the pose. The six chapters in Michael D. Mattesi's *Force: Dynamic Life Drawing for Animators* (2006) inform 39 original exercises. Each exercise has a source range, an action, a check and a correction. The exercises use editable SVG Agent studies. The examples and scripts here need no book scans.

## Start with an action

Run these commands from the SVG Agent checkout with its Node dependencies installed. Give each export a new directory. `F42` uses the PDF page. `Force p25` uses the printed page. Both lead to the four paths across the torso.

~~~sh
./skills/svg-agent-draw/draw.sh systems --check
./skills/svg-agent-draw/draw.sh construct learn F42
./skills/svg-agent-draw/draw.sh construct learn "Force p25"
./skills/svg-agent-draw/draw.sh construct exercise force-rhythm
./skills/svg-agent-draw/draw.sh construct draw sprint --step rhythm --out RHYTHM
./skills/svg-agent-draw/draw.sh construct force oru-ready --beat touch --pip --out TOUCH
./skills/svg-agent-draw/draw.sh construct force oru-ready --beat lean --pip --out LEAN
./skills/svg-agent-draw/draw.sh construct force ama --sequence listen --frame 39 --out HEAR
./skills/svg-agent-draw/draw.sh construct force replay --source HEAR/source.json --out STUDY
~~~

1. Read the silhouette. Locate the weight before you look at the face.
2. Follow the turn of the ribs through the supporting hip in `flow.svg`.
3. Check the overlap of the large forms in `volume.svg`.
4. Compare the support area in `support.svg` with the actual contacts. Remove the bench in your mind. Look for a change in the margin in `report.json`.
5. Compare `ink.svg` and `color.svg`. Keep a turn only if it helps the action or the form.

`source.json` reproduces all six illustrated passes. It stores the actor, the request and the view, including the position of Pip when present. `plan.json` contains the editable native construction. It retains the original costume. To run the action in a native drawing, use `node --import tsx cli.ts construct draw ama --perform '{"force":{"beat":"sit"},"finish":{"mode":"line"}}' --out SEAT`.

For a new action use an unmounted actor with free limbs and an upright starting pose. Use `--actor ID` to select a figure in a plan. Inspect a fixed pose with `--step rhythm` to leave its contacts intact. The four choices in `--path` direct the gesture overlay. Use the pose controls to change the body itself.

The support estimate assumes vertical reactions at rest. It uses the body alone and omits grip, torque, acceleration and object mass. A point at a target does not guarantee a convincing surface contact. Check the fingers, cuff, boot, seat and silhouette in the rendered view.

## Rebuild the studio, films and scenes

The first two commands produce a single offline HTML file. `frames.mts` exports both shots as transparent camera SVGs with a JSON replay source per actor. `reel.mts` needs FFmpeg with H.264 support. Titles use Georgia, Arial and Courier New when available. The scripts use the checkout's TypeScript loader. The OpenToonz exporter needs a Node version with `node:zlib.crc32` and the OpenToonz AI checkout with `agent/acting.py`. Set `OPENTOONZ_AGENT_DIR` to that checkout. Use the same project folder names to preserve relative links.

~~~sh
node --import tsx examples/force/plates.mts NEW_STUDIES
node --import tsx examples/force/studio.mts NEW_STUDIES Studio.html
node --import tsx examples/force/frames.mts NEW_FRAMES
node --import tsx examples/force/reel.mts NEW_FILMS
node --import tsx examples/force/toonz.mts NEW_PROJECTS/Transfer "$OPENTOONZ_AGENT_DIR"
node --import tsx examples/force/toonz.mts NEW_PROJECTS/Workshop "$OPENTOONZ_AGENT_DIR" --listen
~~~

The two scenes use 108 exposures at 24 fps. Add one to an SVG frame number for its OpenToonz row. The exporter groups layer paths, collapses identical holds, supplies 120 dpi PNG metadata and runs the scene audit. The OpenToonz levels are rasters. To edit curves, open a camera SVG or regenerate that actor from the corresponding source. For example, use `construct force replay --source NEW_FRAMES/Workshop/Ama/039.json --out ARM`.

- In *The Weight of a Hand*, compare frames 0 and 44. Look for a change in the center with the feet and one palm fixed. Follow the bird from frame 63 to 64. The first free flight position should separate from the moving hand.
- In *A Sound in the Workshop*, stop on 15, 39, 61 and 99. Follow the gaze, elbow and hand near the ear. Compare Oru and Ama at the same angle. Check each wrist against its own shoulder, head and cuff.

## Reproduce the SkillOpt result

This is a small test of a drawing rule. It measures both edges of a forearm or calf after the stronger edge has been identified. The observations are hand estimates. Each number is the displacement from the line joining that edge's two endpoints, in units of the mean width at the ends. Sample at 25%, 50% and 75% along the shaft. Average the absolute errors of all six measurements. A lower value is better.

The control gives both sides equal curvature. The selected rule assigns 66% of the bow to the dominant side and gives the calf a fuller curve. Both versions start with the same endpoints and radii. The reference is this control. The experiment does not measure the previous version of SVG Agent, overall drawing quality, or the ability to select the stronger side.

| Split | Contours | Control error | Selected error | Better | Worse |
| --- | ---: | ---: | ---: | ---: | ---: |
| Training | 17 | 0.18029 | 0.15465 | 14 | 3 |
| Validation | 5 | 0.19883 | 0.15574 | 4 | 1 |
| Held out | 11 | 0.27864 | 0.25388 | 7 | 4 |

The held-out mean error fell 8.89%. Four calf contours got worse. Only 3 of 11 met the strict error threshold of 0.15 in either run. Several examples share a page. The test covers only five unseen pages, including two forearm observations in the whole test. Inspect the calves and the choice of dominant side before using the rule on a different build.

The local adapter uses Microsoft SkillOpt 0.2.0 and `ReflACTTrainer`. It scores candidate edits to five discrete instructions with measured geometry. It makes no model calls and changes no neural network weights. An initial 12-step run retained equal edges. The final search allowed 64 steps, tried 35 edits and accepted three. The validation score chose the rule before the test set was scored. The test pages were separate from the training and validation pages.

Use Python 3.12 with the SkillOpt dependencies. Set `SKILLOPT_DIR` to a local SkillOpt checkout. These commands build the candidate table, train, seal the result and only then open the held-out rows. Use a fresh directory for each run.

~~~sh
node --import tsx examples/force/bench.mts NEW_FIT
python3 examples/force/fit.py NEW_FIT
node --import tsx examples/force/bench.mts NEW_FIT --test
python3 examples/force/fit.py NEW_FIT --report
cmp examples/force/results.json NEW_FIT/results.json
cmp examples/force/selected.md NEW_FIT/run/best_skill.md
~~~

A successful repeat gives no output from either `cmp`. The timestamp in `freeze.json` will differ. The freeze records the input digests, trainer, selected policy and trials. The renderer uses [policy.ts](../../src/construction/force/policy.ts). Check `--shape even` and `--shape trained` in the same pose and view. The tests protect the published rule from accidental changes. Use fresh observations for any further selection.

## Compare an MPFB rest rig

Use **Hear a sound** in the offline studio. Select **MPFB joints** in the study pane. The first camera positions differ from the film to make the pose easier to inspect. The rust ring identifies the original joint. The teal dot identifies the second solve. The right pane keeps the cast drawing. The **MPFB source JSON** button exports the second solve. **Save study SVG** includes the joint marks. The **Source JSON** button still exports the original. Open `Studio.html#mpfb` for a direct view.

The reference comes from the [MakeHuman Community MPFB standard rig](https://github.com/makehumancommunity/mpfb2/blob/master/src/mpfb/data/rigs/standard/rig.default.json), Git blob `85900f3ac30228f403eadb10cb370f2f99f41263`. See the [MPFB guide](https://www.makehumancommunity.org/mpfb/docs/getting_started.html) for character and rig controls. SVG Agent needs no Blender installation. The studio includes two measured ratios and a report. It includes no mesh, pose library, rig file or program code from MakeHuman.

Read the 3D rest coordinates at the heads of `upperarm01`, `lowerarm01`, `wrist`, `upperleg01`, `lowerleg01` and `foot` on each side. Ignore intermediate twist bones. Measure the direct joint distances. Divide each distal length by the total length of the two segments and average the two sides. A rest file contains the template positions. For an individually fitted model, pass its actual centers to `measureSegments` instead.

| Ratio | Cast default | MPFB reference |
| --- | ---: | ---: |
| Forearm share of shoulder to wrist length along the arm | 45.57% | 49.63% |
| Shin share of hip to ankle length along the leg | 49.00% | 50.82% |

Apply `segments.forearmShare` or `segments.shinShare` as a fraction between zero and one. The engine retains each actor's total arm and leg length. It solves the joints again, including the moving shoulder. Body shape, costume, camera, wrist targets and planted feet stay under the artist's control. Do not infer a preferred body type or a quality score from this test.

With a local copy of that specific rig file, run these commands from the checkout.

~~~sh
node --import tsx cli.ts construct force oru-ready --sequence listen --frame 61 --azimuth 48 --out USUAL
node --import tsx cli.ts construct force oru-ready --sequence listen --frame 61 --azimuth 48 --mpfb-rig rig.default.json --out ALTERNATE
node --import tsx cli.ts construct force replay --source ALTERNATE/source.json --out REPLAY
cmp ALTERNATE/color.svg REPLAY/color.svg
node --import tsx examples/force/compare.mts rig.default.json trial.json
cmp examples/force/comparison.json trial.json
~~~

`comparison.json` covers 4 actors × 2 sides × 2 actions × 108 frames. Each comparison pairs the original and modified solve. All 1,728 pairs passed the reach and fixed-contact checks at a tolerance of 0.000001 in the test's unit-scale frames. The test checks planted heel and ball landmarks, the bench wrist and the declared palm contact. It does not measure finger pressure, skin deformation, collisions or the plausibility of the acting.

At listening frame 61, Oru's right elbow moved 0.445 head lengths. Ama's moved 0.350. The wrist positions were unchanged. The measurements describe 3D distance. A single view can hide much of the difference. To check foreshortening, compare the same frame at 24°, 48° and 64°. Inspect the gap between the arm and coat and the hand's overlap with the ear. Keep the resting ratio that suits the design.
