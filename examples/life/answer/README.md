# On the Sixth Stroke

*A Song for Six* • Phase 4 • 600 frames at 30 fps

Ama has the winding key. The clock strikes. A mechanical kingfisher takes off, crosses the room and lands on Oru's glove. The light reaches the canal as they smile at each other.

Use Node.js 26, Python 3.12, FFmpeg with libx264 and FFprobe. The mix uses NumPy and SciPy. The native image check also uses Pillow. Use a fresh output folder for each run. The commands below start at the root of the source project, next to `package.json`. Use `npm ci` for the JavaScript packages. For the portable kit use `python3 -m pip install -r requirements.txt` in a Python environment.

## Draw a frame

~~~sh
F=examples/life/answer
node --import tsx "$F/pose.mts" --frame 354 --check
node --import tsx "$F/pose.mts" --frame 354 --width 3840 --out Landing
node --import tsx "$F/pose.mts" --source Landing/source.json --take alternate --out Lower
node --import tsx "$F/pose.mts" --frame 360 --energy 0.7 --layers Ama,Oru,Hourbird --pass lines --out Study
~~~

The installed SVG Agent also accepts `construct response clock` followed by the same options. Use `--source` with a frame JSON from the gallery or the viewer. Use `--take` with a saved direction file. The two JSON formats are different. Each output has the SVG, PNG, frame and take recipes, and measurements. The browser can generate the same vectors offline.

## Direct the action

Use `timeline.mts` for the clock and camera. `score.mts` contains the facial keys and eye targets. `oru.mts` and `ama.mts` control the stances and hands. `flight.mts` specifies the path, toe positions and feather hinges. `scene.mts` draws the six levels. The facial construction, arm solves, contact tests and retiming functions are under `src/construction`.

| Frames | Acting cue |
| --- | --- |
| 1–54 | The dial lights up and the bird looks up. |
| 55–114 | Ama's eyes move first. She still has the key. |
| 115–174 | Oru holds her breath. Watch the clock reflected in her goggles. |
| 175–250 | The peg releases at 193. Oru ducks. |
| 251–311 | Oru opens her hand. |
| 312–389 | Both feet touch the glove at 354. The wrist reaches its lowest point at 360. |
| 390–451 | Ama checks Oru's face before she smiles. |
| 452–600 | The bird bows. Oru answers. |

The main take has no timing or camera offset. The second take delays Oru by nine frames through frame 175. The landing camera turns by −10 degrees and drops by 6 degrees. Both takes use the same contact, poses during the landing and sound. The theater uses one-based frame numbers. Film frame 1 starts at sample zero.

| Direction | Limits | Affected frames |
| --- | --- | --- |
| `hold` | −6 to +13 whole frames | Oru at 150–215 |
| `orbit` | −18° to +18° | Camera at 312–389 |
| `height` | −6° to +10° | Camera at 312–389 |
| `energy` | 0.4 to 1.15 | Wrist response at 355–387 |

The timing control changes the time of one performer. Keep the clock on the original timeline. A camera change reprojects the stage. Wrist response scales the compression after landing. Check the framing again if you combine extreme settings. New performers require their own support marks and acting keys.

## Build a film

Start with the source root as the working directory. The example below uses the portable kit. If you use the full SVG Agent checkout, set `AGENT` to the OpenToonz AI `agent` folder that contains `acting.py`. The same file is in `native` in the kit.

~~~sh
F=examples/life/answer
AGENT=native
mkdir -p Delivery/Evidence
node --import tsx "$F/check.mts" Delivery/Evidence/Performance.json
node --import tsx "$F/sound.mts" > Cues.json
python3 "$F/foley.py" Cues.json Chimes.wav
python3 "$F/movie.py" Base --width 3840 --levels 1920 --jobs 2
python3 "$F/xsheet.py" Base/OpenToonz "$AGENT" Chimes.wav
python3 "$F/finish.py" Base/Picture.mp4 Chimes.wav "Delivery/On the Sixth Stroke 4K.mp4" --report Delivery/Evidence/Master.json
python3 "$F/finish.py" "Delivery/On the Sixth Stroke 4K.mp4" "Delivery/On the Sixth Stroke 4K.mp4" "Delivery/On the Sixth Stroke.mp4" --hd --report Delivery/Evidence/HD.json
~~~

