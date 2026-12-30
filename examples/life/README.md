# MakeHuman figure study

Read [One Turn](turn/README.md) for the shared character head, filmed turns, eight rendering passes and cheek test. Add `--pass color --quality detailed --bust` for a color close-up.

Read [Where the head rests](neck/README.md) for the fitted neck, moving skull pivot, separate jaw hinge and detailed portrait pass. Try `--direct '{"neck":{"turn":[28,-18,-4]}}' --portrait`. Use `--neck classic` to replay the old neck surface.

Read [Shoulders in motion](shoulders/README.md) for the fitted coat, moving collar, shoulder controls, neutral suit and offline comparison. Use `--shoulders classic` for the earlier jacket. The forearm and shin score below still has the same definition.

SVG Agent draws an original Oru or Ama from 3D landmarks. The new `construct life` command solves the elbows and knees and draws the figure in the selected view. It estimates the body sections from a proportion card. The clothes, accessories, hands, boots and faces are editable SVG paths. Drawing needs no connection to Blender or an online service.

## Start with a pose

Run the commands from the SVG Agent root. Use an unused output folder for each drawing.

~~~sh
bash skills/svg-agent-draw/draw.sh construct life list
bash skills/svg-agent-draw/draw.sh construct life oru --pose run01 --view 3 --compare --out oru-run
bash skills/svg-agent-draw/draw.sh construct life ama --pose "Tea break" --view 5 --compare --out ama-tea
bash skills/svg-agent-draw/draw.sh construct life ama --body compact --pose "Wave" --azimuth -53 --elevation 17 --out wave
bash skills/svg-agent-draw/draw.sh construct life --source oru-run/source.json --pass lines --out oru-lines
~~~

Open `drawing.svg` for the drawing and `construction.svg` for the guide. `report.json` gives the joint positions, camera, proportions, reach residuals and any available scores. `pose.json` contains the cues. `source.json` includes the camera and costume choices. The default method is `trained`. Use `--method prior` or `--method basic` for the comparison rules. Use `--pass color`, `lines`, `ink`, `structure` or `silhouette` to inspect a drawing.

With `--compare`, a catalog pose at a measured camera also produces three reference overlays. Orange marks are measurements. Teal marks are estimates. A free camera, an imported pose, a replayed recipe, a pole or an edited target has no certified score. The engine measures the uncostumed limb construction. It does not measure the ink on a boot.

## Direct a variation

~~~sh
bash skills/svg-agent-draw/draw.sh construct life oru --pose run01 --view 3 --direct '{"neck":{"turn":[-19,-11,0]},"rightHand":{"by":[-0.12,0.53,0.2],"turn":[0,0,20]}}' --out look-up
bash skills/svg-agent-draw/draw.sh construct life ama --pose standing04 --direct '{"body":{"by":[0.22,-0.18,0.047]},"chest":{"turn":[9,1,3]}}' --out weight-shift
~~~

The direct control applies a pelvis shift, a chest turn, a neck turn, a head adjustment and then the contact changes. A pelvis shift keeps both feet fixed. A target beyond the reach of a two-link limb stops at the reach limit. Check `reachLimited` and `parts` in the report. `moves.json` contains the resulting moves. Pass the array to `--move` on the same input to repeat them. Use `--move` directly for a sequence with explicit holds or absolute positions. It preserves a requested target and reports an unreachable one.

The coordinate frame uses X toward anatomical left, Y up and Z forward in the rest pose. One standing height is 7.4 units. Turns are yaw, pitch and roll in degrees. The neck turns in chest axes. The head adjustment uses world axes. Positive camera elevation looks down. Keep the same proportions as the camera moves. The [drawing skill](../../skills/svg-agent-draw/references/life.md) includes contact checks and custom inputs. `--cues FILE` takes a `life-pose/v1` record. You can also call `directLifePose`, `editLifePose`, `lifeStage` and `lifeSvg` from `src/construction`.

## Build the studio and drawings

~~~sh
node --import tsx examples/life/studio.mts "proof/Start Here.html"
node --import tsx examples/life/publish.mts proof
node --import tsx examples/life/station.mts proof
python3 examples/life/report.py proof/Measurements
~~~

