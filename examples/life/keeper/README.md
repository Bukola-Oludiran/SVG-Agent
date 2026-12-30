# The Last Minute of Night

*A Song for Six · Chapter VI*

The clock on the whale has a minute left to run. Pip tries to push the hand twice. Ama offers the jewel in her key. Oru whistles. A spark crosses the gap.

This is the production source for a 36-second film. It uses the detailed color rigs for Oru and Ama, articulated mechanical animals, a 3D key grip, contact constraints and layered SVG drawings. Each of the 1,080 exposures has a time, a view and a set of drawings. The first one continues the last drawing of *Where the River Climbs*. The stereo track contains original sound effects.

## Check contact and clearance

Run a still check to see the two arm corrections per actor. Run a range check for motion. Frame numbers start at 1. The two ends are inclusive.

```sh
npm run draw -- --check --frame 427
npm run draw -- --check --frame 35 --through 37 --samples 16
npm run draw -- --check --frame 431
npm run draw -- --check --frame 391 --through 465 --samples 4
```

Choose the physical relation first. A glove can pass in front of a jacket or touch its surface. A loaded finger must stay on its own boss under pressure. The key and loaded grip move together. A through crossing fails in every case.

The renderer checks both actors before visibility, cropping and lighting. It uses the posed skull, facial parts, hair and headgear. The upper collar gives locally under the chin. The recovering ankle moves around the opposite cuff while the supporting sole keeps its print. Each thigh lifts its side of the loose hem. The knot sits on the outside and the two tails leave it separately. The check omits sewn joins, the attachment at the knot and overlapping pieces of the same shoe. A witness is in the actor’s space unless it has `space: "world"`.

The running surface follows the moving pavers and the finite approach to the round platform. A supporting heel or toe must coincide with its mark on the deck. Both are required on a flat sole. The gate uses a hollow rim and two tower boxes. The width of the opening comes from the art. The chosen depth is 0.75 head lengths. The distant city, light and water have no collision volume. Pip has a bill, body, toe and feather segment check where a world placement is available. The beak has a separate contact test at the key and clock.

Read `contact.environment.people` for each actor’s marks, slip, collar drop and minimum boot height above the deck. A supporting mark identifies a bearing point. It does not measure force. The rim value is a conservative lower bound in head lengths. Check `problems` even when there are no surface crossings.

A four-sample range check poses the actors every quarter frame within a shot. It includes the last drawing and skips cuts and shots with no actors. The `stage` report summarizes the checks. Between samples the engine sweeps body, arm, head, key and boot probes and free cloth points. It tests the two actors together and checks fixed walls. The film uses a separate check of each posed boot against the moving deck. These samples and straight paths can miss a very fast curved motion. Raise the sample count around a close pass. Review the actual drawings. Recheck after changing the pose or timing. Start a fresh render when changing the construction code.

When two actors’ arm probes overlap, `stage.armReviews` reports a second test. A positive bound comes from separating the swept triangle hulls over the same interval. If needed, the engine splits that interval for both actors together. The test keeps an unresolved warning as a fault. The result applies to the straight paths between two poses. The pose solver still samples the curved motion.

### Check a close pass

Add `--swept` to a range to check the moving surfaces between samples. Keep the ordinary pose checks. Use `all` or a comma-separated list. The smaller selection saves time on revisions.

```sh
npm run draw -- --check --frame 35 --through 37 --samples 16 --swept boots
npm run draw -- --check --frame 417 --through 431 --samples 4 --swept collar
npm run draw -- --check --frame 117 --through 122 --samples 8 --swept hem,skirt
npm run draw -- --check --frame 16 --through 22 --samples 4 --swept sash
npm run draw -- --check --frame 69 --through 80 --samples 4 --swept walls
npm run draw -- --check --frame 1 --through 1080 --samples 4 --swept all
```

| Selection | Surfaces between samples |
| --- | --- |
| `boots` | Each piece of one boot against each piece of the opposite boot |
| `collar` | The head surface that includes the jaw against the collar |
| `hem` | Coat skirt and apron against both trouser legs |
| `skirt` | The free part of the coat skirt against the upper coat and sleeves |
| `sash` | Both tails against each other, the upper coat, belt and draped clothing |
| `walls` | The motion boxes of all character pieces against the fixed gate and towers |

