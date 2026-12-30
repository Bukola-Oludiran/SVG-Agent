# One Turn

Oru and Ama turn in opposite directions in a fixed camera. Each head completes one revolution. The eyes lead, the neck turns at most 23° in yaw relative to the body, and the body follows. The shot shows the head and shoulders. It does not prescribe footwork. The silent loop contains 480 different exposures at 30 frames per second.

## Draw one frame

Run these commands from the project root with its Node dependencies installed. Use a fresh output directory. The command below renders the opening frame at 3840 × 2160 and saves a native SVG.

~~~sh
node --import tsx examples/life/turn/render.mts proof 0 0 1 3840 --svg
~~~

`render.mts` takes a directory, first index, last index, stride and width. Both indices are inclusive and start at **0**. Saved exposure numbers start at **1**. The first drawing is `proof/Drawings/0001.svg`. The print is `proof/Prints/0001.png`. The record in `proof/Records` includes both head attachments and the acting controls.

- Add `--levels` to save four PNG levels for OpenToonz at 1920 × 1080.
- Add `--svg` to keep editable vector drawings. For a long shot, export just the exposures you need.
- Use `--resume` with the same file settings after an interruption. The renderer verifies saved files, fills missing outputs and stops on conflicting data. Use a new folder if the art has changed or a scene has already set the level resolution.
- `--pipe` sends the prints to standard output for a movie instead of storing them. The renderer starts a new child process after six prints, or three above 4K. Progress goes to standard error.

## Render the shot

Use Python 3, Node with `tsx`, FFmpeg with `libx264`, and FFprobe. `movie.py` takes **one-based** exposure numbers, as in the Xsheet. Its default range covers the whole film. The first command is a short playback test. The second makes the 4K movie and levels.

~~~sh
python3 examples/life/turn/movie.py preview --width 1920 --first 473 --last 480
python3 examples/life/turn/movie.py take --levels
~~~

The encoder checks the stream size, rate, duration and decoded frame count before it saves the movie. The MP4 is a direct render of the SVG stage. The OpenToonz project uses separate raster levels. An encode or a native composition can have small color or edge differences.

To create the scene, pass the directory that contains the OpenToonz AI `acting.py` module as the second argument. The portable source package includes it under `native`.

~~~sh
python3 examples/life/turn/xsheet.py take/OpenToonz native
~~~

The scene is `take/OpenToonz/scenes/One Turn.tnz`. Keep the project file and the `inputs` directory next to `scenes`. The columns are Observatory, Oru, Ama and Air. For a fast native check, render indices 0 to 360 with stride 120 and `--levels` in a different folder. Then run `xsheet.py` with `--trial`.

## Change the performance

- `performance.mts` gives `take(actor, time, pass, quality)` for the shot. Time is in seconds. `study(actor, yaw, pass, quality, controls)` orbits a still figure at a fixed elevation.
- `scene.mts` places both portraits in one camera. `sky.mts` draws the sky, city and foreground. Each new frame comes from the pose at that time. Frame 480 plays into frame 1. There is no repeated frame at 16 seconds.
- `src/construction/life/cast.ts` supplies the face plan, acting controls, hair and accessories. The full figure, close-up, guides and named Force studies use these heads. Quality changes the sampling density. It keeps the same 3D model. The close-up cuts the fitted jacket at the shoulders and adds the dress collar. The full figure keeps the action costume, hands, scarf and props.
- `src/construction/life/head-depth.ts` resolves the camera and light against the posed surfaces. `head-trace.ts` writes editable contours. The full figure and bust share the cranial attachment. The Force studies use their figure's own cervical surface and collar.
- In the full SVG Agent checkout, run `bash skills/svg-agent-draw/draw.sh construct life oru --pose 23 --azimuth 32 --elevation 5 --expression happy --scarf none --quality detailed --pass color --bust --out look`. To change the pass, run `bash skills/svg-agent-draw/draw.sh construct life --source look/source.json --pass structure --bust --out guide`. Keep the JSON for replay.

## Check the result

~~~sh
node --import tsx examples/life/turn/sheets.mts paper
node --import tsx examples/life/turn/force.mts paper/Evidence
node --import tsx examples/life/turn/orbit.mts oru detailed oru.json
node --import tsx examples/life/turn/surface.mts current.json
node --import tsx examples/life/turn/build-light.mts baseline.json current.json paper/Light.html
node --import tsx examples/life/turn/build.mts paper/Studio.html
~~~

Use a separate directory for new sheets. `sheets.mts` and the page builders write their named files. For the complete studio, keep the film, thumbnails, light test and comparison sheets together. To update an existing copy of the studio, rebuild only its HTML file. The light test embeds both surface records. The portable example provides `baseline.json` with normals from the earlier cheek.

Run `orbit.mts` for each actor and each quality. It compares 360 adjacent camera steps and the end pose with the start. It measures sudden changes in the picture. It cannot score drawing quality.

For the cheek test, keep camera azimuth at 32° and elevation at 5°. Record a surface on each side of a change. The viewer removes the costume, hair, cast shadows and materials. Each panel uses the camera-space surface normals at visible points. The light control changes the dot product with those normals. The numeric result uses the original direction, with full precision, on 29 vertical cuts. For each cut, move down from the cheekbone toward the jaw and find the largest rise above the lowest brightness seen so far. Average those maxima. A local rise near the lips can reveal an unwanted second ridge.

In the full checkout, run `node_modules/.bin/vitest run --no-cache --pool=threads --maxWorkers=2 --minWorkers=1 test/construction*.test.ts`. The tests include shared mounts and contours, closed eyelids, mouth movement, the cheek surface, the neck, Force guides and playback timing.
