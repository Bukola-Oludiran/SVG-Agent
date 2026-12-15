# M56 · The Night Shift — Leave It On

A five-minute original pilot built in SVG-Agent. The final cut contains 92 shots, 7,200 frames at 24 fps and a 48 kHz mono mix. The MP4 has a selectable English caption track. The offline player includes captions and a local screening form. Open it from a local file in Chromium and press Play. The original illustration, animation and music use no external services during playback.

## Production record

The timed [script](../examples/pilot/script.txt) specifies the start second, location, framing, expression, speaker and line. A dash marks an action beat. The next start defines the end of a shot. The five picture reels retain the original motion offsets. The full film embeds the mix. The reel projects omit sound to keep picture edits small.

| Time | Reel | Staging |
| --- | --- | --- |
| 0:00–1:00 | The clock | Establish Gull Rock, the control room and the cylinder. Start credits after the opening exchange. |
| 1:00–2:00 | The spare | Move between the ferry, the control room and the service horn. Keep the main beacon dark after the failure. |
| 2:00–2:59 | Nine | Sustain the argument. Use the wax insert and the dim hallway as reaction shots. |
| 2:59–3:59 | The light | Return to the hallway. Hold the cylinder against Nell's paw while she records. Start the climb. |
| 3:59–5:00 | Four | Follow Bix in the wind. Land in the horn socket. Return to the ferry and the control room. End on the island. |

### Character and location rules

- Nell faces screen right. Keep the near earpiece on screen left, the cap star above the eyes and the gold scarf behind her shoulder. The open eye, partial lid and closed stroke have separate exposures. Hide the eye interior during closure.
- Bix carries one gold wax cylinder below the screen. Fold the wings in when Nell steadies the recorder. Keep the antenna, eyes and mouth independent. The red pennant in the wind belongs to the storm sequence.
- The console, clock and port stay fixed in the room. The horn cradle overlaps the bottom rim of the cylinder. Close shots share the same parent transforms as wide shots.
- June speaks on the radio. Dad is a recording. Nell and Bix use the stock Kokoro v1.0 int8 presets af_heart and bm_fable. June and Dad use af_kore and am_michael. The [take list](../examples/pilot/timings.json) includes rates, phonemes and timing. All lines are original synthetic speech. No personal voice samples were used.
- The source includes 67 mono PCM16 WAVs at 24 kHz. The filename is the start second. The horn reuses the recording from second 220. The music, surf, rain, mechanical effects and horn are generated in [score.py](../scripts/pilot/score.py). The four stems start at sample zero. Fonts use the repository's Inter and Source Serif 4 outlines.

## Rebuild

Use Bash from the repository root. The tested setup used Node 26, repository dependencies from `npm ci`, Playwright Chromium, FFmpeg with libx264, ffprobe, Python 3 with NumPy 2.2.6 and SciPy 1.18.1. The supplied recordings replace any need for voice inference. Use a new run folder. Allow space for the WAVs, two film projects and the encoded shot cache.

```sh
X=pilot-run
mkdir "$X"
P=scripts/pilot
python3 "$P/score.py" "$X/audio"
node --import tsx "$P/build.mjs" "$X/audio" "$X/edit"
```

Review `storyboard.json` and `first.json` in the edit directory. The picture project runs directly in Film Studio. It uses six reusable projects. The script in `cut.mjs` invokes the native dialogue importer on the exact mixed dialogue samples. The camera and motion tracks remain editable.

The first export command stops after one completed shot. The next command resumes and writes the first-cut frame index. Omit `PILOT_INDEX_ONLY=1` to assemble a silent first-cut MP4 too. Each completed shot has a hash of the source, renderer and encoder settings, a frame digest list and an encoded file digest. Reuse the same cache throughout the test.

```sh
node --import tsx "$P/render.mjs" "$X/edit/first.json" "$X/cache" "$X/stop" 1
PILOT_INDEX_ONLY=1 node --import tsx "$P/render.mjs" "$X/edit/first.json" "$X/cache" "$X/frozen"
```

For this trial, a random selection from authored camera directions was saved and hashed before the first cut. The exact result stayed unread until the first offline package existed. The replay uses the recorded direction. It pushes toward Nell at second 182, then holds. The revision and undo tools check the source hashes. Use fresh folders and leave the first cut intact.

```sh
node --import tsx "$P/revise.mjs" "$X/edit" examples/pilot/direction.json examples/pilot/commitment.txt
node --import tsx "$P/undo.mjs" "$X/edit/revised.json" "$X/edit/change.json" "$X/edit/restored.json"
cmp "$X/edit/first.json" "$X/edit/restored.json"
node --import tsx "$P/render.mjs" "$X/edit/revised.json" "$X/cache" "$X/render"
node --import tsx "$P/verify.mjs" "$X/edit" "$X/audio" "$X/frozen" "$X/render"
node --import tsx "$P/package.mjs" "$X/edit/revised.json" "$X/edit" "$X/audio" "$X/final"
node --import tsx "$P/screen.mjs" "$X/final/screening.html"
```

The pilot renderer supports this episode's SVG groups with document units, origin pivots and ordinary transform and visibility tracks. It uses the engine's Film camera and motion samplers and Chromium's SVG rasterizer. Use the general film exporter for other asset types, meshes, path rigs, particle layers and transitions. Render trusted local sources only.

```sh
ffmpeg -v error -i "$X/render/picture.mp4" -i "$X/audio/mix.wav" -i "$X/audio/captions.srt" -map 0:v -map 1:a -map 2:s -c:v copy -c:a aac -b:a 160k -c:s mov_text -metadata:s:s:0 language=eng -metadata title="The Night Shift · Leave It On" -movflags +faststart "$X/final/Leave-It-On.mp4"
ffprobe -v error -count_frames -show_entries stream=codec_name,width,height,duration,nb_read_frames,r_frame_rate,sample_rate -of json "$X/final/Leave-It-On.mp4"
```

## Review record

The first native raster attempt aborted during a close-up. The complete picture was rendered with Chromium. The first browser check also identified a repeated SVG identifier. Giving the dawn group and gradient separate names preserved all 7,200 sampled SVG frames. A fresh render reproduced all 92 encoded shots. The final revision changed 47 frames in one shot. All 91 other shots matched. Undo restored the first project byte for byte.

The verifier checks the fixed transforms for 336 support frames and 216 docked frames. These checks detect a lost lock. Inspect the contact close-ups as well. The player test opens the file offline, checks captions and playback, compares repeated forward and reverse seeks, and saves local notes.

**Audience review remains open.** Show the screening player before sharing these notes. Ask each viewer to complete the form independently. Keep their answers separate from the export checks. The player saves a JSON file locally and sends nothing. The next creative review should focus on whether the climb reads as a change of height, whether viewers understand the wax constraint and whether the pauses in the control room hold attention.