`Picture.mp4` is the silent full-resolution picture. The master preserves its encoded frames. The HD export copies the master audio. The six OpenToonz PNG levels have straight alpha at 120 dpi. The master draws directly from the vector stack at 3840 × 2160. The OpenToonz project uses 1920 × 1080 drawings. Keep each project folder together.

## Change an approved take

Keep the base render and its cache. Its segments have fixed boundaries for all supported edits. Give the revision its own directory. A timing change uses the previous vector stack for every level except Oru. A camera change rebuilds the projected artwork. A wrist change can also affect the visitor, the light and overlaps.

~~~sh
node --import tsx "$F/plan.mts" alternate
python3 "$F/movie.py" Revision --base Base --take alternate --width 3840 --levels 1920 --jobs 2
python3 "$F/retake.py" Base Revision "Delivery/Second Take/OpenToonz" "$AGENT"
python3 "$F/finish.py" Revision/Picture.mp4 "Delivery/On the Sixth Stroke 4K.mp4" "Delivery/Second Take.mp4" --hd --report Delivery/Evidence/Second.json
~~~

Replace `alternate` with a saved take JSON to use your own settings. If the base project is separate, add `--project path/to/OpenToonz` to `retake.py`. The script checks the base picture, incoming files and the actual exposure sheet. It copies the project and changes only the affected drawings in the copy. An edit to a drawing that would be replaced stops the operation. A hold always refers to the drawing number written on the Xsheet. Direct edits to Level PNGs do not change the separate SVG movie. Render the native scene to see such edits in a movie.

Use a fresh base if you change code, levels, camera keys, event times or cast design. Use `--resume` only for the original settings and source. The incremental edit plan is specific to these four controls. It cannot infer dependencies from arbitrary source changes.

## Check the result

~~~sh
node --import tsx "$F/gallery.mts" Base "Delivery/Selected frames"
python3 "$F/pictures.py" Delivery
node --import tsx "$F/build.mts" Delivery Delivery/Studio.html
~~~

Copy the complete original `OpenToonz` directory into `Delivery` for the project links. Keep `Source.zip` beside `Studio.html`. For the optional study, use the OpenToonz AI operator to render `Key poses.tnz` as frames 1 through 600. Write the PNGs to a new folder named `KeyFrames`. Use four digits in each filename, for example `frame.0354.png`. Then run the following commands.

~~~sh
python3 "$F/native_check.py" Delivery/OpenToonz KeyFrames "Delivery/Evidence/Native keys.json" --sheet Keys
python3 "$F/keys.py" KeyFrames "Delivery/On the Sixth Stroke 4K.mp4" "Delivery/Studies/Key poses.mp4" "Delivery/Evidence/Key poses.json"
~~~

For the two unmodified scenes, render each `On the Sixth Stroke.tnz` to separate folders named `FramesA` and `FramesB`. The following checks compare the OpenToonz output with an independent composition of the level PNGs. The last check also compares all decoded full-resolution frames and compressed sound. It expects the two demonstration takes at the specified sizes.

~~~sh
python3 "$F/native_check.py" Delivery/OpenToonz FramesA Delivery/Evidence/Native.json
python3 "$F/native_check.py" "Delivery/Second Take/OpenToonz" FramesB "Delivery/Evidence/Native B.json"
python3 "$F/compare.py" Base Revision Delivery Delivery/Evidence/Retake.json
~~~

The movie has six repeated mechanical bell strikes, clock ticks, cloth, wing, hinge and whistle effects. It contains no dialogue or musical score. To change the timing of a strike, edit the film cues, rebuild the associated animation and regenerate the sound.