Open the HTML file locally. Choose a character, build and action. Select a numbered camera to see the reference score. Drag the paper to turn the camera. Use **Edit pose** to move the wrists, ankles or pelvis and turn the upper body. Compare the change with the original pose. When you change builds the editor solves the targets again. Export a recipe before you close the tab. The saved recipe contains the resolved pose.

The station illustration *Five Fifty-Nine* uses a running pose and a seated pose. The artist changed the hand targets and head turns. `station.mts` draws the ticket, watch, long scarf and surroundings separately. Its two isolated recipes reproduce the actors before those story details. The illustration has no benchmark score. It uses Oru and Ama at the relative heights of the two study presets. Those heights apply only to this exercise.

## How the study works

The source is [MakeHuman](https://static.makehumancommunity.org/assets/assetpacks/) with [MPFB 2.0.18](https://github.com/makehumancommunity/mpfb2/tree/30c159e4632ce72a6c0c6ec9650987cf432608cc). Blender Python 5.1.1 evaluates the MPFB default rig and the deformed mesh. The capture stores numerical vertices, triangle connections, weights and bone positions. It imports only motion records marked CC0. [Source records](sources.json) and [additional records](sources-extra.json) give authors, filenames, licenses and SHA-256 values. The body controls and partitions are in [builds.json](builds.json), [split.json](split.json), [transfer.json](transfer.json) and the [body roster](form/roster.json). [Archive details](sources-runtime.json) record all six packs and both code revisions.

| Pose set | Body presets | Motion files | Cameras per pose | Posed bodies | Views |
| --- | ---: | ---: | ---: | ---: | ---: |
| Train | 8 | 28 | 7 | 224 | 1,568 |
| Validation | 2 | 9 | 3 | 18 | 54 |
| First test | 4 | 17 | 7 | 68 | 476 |
| Transfer | 4 | 47 | 7 | 188 | 1,316 |

The two tests reuse the same four held-out body presets. They use different poses and different camera headings. Each test pose appears in 28 correlated views. The first three packs contain 58 motion files. The first split omits two calibration poses and two similar cyclist poses. The three additional packs contain 59 files. The transfer split omits two named character references and ten near duplicates. A neutral body scan compared 18 root-relative joint centers and excluded a candidate when the mean distance from an earlier pose was below 0.065 scene units. The neutral scan only helped select the file list.

The inputs include head and torso landmarks, shoulder, hip, hand, finger, ankle and foot positions, plus segment lengths and two rest radii on each lower limb segment. The engine receives no posed elbow, knee or sampled contour. It uses a two-link solver with a 161° bend limit. The evaluation keeps the actual elbow and knee centers and mesh cuts in separate files. Each cut follows connected mesh edges and uses skin weights to choose the limb.

[Microsoft SkillOpt](https://github.com/microsoft/SkillOpt/tree/61735e3922efc2b90c6d6cab561e62e98452ca90) runs `ReflACTTrainer` with a deterministic local `EnvAdapter`. Each candidate replaces one instruction mapped to a numerical rule. Ridge regression fits coefficients on the training set. The adapter ranks alternatives on training examples. SkillOpt checks candidates on validation examples and saves the best procedure. The run used no language model calls and changed no neural weights.

- The [motion procedure](selected.md) controls elbow and knee direction and the two edges of each forearm and shin. The optimizer tested 95 changes and accepted eight. It balanced projected and 3D joint errors and isolated width errors. The [lock](freeze.json) records the code, coefficients and trial history before evaluation.
- The [body procedure](form/selected.md) uses ten rest measures to predict hip, waist and rib widths and depths and four upper-arm and thigh radii. Its 112 builds include the 14 original presets and 98 additional presets. Training used 72 builds, validation used 16 and testing used 24. The optimizer tested 35 changes and accepted eight. The [body lock](form/locked.json) precedes the body test.

## What improved

Each test compares the projected endpoints of both edges at 25%, 50% and 75% along each forearm and shin. The mean distance over these 24 points is a percentage of rest height. Lower is better. The **previous** comparison adapts the Force full-lean elbow and free-knee directions and its section rule to these inputs. **Simple fit** uses five directional cues and a fitted taper. All three share the new importer, camera, body fit and costume. In the raw JSON, `basic` means the simple fit. `simple` is a separate hand and toe heuristic used only on the first test.

| Group | Views | Previous | Simple fit | SkillOpt | Lower than previous |
| --- | ---: | ---: | ---: | ---: | ---: |
| Oru | 448 | 1.861% | 1.088% | 0.712% | 434 |
| Ama | 448 | 2.026% | 1.065% | 0.760% | 437 |
| Tall | 448 | 2.142% | 1.177% | 0.761% | 437 |
| Compact | 448 | 2.064% | 1.047% | 0.769% | 438 |
| First test | 476 | 2.363% | 1.179% | 0.752% | 476 |
| Transfer | 1,316 | 1.900% | 1.064% | 0.750% | 1,270 |
| Both tests | 1,792 | 2.023% | 1.094% | 0.751% | 1,746 |

Averaged within each pose, the selected procedure reduced edge error on 62 of 64 poses against the previous rules and on 57 against the simple fit. **Hip turn** and **Concentrate** were the two losses against the previous rules. Pooled knee error fell from 1.486% with the simple fit to 0.771%. Elbow error changed little, from 1.897% to 1.893%. On the first test the simple fit did better on elbows. Inspect the archers from two angles before choosing a bend.

The separate body test averages absolute percentage errors with equal weight for the limb, hip, waist and rib groups. Its mean was 9.71% for a single template, 7.14% for the length cues and 3.18% for the selected rules. The selected rules improved 21 of 24 builds against length cues. The tall, compact and test-16 presets favored length cues.

These numbers describe geometry. They do not score acting, identity, clothing, line quality or expression. The source provides 3D markers. This test does not estimate a pose from a photo. A still image does not establish physical balance, prevent collisions or prove continuity in animation. The camera is orthographic. A hand, shoulder, boot or seat can need a layer adjustment during a tight overlap.

## Repeat the measurements

Use a checkout with the SVG Agent dependencies installed. The recorded run used Node 26.3, Python 3.12 and NumPy 1.26.4. The kit contains prepared numerical tables. The quick check needs Node and Python. Each command requires a fresh destination.

~~~sh
python3 examples/life/replay.py "Study kit.zip" check-run --check
~~~

For a full replay, set `SKILLOPT_DIR` to the root of the pinned Microsoft SkillOpt source archive. Use its Python dependencies. Keep the archive line endings so the trainer digest matches. The replay reads only JSON from the kit. It checks the code, stages training and validation tables, runs both fits and compares the selected clauses and weights. It then opens the test data and compares the sealed evaluator with a second implementation that reads the live drawing geometry.

~~~sh
export SKILLOPT_DIR=/path/to/SkillOpt-61735e3922efc2b90c6d6cab561e62e98452ca90
python3 examples/life/replay.py "Study kit.zip" fit-run
~~~

To check the MakeHuman extraction as well, put the seven ZIP files listed in `sources-runtime.json` in one folder. Name the MPFB archive `mpfb.zip` and name the CC0 packs `makehuman_system_poses.zip` and `poses01.zip` through `poses05.zip`. Use a separate Python 3.13 environment with `bpy==5.1.1`. This route uses a private MPFB extension directory, disables online access in Blender and checks archive digests before extraction. It retains the raw numerical arrays in the new run folder.

~~~sh
python3 examples/life/replay.py "Study kit.zip" source-run --capture /path/to/archives --bpy /path/to/bpy-env/bin/python
~~~

Use the following checks for the renderer. The first checks 10,752 combinations of character, body, pose, camera and method. The second covers 2,272 additional cameras and prop cases. The third checks 36,864 drawings across five frame shapes. The checks use vector bounds before clipping and a small raster to detect blank frames. They cannot grade the poses.

~~~sh
node_modules/.bin/vitest run test/construction-life.test.ts
node --import tsx examples/life/audit.mts catalog.json all raster
node --import tsx examples/life/audit.mts free.json free raster
node --import tsx examples/life/audit.mts sweep.json sweep raster
~~~
