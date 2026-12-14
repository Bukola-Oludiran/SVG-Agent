# The Wandering Bell II

This 60-second example uses six SVG-Agent shots, 24 frames per second and 1920 × 1080 output. It uses the original valley drawing from The Wandering Bell with the two lighting passes from The Chime Above the Clouds. It adds two independently timed cranes, a passing lantern, cloud cover and an original score. The whale uses overlapping rigid segments at the tail and fins. The temple and saddle travel with the torso.

## Rebuild the film

Install the checkout dependencies, Playwright Chromium, FFmpeg with ffprobe and Python 3 with NumPy and SciPy. Run each command from the checkout. Use new output directories.

```sh
python3 examples/bell-ii/produce.py picture
python3 examples/bell-ii/music.py score
npm run film -- sound picture/picture.json master score/sound.json
npm run film -- validate master/film.project.json
npm run film -- package master/film.project.json player
node --import tsx scripts/bell-ii.mts master/film.project.json checks
npm run film -- render master/film.project.json movie
python3 examples/bell-ii/verify.py master/film.project.json checks movie
```

Open `player/film.html` beside `player.js`. Press **Play** to enable audio. Use a cue to seek. Open **Mix soundtrack** to edit music, bell or wind. Save a new film before you repeat the checks. The verifier reads all source PNGs, compares project hashes, checks the encoder report and decodes both streams. Keep the render directory intact until verification finishes.

## Direct a revision

| Seconds | Shot | Review focus |
| --- | --- | --- |
| 0–8 | resonance | The bell reaches its first peak at frame 24. |
| 8–18 | departure | Follow the crane behind the lantern. |
| 18–30 | awakening | The blink leads into the full silhouette. |
| 30–43 | crossing | The amber-crowned crane overtakes the red crown. |
| 43–54 | moonwake | The lighting changes inside the cloud. |
| 54–60 | echo | Let the bell ring over the final pullback. |

At the 54-second cut, Echo continues all five emitters from Moonwake. Its first frame samples particle frame 264. The [particle clock](PARTICLES.md) is independent of the camera. The final fade runs from local frame 102 to 143. The checker compares the last shot against an uninterrupted simulation and checks the fade. Inspect frames 1295 and 1296 together after any change to the night shots.

Edit the framing in `boards.json`. Each row specifies the shot ID, start in seconds, direction and camera poses. A pose contains local seconds, center X, center Y and scale. The final pose defines the duration. The cuts have no overlap. Camera coordinates increase downward. Positive motion Y moves up.

The two SVGZ files are gzip-compressed editable SVG drawings. The builder keeps the original IDs for the carrier and replaces the earlier flock. The file `valley.json` holds parallax distances, hanging ornaments and particles. The project uses a continuous motion clock across cuts. The exported Studio project for each shot starts at time zero on this clock. Seek to the shot start in the table to inspect the intended action. The film owns camera and particle settings.

Keep `sockets.json` independent of the animation you test. Each entry names the parent and a rest point in document coordinates. The checker converts these to the local coordinates of the crane or normalized whale artwork. It measures 46 anchor pairs on every frame with a 0.25-pixel tolerance. A gap fails the check. The report includes three image packets and a Studio project per shot. Inspect contours, edge clipping and the two frames at every cut separately. Anchor agreement alone cannot confirm a convincing silhouette. The cranes are airborne. This example has no planted-foot or handoff constraint.

## Run a blind screening

Copy `examples/bell-ii/review.html` to an empty directory. For a single screening put the one-minute film beside it as `c.mp4`. For a matched comparison put the original and reconstructed 16-second films beside it as `a.mp4` and `b.mp4`. Open the page with `#pair` at the end of its address for the comparison. The offline form randomizes the pair and records both first impressions before it asks about the carrier. Use a separate group for the one-minute film to avoid disclosure.

Collect at least three independent ballots for each study. Keep the key separate. Record the playback order and missing responses. Use first exposure for an unprompted reveal time. Score approval separately for each clip. The form sends nothing. A coordinator must collect the exported files.

Keep the [ten-brief trial](TRIAL.md) and the timed reconstruction separate from audience approval. A release decision needs matched active labor measurements, independent reviews and a new operator who can edit, play, verify, export and recover a two-shot project. A clean render or an unattended script time cannot establish those results.
