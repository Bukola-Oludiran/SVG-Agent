# Shoulders in motion

A raised arm used to keep a circular sleeve head on the outside of the torso. Moving a socket also changed the frame used to draw the whole chest. The fitted renderer uses the collar roots and upper spine to orient the chest. It draws the sleeve and the torso over one moving surface. The body, wrist targets and camera are separate controls.

## Use the engine

Run these commands from the SVG Agent root. Choose a new output folder for each drawing.

~~~sh
bash skills/svg-agent-draw/draw.sh construct life ama --pose Overhead --azimuth 37 --elevation 6 --out raised
bash skills/svg-agent-draw/draw.sh construct life --source raised/source.json --azimuth 136 --pass form --out reverse
bash skills/svg-agent-draw/draw.sh construct life oru --pose Perch --direct '{"leftHand":{"by":[0.36,0.55,0.29],"shoulder":"follow"}}' --out offer
node --import tsx examples/life/shoulders/build.mts Shoulder-Study.html
~~~

Open the HTML file locally. Drag either drawing to change the camera. Compare a raised arm with the same wrist position on both drawings. Open **Adjust the right shoulder** or **Adjust the left shoulder** to turn the collar and socket separately. The four sliders apply offsets to the selected arm. If a wrist would become unreachable, the displayed angles show the allowed part of the requested turn. Turn on **Joint guides** to check the pivots. **Save source** exports a resolved `life-drawing/v1` file. Replay it with `--source`.

Read the [drawing and rigging instructions](../../../skills/svg-agent-draw/references/shoulders.md) for contact, arm poles, manual rotation and the `classic` option. A raw `--move` rotation gives the exact requested angles. The editor uses `shoulderPivot(...).planted` to limit the same rotation for a fixed contact. Use `--direct` for reach limits when moving the wrist instead. A brace is an artist's cue for a loaded hand. The solver cannot infer forces.

## Study and implementation

[MakeHuman changes the rest surface and updates joint positions](https://github.com/makehumancommunity/makehuman/blob/master/makehuman/apps/human.py#L1052-L1093) before restoring a pose. Its [skinning routine](https://github.com/makehumancommunity/makehuman/blob/master/makehuman/shared/skeleton.py#L555-L576) combines transformed vertex positions by weight. The [MPFB standard rig](https://github.com/makehumancommunity/mpfb2/blob/30c159e4632ce72a6c0c6ec9650987cf432608cc/src/mpfb/data/rigs/standard/rig.default.json#L2635-L2659) connects each clavicle to an intermediate joint and then to the [upper arm](https://github.com/makehumancommunity/mpfb2/blob/30c159e4632ce72a6c0c6ec9650987cf432608cc/src/mpfb/data/rigs/standard/rig.default.json#L4186-L4198).

- `probe.py` checks both joints and the evaluated armature in MPFB 2.0.18 with Blender Python 5.1.1. Replaying the exact reference transforms on Atlas and Birch for 28 actions each gave mean local reconstruction errors below 0.00003% of standing height. This checks how the reference works. The drawing engine has only sparse pose data.
- `fit.py` jointly fits 37 landmarks and 4,038 surface vertices. It uses 72 unposed adult bodies for training and 16 different bodies for validation. The best of 96 settings used 19 measurements, 15 shape components and a ridge penalty of 0.005. The components retained 99.45% of the training variance. The four largest weights per vertex kept an average of 98.33% of the reference weight. After quantization they sum to 255 per point.
- `calibrate.mts` evaluated 119 choices for arm and forearm twist. It used 224 training poses, with 18 poses for validation. `rhythm.py` selected a wrist response from 56 candidates. It predicts changes in elevation and sweep for each of the two shoulder links. The response uses the wrist relative to the collar in a local chest frame. The stored pose supplies the starting angles. These searches reuse the earlier SkillOpt limb solver and train numerical coefficients separately.
- The drawing tool estimates the rest shape once for a given measurement set. It rotates the two links and upper arm separately. Each vertex blends up to four motions. The tailor adds fabric allowance and connects both sleeves to the bodice. The renderer checks depth across that surface before it fits editable SVG contours. A rounded head proxy lets a nearer arm cover the face. Camera movement changes projection only.

## Test results

Read [the numerical summary](results.json) for all builds and regions. Each 3D result is the average point distance as a percentage of unposed standing height. A smaller value is better. The first three rows use controlled comparisons within the new model.

| Test | Comparison | Fitted | Lower error |
| --- | ---: | ---: | ---: |
| Rest shoulder against a single training mean | 1.035% | 0.148% | 24 of 24 builds |
| Posed shoulder with collar and shoulder weights locked to the chest | 0.587% | 0.522% | 228 of 256 poses |
| Upper arm at least 90° from its resting downward axis, same lock | 0.836% | 0.683% | 91 of 103 arms |
| Wrist edit with a fixed socket | 2.466% | 2.018% | 18,747 of 32,256 transitions |

The tests use 64 actions on four reserved builds. Each pose supplies the captured collar and socket positions for the surface test. The mask includes 533 vertices around both shoulders. The wrist test predicts a new socket from a different pose on the same build. It reuses poses in both directions. For a deep bow or an unusual twist, inspect the elbow and set a pole as needed.

The jacket comparison measures the previous and fitted drawings directly. It renders solid garments without outlines on seven cameras per pose. For each view it counts visible reference shoulder boundary pixels more than 1.5 pixels outside the garment. The mean share fell from 35.55% to 2.61% across 1,792 views. The projected scale was 112 pixels per rig unit, or 828.8 pixels per standing height. All views had at least 24 eligible pixels.

The mean absolute distance between the garment and reference shoulder edge rose from 0.845% to 0.888% of standing height. The smock has more room on Ama and Compact. The 90th percentile of absolute distance, averaged across views, fell from 1.669% to 1.235%. A wider garment alone can hide a body contour. Inspect this result with the 3D test, the practice suit and the costume. The `--compare` switch still measures forearms and shins.

## Reproduce the study

Use the [original study](../README.md) for the source records, body controls and capture setup. A normal user only needs the installed SVG Agent dependencies to draw. To retest the surface, set `CAPTURE` to the existing full numerical study folder. It needs the NPZ files in `form`, `surfaces` and `more`, plus `motion` with the cue cards. The original local layout with `data` and `bench/v2` also works. The measurement-only archive lacks the reference vertices. The optional direct armature probe runs inside the isolated MPFB capture environment with the verified archive directory, a new output directory and the arguments `atlas birch`.

~~~sh
./node_modules/.bin/vitest run --no-cache --maxWorkers=1 --minWorkers=1 test/construction-life-shoulders.test.ts
python3 examples/life/shoulders/replay.py "$CAPTURE" new-check --fit --outlines
~~~

The replay used Python 3.12, NumPy 1.26 and OpenCV for the optional outline test. Omit `--fit` to skip the parameter searches. Omit `--outlines` to skip the garment test. New coefficients stay in the output folder. Tests always run against the model in `src/construction/life`. See `comparison.json` for differences. Keep the test surfaces out of fitting and retain failures in the report.
