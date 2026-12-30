# Where the head rests

SVG Agent can carry a head through a turn while the eyes, jaw and crown keep their spacing. The neck shares a surface with the underside of the skull. The collar meets the base of that surface. The face still comes from Oru's and Ama's own construction plans. See [the drawing guide](../../../skills/svg-agent-draw/references/neck.md) for the visual checks.

## Draw a turn

From the SVG Agent root, choose a fresh output folder for each drawing.

~~~sh
bash skills/svg-agent-draw/draw.sh construct life oru --pose 23 --azimuth -43 --elevation 2 --scarf none --direct '{"neck":{"turn":[28,-18,-4]}}' --portrait --out lift
bash skills/svg-agent-draw/draw.sh construct life --source lift/source.json --azimuth -122 --pass form --out reverse
bash skills/svg-agent-draw/draw.sh construct life --source lift/source.json --neck classic --portrait --out strip
bash skills/svg-agent-draw/draw.sh construct life ama --pose 23 --azimuth 47 --move '[{"part":"neck","turn":[-14,4,6]},{"part":"head","turn":[0,3,0]}]' --portrait --out listen
node --import tsx examples/life/neck/build.mts Neck-Study.html
node --import tsx examples/life/studio.mts Figure-Studio.html
~~~

Open either HTML file locally. The neck study needs no server. Drag a drawing to turn its camera. **Movement** holds the final head angle constant and compares the two pivot positions. **Same pose** holds all landmarks fixed and compares how the neck is drawn. Use **Joint guides**, **Practice suit** and **Ink portrait** to see the proportions, actual seating and shadow. The ink pass runs in a local worker. Save the SVG for the current view. Save the JSON recipe to change its camera or pose.

The figure editor adds **Neck** and keeps **Head**. The neck accepts local yaw, pitch and roll in degrees. Positive pitch nods forward in the upright rest frame. `head` makes a separate world-axis adjustment about the resulting skull pivot. `--direct` applies body, chest, neck, head and end targets in order. `--move` applies the supplied sequence. Use one source per key so a repeated absolute request cannot accumulate. A large turn can reach the shoulder or chest. Check the contact visually. These are artistic controls with no automatic collision or medical limits.

`--neck fitted` is the Life default. `--neck classic` restores the original strip and rim on the supplied pose. It does not undo an authored turn. Keep `--shoulders fitted` to hold the jacket method constant. The older `--compare` scores still concern the lower limbs. `--portrait` adds `portrait.svg`, `portrait.png` and `portrait.json` without changing the standard files. The detailed ink uses one depth pass for the head and neck and a separate collar cut. The [shared character head](../turn/README.md) supplies both the practice drawing and the portrait. Add `--pass color --portrait` for the detailed color proof. Use `--bust` to frame the head and shoulders.

A `life-pose/v1` card may supply `neckLinks` with `lower`, `upper` and three `across` vectors. Saved turns include them. Leave them out for a sparse capture. `report.json` includes the source, shape warning, four joint positions, three lengths, rest lengths, skin landmarks and a midline jaw control. The lateral jaw hinge in the detailed portrait comes from the character. For standalone figure plans, use `"neck":{"motion":"fitted"}` with a local `head` turn. This option uses the measured mean proportions scaled to the planned length. Existing figure plans keep their original motion by default.

To convert a directed look, use `neckTurnTo`. Both poses must have the desired chest orientation. The target supplies the final head orientation. The new chain supplies the translation.

~~~ts
import {editLifePose,neckTurnTo,neckSurface,lifeStage} from './src/construction'
const turn = neckTurnTo(start.pose, directed.pose)
const pose = editLifePose(start.pose, [{part:'neck',turn}])
const view = lifeStage({...start,pose})
const {chain,landmarks} = neckSurface(view)
~~~

## Compare a measured bend

The ordinary page uses the estimated neck. To include measured controls, build it with the directory that contains the four body folders. Each card must match its sparse input. The builder checks all 256 poses and includes only the additional controls.

~~~sh
node --import tsx examples/life/neck/build.mts Neck-Study.html --measured rig-cards/measured
~~~

