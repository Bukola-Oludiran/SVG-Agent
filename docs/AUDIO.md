# Soundtracks and cues

Use local PCM16 WAV stems with an SVG-Agent Film v1 project. The film stores each unique file once, along with its SHA-256 hash and usage terms. No network requests or external audio files are needed to play the packaged film.

## Recreate the passage

Start with the 16-second [particle film](PARTICLES.md) at 24 fps with shot ID `passage`. The example splits the existing score for *The Wandering Bell* into music and whale call, wind, and bell. To recreate these files you need Python, NumPy and SciPy. Use a new directory for each command output.

```sh
mkdir stems
cp examples/audio/passage.json stems/
(cd stems && python3 ../examples/audio/stems.py)
npm run film -- sound passage/film.project.json scored stems/passage.json
npm run film -- inspect scored/film.project.json
npm run film -- package scored/film.project.json player
npm run film -- render scored/film.project.json movie
```

Open `player/film.html` with `player.js` beside it. Select **Play** to enable sound. Select a named cue to pause and jump to that frame. Set speed to 0.5× to check the bell swing. Pitch follows playback speed. Paused scrubbing moves the playhead silently. Press Play to hear the new position.

Open **Mix soundtrack**. Change the gain, stereo balance or mute for a clip. Select **Apply mix**. The player pauses at the same time. **Download film** saves the applied settings. **Mute playback** and **Speed** only affect the current view.

## Recipe

Use [passage.json](../examples/audio/passage.json) as a template. All timing fields use integer video frames. The mixer rounds absolute positions to the nearest sample. It uses the film frame rate for each conversion.

| Field | Meaning |
| --- | --- |
| version, sampleRate | Version 1. Choose 44100 or 48000 Hz. All sources must use this rate. |
| sources | Give each source an ID, a WAV file relative to the recipe and nonempty usage terms. Files must stay inside the recipe folder. Duplicate content shares the same media hash. |
| cues | Each cue needs a unique ID and a frame. Omit shot for a film-relative cue. Supply a shot ID to measure from that shot's start. |
| followAction | For a shot with a declared performance, shift this cue with an action hold when the event falls after the hold point. |
| clips | Each clip has a unique ID, source ID and cue ID. Multiple clips can use one source. |
| offsetFrames | Signed offset from the resolved cue to the clip start. The start must stay inside the film. |
| trimStart, trimEnd | Source frame range. The start is inclusive and the end is exclusive. Defaults to the full file. |
| gain, pan, mute | Linear gain from 0 to 4. Stereo balance from −1 to 1 attenuates the opposite channel. Center preserves stereo. Mono plays on both channels. |
| fadeIn, fadeOut | Linear fade lengths. Fades apply to the audible range after trimming and cuts. |
| stopAtCut | A true value ends the clip at the next cut after its start. By default a sound can continue across cuts. All clips end by the film endpoint. |

The example bell file starts with silence. It starts playback one frame before the first bell cue and skips the first seven source frames. This keeps the attack at its original subframe position. The other bell cue labels mark events in that same continuous stem. To move one strike independently, put that strike in its own clip.

The mixer accepts mono and stereo PCM16 WAV. Limits are 64 MiB of unique WAV data, 64 sources, 256 clips, 1024 cues, ten minutes of film and one hour of combined clip lengths. Missing files, hash mismatches, invalid times and unknown IDs fail validation. The mixer clamps overloads and reports the number of clipped channel samples. Reduce the gain if that count exceeds zero.

## Align a performance

Use `align` to delay an event to a fixed cue. Give the shot ID, a baked key frame for the hold, the original shot-local event frame and the target cue ID. A performance must already declare its linked tracks. The target must fall in the same shot at or after the original event. This command replaces the existing hold.

```sh
node --import tsx scripts/audio-check.mts trial
npm run film -- align trial/sound/film.project.json edited.json answer 0 12 target
npm run film -- inspect edited.json
npm run film -- hold edited.json restored.json answer 0 0
```

In this trial, shot `answer` starts at film frame 708. The event starts at local frame 12. The fixed target is film frame 726. The six-frame hold moves the event and its linked cue to local frame 18. Removing the hold restores frame 12. Changing the length of an earlier shot moves all later shot-relative cues. Film-relative cues stay fixed.

## Playback and export

- `createFilm` starts paused. Programmatic playback is silent until a user gesture calls `await player.enableAudio(true)`. Use `player.enableAudio(false)` for mute and `player.setPlaybackRate(0.5)` for half speed. Web Audio supplies elapsed time while audible. A seek stops the old source and resumes from the requested offset when playing. Pausing, hiding the film and enabling reduced motion stop the source.
- Sound, package and render outputs contain `sound.json`, `audio/<sha256>.wav`, `mix.wav` and `audio-report.json`. The normalized recipe retains the usage terms. Edit it and run the sound command again to replace the film's mix.
- Rendering needs Chromium, FFmpeg and ffprobe. The MP4 contains H.264 video and stereo AAC. Silent projects keep their video-only export. PNG, compatible Film v1 and individual Motion Studio exports omit audio.
- HyperFrames controls picture seeks. Put the exported `mix.wav` on its audio timeline at the same start as the SVG clip. The adapter does not start a second audio clock.

## Check the timing

The trial command renders 60 seconds at 24 fps and checks 20 browser seeks. It decodes the exported AAC to PCM, locates a bell attack and two impulses, and fails if any onset differs by one frame or more. It also renders a short silent film. Inspect `trial/checks.json` for the measured errors and `trial/render/manifest.json` for stream details.
