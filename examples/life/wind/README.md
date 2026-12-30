# The First Tick

A Song for Six · Phase 3 · Ama winds the observatory clock

This performance uses the fitted Ama figure, the unified head and the key from the handoff. SVG Agent constructs each drawing from a pose in three dimensions. The actor, key, clock, stool and work surface use the same set coordinates. The eight camera cuts do not change the pose.

## Draw or check a pose

Run these commands at the SVG Agent checkout root. Use an unused output directory. A still includes the SVG, the PNG, the pose and a contact report.

```sh
node --import tsx cli.ts construct winding clock --frame 334 --width 3840 --out Wind
node --import tsx cli.ts construct winding clock --frame 104 --shot study --azimuth -3 --elevation 5 --out Step
node --import tsx cli.ts construct winding clock --frame 240 --shot grip --azimuth 166 --elevation 18 --out Thumb
node --import tsx cli.ts construct winding clock --frame 334 --pass structure --check --json
node --import tsx cli.ts construct winding clock --source Wind/source.json --resistance 0 --out Easy
```

The source kit has a shorter entry point. It accepts a JSON pose saved in Studio. You can also use it in a full checkout.

```sh
node --import tsx examples/life/wind/pose.mts Wind/source.json check
node --import tsx examples/life/wind/pose.mts Wind/source.json Revision 3840
```

| Control | Use |
| --- | --- |
| `--frame` | Select frame 1 to 540. Fractional values give in-between poses. |
| `--quality` | Use `detailed` for delivery. Use `standard` to preview. |
| `--shot` | Select `film`, `wide`, `hands`, `study` or `grip`. The fixed lock camera covers frames 190 to 404. |
| `--azimuth` and `--elevation` | Rotate `study` or `grip`. Both omit the clock and show the full length of the key. |
| `--pass` | Use `color`, `flat`, `lines`, `ink`, `shadows`, `form`, `structure` or `silhouette`. The actor receives the selected pass. The mechanism stays in color. |
| `--resistance` | Scale the working effort from 0 to 1.1. This changes the body, expression and hand pressure during a stroke. The ratchet and key stay in time. |
| `--source` | Use a saved pose instead of a frame number. The schema in `recipe.mts` validates the edit. |

An edit may change the root offset in head heights, the ribs or neck in degrees, or the expression. Work with small offsets. The planted hand and standing feet keep their set marks. The drawing command rejects a pose that fails its contact checks. For choreography, edit the set marks, steps, contacts and curves in `score.mts`.

## Read the action

| Frames | Action |
| --- | --- |
| 1–36 | The left hand supports the shaft. The right hand closes on the bow. |
| 37–150 | The chest moves over the boots. Seat support ends at 55. The left heel lands at 109. The right heel lands at 137. |
| 151–195 | The left hand opens. Its five contacts settle on the ledge at 179. |
| 196–274 | The bit enters at 205. The socket takes the full weight at 223. The first stroke runs from 232 to 260. |
| 275–363 | The second stroke runs from 283 to 305. The third runs from 327 to 353. The drum holds its position on the returns. |
| 364–394 | The hands of the clock reach six. Ama starts to withdraw the key. |
| 395–472 | The key clears the lock. The mechanical bird unfolds on its hinged arm. |
| 473–540 | The camera opens to the room. The pendulum continues to swing. |

Read `src/construction/winding` for the grip, support, boot pivots, socket, balance, one-way drive and checks. The geometry uses head heights. The pressure shares, center of mass and torque are animation estimates. The deep check tests selected surfaces, the boot pivots, the barrel, the shelf and the linkage. It does not cover every cloth fold or hair strand. Review both faces of the grip and the silhouette at a useful size.

## Print the movement sheet and inspect the action

Run `node --expose-gc --import tsx examples/life/wind/study.mts Prints 3840` to create the seven-view movement sheet. The labels use Georgia, Menlo and Arial. The camera views are independent of the movie edit.

Run `node --import tsx examples/life/wind/check.mts --deep --samples 2 --out inspection.json`. The scan checks 540 drawings and 539 in-between poses. Use `--resistance 0` and `--resistance 1.1` for the two ends of the control.