Open the new file and select **Rig fit**. Choose **Reach high** and set the camera to −118° and 23°. The link `Neck-Study.html#reach` opens that view with the guides. The left drawing estimates the bend. The right uses the measured rig. Both use the fitted surface. **Clear turns** restores the original pose on both sides. **Save source** and **Save SVG** use the right drawing. In **Ink portrait**, switch **Use rig** off to recover the estimate. **Reset view** clears the measured input. The optional controls never change the training or prediction files.

## Check the close-up

The close-up now follows the projected head. A shared frame includes the collar and both pivots. The two character bounds enclose the 3D head geometry, including the hair and accessories. Run `node --import tsx examples/life/neck/crop_check.mts crop.json` to check the bounds against all vertices. The test covers both head designs, four builds, 64 actions, seven cameras, the unedited pose and a large turn. Across 7,168 views, the former crop clipped 218 heads. The new crop clipped none. This is a mesh test at 464 × 480. It excludes ink thickness.

## When the rig is available

A pose can have identical skull and chest endpoints with different bends in between. Keep the measured frame when importing a posed MPFB default rig. `armature.py` reads its intermediate joints and transverse directions into `neckLinks`. It checks the body and the pose against eight landmarks. It leaves the scene and the original card alone.

Inside Blender Python, put this example folder on the Python import path. Pass the existing MPFB armature and a matching capture-space card to the function.

~~~py
from armature import attach_neck
measured_card = attach_neck(rig, sparse_card)
~~~

Save the returned dictionary as JSON. Draw it with `construct life oru --cues CARD.json --portrait --out NEW_FOLDER`. A supplied chain appears as `authored` in the report. Keep the source record with the drawing to document its origin. A subsequent neck edit moves those links without changing their lengths.

To repeat the separate rig-control test, use the same offline MPFB environment and source packs described below.

~~~sh
"$BPY" examples/life/neck/armature_capture.py "$PACKS" rig-cards
python3 examples/life/neck/armature_check.py "$CAPTURE" rig-cards/measured rig-scores.json
~~~

These commands provide more input than the sparse task. Both paths keep the same body fit and the same public pose landmarks. Only the second path sees two intermediate pivot positions and three lateral directions from the armature. Its 209-point error fell from 0.1767% to 0.0629% of standing height across 256 catalog poses. It improved 245 poses. For *Reach high*, which regressed with the sparse estimate, the measured result was 0.0510% versus 0.5199% for the estimated chain. The 3D skin test is meaningful here. Reading two pivots directly makes their position error a registration check only. These extra controls never enter the sparse fit, the catalog defaults or the blind scores.

## What was measured