Inspect `stage.panelChecks` for each actor. The engine skips a pair of triangles only when their motion bounds separate. It tests the remaining pairs on synchronized paths and subdivides time when needed. Wall checks keep any overlapping box for review. The entry with the smallest `bound` gives its limiting pair and interval. A positive value certifies separation on the tested straight paths. It can be much smaller than the actual gap. A failed proof makes the range fail. Check the geometry before deciding whether an actual crossing occurred. Inspect the sampled surfaces separately for eyes, jaw accessories, floor support and all other relations.

## Draw one frame

The standalone kit includes a pinned npm project. Run the commands from its root. The production machine used Node 26, Python 3.12, FFmpeg and FFprobe. The frame renderer only needs Node and the npm dependencies. The sound and native checks also use the Python packages in `requirements.txt`.

```sh
npm ci
npm run check
npm test
npm run draw -- --frame 636 --out Gift
npm run draw -- --source Gift/source.json --frame 641 --layers Ama,Pip --pass lines --out Contact
npm run draw -- --frame 763 --check
```

In the full SVG Agent checkout, use `node --import tsx cli.ts construct keeper dawn` with the same options. Make a fresh output directory for each version. The default PNG width is 1,920. Set `--width 3840` for a 4K still. The SVG has a 1920 × 1080 view box. Use the JSON file to redraw an exposure. The SVG contains the paths for editing the drawing directly.

## Change a shot

| Frames | Shot name | Action |
| --- | --- | --- |
| 1–70 | door | Cross the threshold. The opening stays fixed. |
| 71–150 | arrival | Shorten the steps and look up. |
| 151–210 | roofs | Bank over the town. |
| 211–306 | reveal | See the keeper for the first time. |
| 307–390 | jam | Touch the hand twice. |
| 391–465 | answer | Notice the key. |
| 466–520 | offer | Lift the jewel. |
| 521–596 | whistle | Oru sends three pulses of light. |
| 597–672 | spark | Take the spark. |
| 673–738 | flight | Return to the dial. |
| 739–800 | unlock | Release the escapement. |
| 801–866 | eye | Look down at the visitors. |
| 867–937 | fountain | Release the fish. |
| 938–1002 | laugh | Follow one fish between the actors. |
| 1003–1080 | morning | Swim into the sunrise. |

A take can change `orbit` (−13 to 13°), `lift` (−6 to 7°), `wing` (−18 to 18°), `yaw` (−8 to 8°), `tide` (0.54 to 1.32) or `shoal` (6 to 48 fish). Set `only` to a list of shot names to limit a change. Camera controls affect the people. Yaw and tide affect the whale. The wing control adjusts Pip. Keep `door` locked for continuity.

```sh
npm run draw -- --frame 636 --orbit 11.8 --lift -5 --wing 13 --only answer,offer,whistle,spark --out Low
npm run draw -- --frame 636 --take takes/Second.json --out LowAgain
npm run draw -- --frame 291 --yaw 7 --tide 1.2 --out Swim
```

The second film changes shots 6–9. The separate `--take alternate` preset exercises all six controls across the film. The archive keeps all 11 paint levels in order. Use `--layers` with names from this list.

```text
Sky,School,City,Whale,Landing,Shadows,Oru,Ama,Pip,Fish,Light
```

The key belongs to Ama’s level. The spark and bright trails are on Light. The whale owns its dial and eye. A level may have no drawing in a given shot. The color pass includes the whole set. For a study use `--plain`, or choose `--pass flat`, `lines`, `shadows` or `silhouette`.

## Make a film

Run these commands in a clean build area at the kit root. Set up the Python packages in a local environment first. The 4K pass uses considerable memory and disk space. Lower `--jobs` to 1 on a small machine. Use `--levels 0` for a movie without editable OpenToonz cels.

