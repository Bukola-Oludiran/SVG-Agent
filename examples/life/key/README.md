# The Last Key

Oru offers a clock key to Ama. They hesitate for a moment, meet each other’s eyes and let the weight pass between them. The silent shot runs for 240 frames at 30 fps. Frame numbers start at 1.

## Draw one exposure

Use these commands in the SVG Agent checkout. Choose new output folders.

```sh
node --import tsx cli.ts construct handoff key --frame 142 --shot wide --quality detailed --out exchange
node --import tsx cli.ts construct handoff key --frame 168 --shot hands --width 3840 --out pressure
node --import tsx cli.ts construct handoff key --source pressure/source.json --share 0.27 --out lighter
node --import tsx cli.ts construct handoff key --frame 168 --shot hands --pass structure --azimuth 164 --elevation 31 --out palm
node --import tsx cli.ts construct handoff key --frame 111 --check --json
```

Each drawing has an SVG, PNG, pose JSON file and contact report. The SVG uses 1920 by 1080 drawing units. The width setting controls the PNG raster. Use `--plain` to remove the background. The print modes are `color`, `flat`, `lines`, `shadows`, `ink`, `structure`, `form` and `silhouette`. Use `--quality standard` for a quick proof. A custom angle applies to the hands camera.

To open a saved pose without the full CLI, run `node --import tsx examples/life/key/pose.mts pressure/source.json repeat 1920`. This also reads a pose from the offline drawing desk.

## Draw the shot

Run from this checkout or the root of the source package. Use Node.js with tsx, Python 3, FFmpeg with libx264 and ffprobe. The full production run takes several hundred megabytes. Leave room for the PNG levels and the intermediate video files.

1. Run `node --import tsx examples/life/key/check.mts measurements`. Confirm that the check finds eight contacts over the course of the shot. Read `measurements/Checks.json` for the measured errors and the deliberate collision test.
2. Run `node --import tsx examples/life/key/render.mts drawings film 142 142 3840`. Inspect `drawings/Prints/Film/0142.svg` and its PNG.
3. Run `python3 examples/life/key/movie.py movie --width 3840 --levels` to make the cut and HD layers. Use `--resume` with the same settings after an interruption. Start a new folder if you change the drawing code.
4. Run `python3 examples/life/key/xsheet.py movie/OpenToonz native`. Replace `native` with the location of the OpenToonz AI `acting.py` module when using the full checkout.
5. Open `movie/OpenToonz/scenes/The Last Key.tnz`. The five columns are Tower, Oru, Ama, Grip and Light. The Grip level contains both working forearms, hands and key, which share one visibility calculation. The close-ups have clear cells on the two portrait levels. Keep the project folders together.

The edit runs wide on 1–66, 112–160 and 194–240. Frames 67–111 and 161–193 use the hands camera. Use `--shot wide` for an uninterrupted two-shot. For the slow study, run `python3 examples/life/key/movie.py study --width 1920 --shot hands --first 56 --last 205 --slow`. The 300 frames include poses at each half frame through 205½. They play at 30 fps. The two camera angles have the same action clock.

## Make the weight study

Run `node --import tsx examples/life/key/study.mts Support`. Open `Support.svg` or `Support.png`. The four panels reuse the hands camera. The graph reads the same support curve as the film.

## Adjust the performance

- In `score.mts`, `intent` gives the rigid key path, closure, support share and release. `weightTrack` applies damped motion about a moving support point. `gesture` brings the open hand underneath and sends the glove away. `direction` changes the actors’ body, head, blink and gaze.
- In `src/construction/handoff`, `grip.ts` fits the pads to the two planes of the bow and the circular shaft. `load.ts` resolves the share and estimated wrist moments. `reach.ts` connects both hands to fitted Life shoulders. `inspect.ts` checks the registered points and the triangles. `print.ts` computes visible edges and shadows. The guide draws through the prop to show occluded joints.
- In `scene.mts`, `framing` changes the camera without moving the hands. `tower.mts` builds the stage and light. All printable surfaces and the clock key come from code.
- `--share` changes the pose at fixed key placement. Use it from 111 through 170 when both grips are closed. A value of 0 gives Oru all the load. A value of 1 gives Ama all the load. Change the time curve to alter the wrist dip and recovery in the moving scene.

Lengths use head heights. The dial, ring, loops and teeth are separate solids with equal nominal density. Overlaps count toward the balance estimate. The load curve, wrist stiffness and pad compression are animation choices. The collision checks sample the key, fingertip and hand surfaces, nails and cuffs. They do not cover every body surface or every instant between samples.

## Rebuild the local viewer

Run `node --import tsx examples/life/key/build.mts measurements/Timeline.json Studio.html`. Put it beside `The Last Key.mp4` and `The Last Key 4K.mp4`. Use the same `Art` and `Studio` folders as the delivered viewer. The slow study is `Studio/Hands.mp4` and the continuous two-shot is `Studio/Wide.mp4`. The viewer uses original frame numbers. It creates a local worker to redraw the selected pose and save SVG and JSON files. No server is required.