## Render the film

Use Node with tsx, Python 3.11 or newer with NumPy and SciPy, FFmpeg with libx264 and ffprobe. Use a new working directory with enough free space. The level export adds four PNGs per drawing. Its size grows with the camera resolution.

```sh
shot=examples/life/wind
python3 "$shot/movie.py" Picture --width 3840
node --import tsx "$shot/sound.mts" > Picture/Foley.json
python3 "$shot/foley.py" Picture/Foley.json Picture/Clockwork.wav
python3 "$shot/finish.py" "Picture/The First Tick.mp4" Picture/Clockwork.wav "The First Tick 4K.mp4" --report Master.json
python3 "$shot/finish.py" "The First Tick 4K.mp4" "The First Tick 4K.mp4" "The First Tick.mp4" --hd --report HD.json
```

The first file in `Picture` has no audio. The two final copies use the same AAC stream. The sound plan uses the contact times, all 18 ratchet crossings, the latch, the ticks and the bird. The mechanical effects are original. The film has no score.

Add `--resume` to the movie command after an interruption. Use a new directory after a source change. Each completed clip is checked before assembly. For a silent insert at half speed, use `python3 "$shot/movie.py" Hands --shot hands --first 194 --last 399 --slow --width 1920`. This redraws the in-between poses.

## See the key in one continuous shot

Run `python3 examples/life/wind/close-up.py Detail` in a new output folder. The camera moves around the socket through all three quarter turns. The renderer samples film times 194 to 403.5 at half-frame intervals. It redraws 420 exposures and rebuilds the original effects on that time scale. The metal impacts retain their pitch. Expect a 14-second film in `Detail/Three Turns.mp4`. Use `--width 1280` for a smaller print.

The references in `Detail/Close-up.jsonl.gz` include the projected grip points, elbow centers, camera angles, key angle and drum angle. The code uses the original pose and spring. It shifts the camera to keep the keyhole and the grip in the frame.

## OpenToonz

The second argument of `levels.py` is the directory that contains the OpenToonz AI module `acting.py`. In the source kit this directory is `native`. Each run writes a separate project. The PNG levels contain the workshop, clock, Ama with the key, and foreground light. Set the project in OpenToonz before opening the scene. Keep its inputs and scene directories together.

```sh
python3 examples/life/wind/levels.py Project native --width 1920 --sound
python3 examples/life/wind/levels.py Timing native --width 640 --key-poses --sound
```

The first command redraws all 540 exposures. The second holds 49 selected drawings over the same 18 seconds. Both use 30 fps.

For a smaller project, use `python3 examples/life/wind/levels.py Compact native --width 512 --indexed --sound`. This keeps all 540 frames on all four levels. The proxy uses a palette of 256 RGBA colors per level. Large gradients may show bands. Remove `--indexed` for full color. This setting never affects the MP4 masters. The supplied palettes are fixed across the sequence. To calibrate new palettes for a different design, use `palette.py` on the full-color study inputs with NumPy, SciPy and Pillow.

To verify an unmodified take, add `--match Evidence/Frames.jsonl.gz` with the location of the supplied record. Use `--resume` to continue a partial export. Use `--width 3840` for full-resolution levels on a volume with several gigabytes free.

## Build the offline viewer

To include the continuous shot, place `Three Turns.mp4` beside the new viewer before you build it. Place the finished movies, `Art/Winding.png`, `Art/Winding.svg`, `Art/Movement.png` and `Read me.md` beside the new viewer. Run the commands from that folder with the correct path to `shot`.

```sh
python3 "$shot/thumbs.py" "The First Tick.mp4" Studio
node --import tsx "$shot/timeline.mts" Studio/Timeline.json
node --import tsx "$shot/build.mts" Studio/Timeline.json Studio.html
```

Open `Studio.html` locally. It embeds the renderer and the measurements. The film and thumbnails stay beside it. You can add `4k` as the last argument of `build.mts` to select the 4K film for playback. Select **Key close-up** to see the three turns. Use the arrow keys to move one close-up drawing. Select **Find in film** to return to the nearest whole frame in the main film.