```sh
python3 -m pip install -r requirements.txt
F=examples/life/keeper
node --import tsx "$F/check.mts" Contacts.json
node --import tsx "$F/sound.mts" > Cues.json
python3 "$F/foley.py" Cues.json Keeper.wav
python3 "$F/movie.py" Performance --jobs 3 --width 3840 --levels 1920
python3 "$F/finish.py" Performance/Picture.mp4 Keeper.wav "The Last Minute of Night 4K.mp4" --report Master.json
python3 "$F/finish.py" "The Last Minute of Night 4K.mp4" "The Last Minute of Night 4K.mp4" "The Last Minute of Night.mp4" --hd --report HD.json
python3 "$F/xsheet.py" Performance/OpenToonz native Keeper.wav
```

The master rasterizes each complete vector drawing directly at 4K. The editable OpenToonz project uses transparent HD PNG levels and an original 48 kHz stereo WAV. Its antialiasing and the independently scaled HD film can differ at edges. Keep each project folder together. Its main scene exposes each row once. *Key poses* holds 192 drawings for timing. *Exposure edits* changes four individual calls for the retake test.

### Check held drawings before export

Run this check on the scene you intend to render. Use the path to the saved TNZ file. The checker reads the live exposure calls and checks the PNG hashes against the construction records. Use `--records` to supply the folder of numbered JSON files when the project has moved.

```sh
python3 examples/life/keeper/check_exposures.py "Performance/OpenToonz/scenes/The Last Minute of Night.tnz"
python3 test/test_keeper_exposures.py
```

A hold of a complete drawing retains the original set of contacts. An independent hold can separate a beak from a tooth or put an earlier character under a different camera. The check reports a lost contact or marks the combination for review. Check any altered cell, camera, peg or effect against the artwork. The timing check cannot reconstruct new 3D motion from an edited raster level.

The main film and *Key poses* use verified combinations. *Exposure edits* is an intentional failure test. It holds Pip from 328 at 331 and Oru from 534 at 543. The first loses the clock contact. The second combines a different camera with the current drawing. Keep that test scene separate from the release.

## Rebuild a selection

```sh
python3 "$F/movie.py" Revision --base Performance --take takes/Second.json --width 3840 --levels 1920 --jobs 3
python3 "$F/finish.py" Revision/Picture.mp4 "The Last Minute of Night 4K.mp4" "Second Take.mp4" --hd --report Second.json
python3 "$F/retake.py" Performance Revision "Second Take/OpenToonz" native
node --import tsx "$F/gallery.mts" Performance "Selected frames"
python3 "$F/pictures.py" .
node --import tsx "$F/guide.mts" Guides.json
node --import tsx "$F/build.mts" . Studio.html Guides.json
node --expose-gc --import tsx "$F/studies.mts" Performance Studies Guides.json Contacts.json
```

Here, the second camera uses the original sound. For a different effect mix, pass a take JSON file to `sound.mts` and render a new WAV. The retake checks the parent film and every source drawing before it copies a project. It stops on a conflicting drawing. It preserves the existing soundtrack and the Xsheet. In the finished delivery, `OpenToonz` is beside `Performance`. The retake accepts this placement and the build layout. Use `--project` to select a different local project.

Move the original build’s `Performance/OpenToonz` to `OpenToonz` for the Studio folder links. Put the timing film and the chapter collection next to the viewer as shown in the delivery. To rebuild the timing film, render `Key poses.tnz` to a clean directory of `frame.0001.png` through `frame.1080.png`. Run `python3 "$F/native_check.py" OpenToonz KeysFrames Keys.json --sheet Keys`. Then run `python3 "$F/keys.py" KeysFrames "The Last Minute of Night.mp4" "Studies/Key poses.mp4" KeyMovie.json`.

## Check the work

The frame check measures world support, wrist angles, gaze targets, pressure at the key, the tip of the beak and the lengths of the spine and fins. Watch the approach, load and release in motion. In particular, inspect frames 330–334, 365–370, 635–641 and 761–766. A legal contact does not guarantee that the silhouette or the expression reads clearly.

Use `--resume` only on an interrupted render with the same recipe, software, dimensions and source. For a new idea, keep the parent intact and use a new folder.