The [MakeHuman capture](../README.md) provides the baseline poses, motion sources, author credits, CC0 metadata, build settings and software versions. The offline probe checked the [MPFB neck links](https://github.com/makehumancommunity/mpfb2/blob/30c159e4632ce72a6c0c6ec9650987cf432608cc/src/mpfb/data/rigs/standard/rig.default.json#L1814-L1907) and the [head parent](https://github.com/makehumancommunity/mpfb2/blob/30c159e4632ce72a6c0c6ec9650987cf432608cc/src/mpfb/data/rigs/standard/rig.default.json#L1034-L1088). It compared reconstructed skinning with evaluated Blender meshes. Three rig links stand in for the flexible column. The surface markers approximate the ear, mastoid, nape and jaw. The skull and jaw have separate pivots. See [skull landmarks](https://openstax.org/books/anatomy-and-physiology-2e/pages/7-2-the-skull) and [neck movements](https://www.ncbi.nlm.nih.gov/sites/books/NBK557555/).

1. `shape.py` used 72 adult rest builds and 16 for validation. It compared 210 combinations of measurement count, regularization and shape dimensions. The selected fit takes 21 distances, 15 modes and up to eight weights per point. It contains 620 points and 1,136 triangles. Two additional caps and the collar allowance enter only the drawing.
2. `probe.py` recorded real MPFB armature transforms for 224 training poses and 18 validation poses. `motion.py` compared 30 rotation fits using mirrored samples, leave-one-action-out error and validation. `resolve.py` tested 900 settings for distributing twist and recognizing a stationary or rigidly moving head. It used the contribution of the three neck bones to 514 skin points and the two hidden joints. The existing SkillOpt limb rules remain active. The neck fit uses numerical projection and regression. It does not train neural weights.
3. Inference uses the chest frame, head frame and endpoint displacement. Compliant closure allows a small change in estimated link length to fit the observed endpoints. Directed turns then preserve the actual three lengths. The skin uses rigid link transforms blended at each point. Camera and garment settings enter after the 3D solve. The prior shoulder surface stays available for the coat and for the numerical baseline.
4. `run.mts` reads only cue cards. `evaluate.py` then opens the reference meshes. `outlines.mts` renders isolated SVG neck fills without ink. `edges.py` intersects the complete posed reference surface at twelve sections. It scores outer intersections with at least 10% neck influence and skips a projected span below 16 units. The overlap check uses the drawn head and the garment opening separately.

## Results and limits

Read [the numerical summary](results.json) and [the additional build check](cross-results.json). A 3D error is mean Euclidean distance as a percentage of standing height.

| Test | Earlier | Fitted | Lower error |
| --- | ---: | ---: | ---: |
| 24 reserved rest builds, skin against the mean shape | 0.5096% | 0.0666% | 24 of 24 |
| 209 common neck points, previous engine | 0.2482% | 0.1767% | 204 of 256 |
| Two hidden joints, straight-line estimate | 0.3449% | 0.1312% | 235 of 256 |
| 514 points, same shape and earlier motion | 0.1771% | 0.1504% | 190 of 256 |
| 209 common points on 20 more builds | 0.2567% | 0.1941% | 1,006 of 1,280 |

Oru, Ama, Tall and Compact used 64 reserved actions. A second capture applied the same actions to the other 20 reserved adult builds with both weights files frozen. All 20 improved on average. The second test adds body variation and reuses the same motions. In the smaller 18-pose validation group, the change to motion alone raised error from 0.1263% to 0.1324%. The full 209-point comparison improved from 0.1831% to 0.1517%. Some directions admit several possible bends between the same endpoints.

At 740 drawing units per standing height, the mean absolute projected edge error fell from 4.291 to 1.081 units. The test measured 19,092 pairs in 1,599 of 1,792 views. Twelve views had a short projected span. The remaining 181 omitted views offered no eligible outer neck edge. The equal-pose mean improved in 240 of the 248 measurable poses. All fitted fills overlapped both the head and opening. This test measures the isolated skin edge against the bare reference. It cannot grade the finished portrait, the clothes, or an edited pose.

## Reproduce the study

Use the [capture setup](../README.md) for the six credited CC0 packs and the local numerical files. The Blender Python process needs the private MPFB profile used by `capture.py`. Run the other scripts with NumPy, SciPy and the SVG Agent Node dependencies. No Blender installation is needed to draw.

~~~sh
python3 examples/life/neck/replay.py "$CAPTURE" verification --outlines
"$BPY" examples/life/neck/probe.py "$PACKS" transforms
python3 examples/life/neck/replay.py "$CAPTURE" refit --fit transforms --outlines
"$BPY" examples/life/neck/cross_capture.py "$PACKS" additional "$CAPTURE"
python3 examples/life/neck/cross_check.py additional additional-scores.json
node --import tsx examples/life/neck/blueprints.mts models.json
node --import tsx examples/life/neck/plates.mts paper
node --import tsx examples/life/neck/film.mts render 2>motion.ndjson | ffmpeg -n -f image2pipe -framerate 12 -vcodec png -i pipe:0 -an -vf 'fps=24,format=yuv420p' -c:v libx264 -profile:v high -level 4.1 -threads 3 -g 24 -crf 15 -preset medium -movflags +faststart motion.mp4
node_modules/.bin/vitest run --pool=threads test/construction-life-neck.test.ts
~~~

`replay.py` never installs a candidate. It scores the current model and writes fit candidates only to the new folder. The camera test uses the installed rasterizer. Fonts for the labels on the plates can vary by platform. The characters themselves consist of SVG geometry. The film has 120 original exposures on twos at 24 frames per second.
