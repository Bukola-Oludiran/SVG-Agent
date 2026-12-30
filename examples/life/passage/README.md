# Where the River Climbs

*A Song for Six* · Chapter V · 25 seconds · 750 frames · 30 fps

The kingfisher leaves Oru’s glove and dives towards the canal. Oru and Ama run after it. When the paving ends, the bird draws a staircase out of the water.

This package includes the SVG Agent construction code, the shot and sound files, a test suite and a project writer for OpenToonz. The first frame continues frame 600 of *On the Sixth Stroke*. The pictures use original vector art. The stereo effects use noise, air pressure, resonance and timed impulses. There are no external sample files.

## Inspect a drawing

Use Node.js 26, npm, Python 3.12 and FFmpeg with ffprobe and libx264. The source kit includes a package lock. Run these commands at the root of the extracted kit. Use fresh output paths. All shell examples use a POSIX shell.

```sh
npm ci
npm run check
npm test
npm run draw -- --frame 409 --width 3840 --out Jump
npm run draw -- --frame 433 --check
npm run draw -- --frame 409 --layers Oru,Ama --pass silhouette --out Air
npm run draw -- --source Jump/source.json --take alternate --out High
```

In a full SVG Agent checkout, use `node --import tsx cli.ts construct travel kingfisher` with the same flags. A drawing folder contains an editable SVG, a PNG, the frame and take settings and a contact report.

Each frame uses a fresh pose and camera. The pass options are `color`, `flat`, `lines`, `shadows` and `silhouette`. Select any subset of `City,River,Shadows,Oru,Ama,Kingfisher,Light` in that stack. Use `--plain true` to see a color pose without the set. Shots with the camera on the runners can place the bird outside the frame. The opening uses the gallery set from Chapter IV.

| Frames | Shot | Action |
| --- | --- | --- |
| 1–70 | The invitation | Two notes from the bird. Both feet leave Oru’s glove after 26. |
| 71–150 | Out of the gallery | Establish the two strides. |
| 151–208 | Across the paving | A low tracking view of the boot contact. |
| 209–286 | The canal | The tip of the beak touches the water at 221. |
| 287–356 | The last stone | Ama checks whether Oru will jump. |
| 357–445 | The missing span | The last toes leave at 372 and 401. The heels land at 419 and 433. |
| 446–504 | Light underfoot | The glowing treads advance. |
| 505–584 | Upstream | The camera takes their backs in the spray. |
| 585–667 | Above the mist | They look up and share a smile. |
| 668–750 | Where the river climbs | They follow the bird to the moon gate. |

## Render the film

Set up a Python environment. The camera in the main movie is 3840 × 2160. The seven PNG levels for OpenToonz are 1920 × 1080 at 120 dpi. Use `--width 1280 --levels 0` on the movie command for a smaller picture without native levels. The following steps use the full sizes.

```sh
python3 -m venv .venv
. .venv/bin/activate
python3 -m pip install -r requirements.txt
d=examples/life/passage
mkdir Film
node --import tsx "$d/check.mts" Film/Contacts.json
node --import tsx "$d/sound.mts" > Film/Cues.json
python3 "$d/foley.py" Film/Cues.json Film/Passage.wav
python3 "$d/movie.py" Film/Performance --jobs 3
python3 "$d/finish.py" Film/Performance/Picture.mp4 Film/Passage.wav "Film/Where the River Climbs 4K.mp4" --report Film/Master.json
python3 "$d/finish.py" "Film/Where the River Climbs 4K.mp4" "Film/Where the River Climbs 4K.mp4" "Film/Where the River Climbs.mp4" --hd --report Film/HD.json
mv Film/Performance/OpenToonz Film/OpenToonz
python3 "$d/xsheet.py" Film/OpenToonz native Film/Passage.wav
```

Open `Film/OpenToonz/scenes/Where the River Climbs.tnz` in OpenToonz. Keep its project folder intact. The project also includes a study of 106 held poses and a separate exposure test. The PNG levels let you revise a drawing or a hold. Use the vector source for changes to shape, camera, motion or ink.

Use `--resume` on an interrupted movie only with the same source, sizes and settings. The encoder checks each finished clip. Keep the records and vector archives with the clips. To restore one frame from its exact archived drawing, use the gallery command below with the row number after a new destination.

## Revise the jump

A take file uses the format `six-passage/v1`. The orbit range is −14 to 14 degrees. The elevation range is −8 to 9 degrees. The bird can bank up to 21 degrees either way. The swing factor accepts 0.66 through 1.13. The high-angle trial changes all four. The orbit and elevation affect only 357 through 445. The bank and swing ease in and out over a wider interval within 341 through 460.

```sh
node --import tsx "$d/plan.mts" alternate Film/Performance/Take.json
python3 "$d/movie.py" Film/Revisions --jobs 3 --base Film/Performance --take alternate
python3 "$d/finish.py" Film/Revisions/Picture.mp4 "Film/Where the River Climbs 4K.mp4" "Film/Second Take.mp4" --hd --report Film/Second.json
python3 "$d/retake.py" Film/Performance Film/Revisions "Film/Second Take/OpenToonz" native --project Film/OpenToonz
```

The revised movie copies unchanged compressed sections. Its drawing records contain only the selected rows. The project writer copies the first project, checks the original drawings and replaces only the changed PNGs. A conflicting artist edit stops the copy. The scene files, exposure edits and original sound stay intact.

## Build the local viewer

```sh
node --import tsx "$d/gallery.mts" Film/Performance "Film/Selected frames"
python3 "$d/pictures.py" Film
node --import tsx "$d/build.mts" Film Film/Studio.html
```

Open `Studio.html` locally. Use **Watch** to play, seek or trace the motion. Use **Compare** for the same exposure in both takes. Use **Draw** to make a new still or export a take. Apply an exported take to the movie with `--take path/to/file.json`. The small viewer links to the packaged study movie and source archive if you put them alongside your rebuild in the same locations.

## Check the native render

Use OpenToonz to render each 750-row scene as a PNG sequence at 1920 × 1080. Use names from `frame.0001.png` through `frame.0750.png`. The following checks use the original scene and key-pose scene.

```sh
python3 "$d/native_check.py" Film/OpenToonz Native Film/Native.json
python3 "$d/native_check.py" Film/OpenToonz Held Film/Held.json --sheet Keys
python3 "$d/keys.py" Held "Film/Where the River Climbs.mp4" "Film/Studies/Key poses.mp4" Film/Keys.json
```

See `reference/travel.md` for the construction method. The scoped patch in this package targets the SVG Agent working tree used for Chapter IV. You can build the supplied source directly without applying it.
