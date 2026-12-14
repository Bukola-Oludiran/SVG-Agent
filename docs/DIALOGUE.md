# Dialogue and voice direction · M48

*Just a Box* is a three-shot comedy about Mira and a parcel called Pip. Try a longer line, keep the pause and see when Pip reacts. The scene uses the [M47 face rig](FACIAL-ACTING.md), a separate mouth bank for Pip, two stock speech systems and five original sound effects. All five voice takes and their timing data ship in [the example](../examples/dialogue/voices). Playback needs no model, service or network connection.

## Direct the scene

Run this command from the checkout with npm dependencies installed. Choose a new output directory for each command.

```sh
npm run film -- dialogue demo build/box
```

1. Open `build/box/review.html` in a browser.
2. Press **Play** to enable sound.
3. Select Mira under **Line**.
4. Select **Long** under **Take**.
5. Click **Preview**. The timing table shows the new caption, reaction and cut frames. Play the result.
6. Click **Apply**. The new take moves Pip’s reply from frame 60 to frame 96.
7. Select Pip under **Line**.
8. Preview **Dry**, then **Whisper**. The words and speaker stay the same. The whisper adds 23 frames to the dry reading.
9. Apply the take. Save the session to keep the bank of recordings, timing and facial edits. Export the film and SRT for playback and captions.

**Undo** restores the last applied version in this tab. **Discard** cancels a preview. **Open session** loads an editable `dialogue.json`. The exported `film.json` contains the selected recordings and native tracks. It opens in Film Studio.

| Cut | Mira | Pip | First cut | Reply begins | Return to counter | Total |
| --- | --- | --- | ---: | ---: | ---: | ---: |
| Original | Short | Reply | 53 | 60 | 95 | 135 |
| Longer line | Long | Reply | 89 | 96 | 131 | 171 |
| Directed | Long | Whisper | 89 | 96 | 169 | 209 |

Frames start at zero. The film runs at 24 fps. The original and longer takes use Kokoro. The dry and whispered alternatives use Qwen3-TTS with Rhubarb timing. See [the audition notes](DIALOGUE-AUDITIONS.md) for tools, source links and measurements.

## Edit a mouth or import a recording

Choose a cue in **Mouth cues**. Enter a local frame and shape. Click **Set**, then **Preview**. A cue holds until the next cue. **Remove** deletes the selected change. Keep a cue at frame zero. To change only one drawing for one frame, use the [M47 substitution](FACIAL-ACTING.md) in the source pose. When two lines use the same recording, the editor copies the take before changing the cues for the selected line.

Use **Recording and usage** to add a WAV. Enter the words, recording source and usage terms. Choose **Import take** and preview the result. Use mono or stereo 16-bit PCM at 48 kHz. Each file can contain up to 24 MiB. The existing film mix supports 64 MiB of selected media. Trim long takes to individual lines.

With no alignment file the importer measures loudness. It estimates rest, teeth and opening. It cannot infer consonants or round vowels from loudness alone. Use **Set** to correct the cues. Supply exact timing through the command line when available.

```sh
ffmpeg -n -i recording.flac -ar 48000 -ac 1 -c:a pcm_s16le line.wav
```

Create `voice.json` with the actual speaker, script and terms. Match the speaker ID in the session. This example describes an alternate reading of Mira’s short line.

```json
{
  "id": "alternate",
  "speaker": "Mira",
  "words": "It's just a box.",
  "source": "Local recording, take 2",
  "terms": "Internal rehearsal only"
}
```

```sh
npm run film -- dialogue import build/box/dialogue.json voice.json line.wav build/bank timing.json
npm run film -- dialogue replace build/bank/dialogue.json intro alternate build/alternate 12
```

The last import argument is optional. The importer accepts a Kokoro array of `{start,end,text,phonemes}` rows or Rhubarb JSON with `metadata.duration` and `mouthCues`. Times use seconds relative to the supplied WAV. If you add `cues` to the metadata, those hand-edited frames take precedence. For example, `[{"frame":0,"shape":"rest"},{"frame":3,"shape":"open"},{"frame":7,"shape":"rest"}]`. Valid shapes are `rest`, `seal`, `round`, `open` and `teeth`. The original timing stays in the session. A take can also supply a linear `gain`. Keep the product of take and line gains within 0–4.

## Reproduce the replacement and undo

```sh
npm run film -- dialogue replace build/box/dialogue.json intro long build/long
npm run film -- dialogue undo build/long/dialogue.json build/long/undo.json build/restored
cmp build/box/film.json build/restored/film.json
cmp build/box/mix.wav build/restored/mix.wav
npm run film -- dialogue bake build/box/whisper/dialogue.json build/directed
npm run film -- render build/directed/film.json build/movie --fresh-svg --verify-all
```

The two `cmp` commands should exit successfully without output. `changes.json` compares the affected cues and reactions. `report.json` uses global frame numbers with exclusive ends. `captions.srt` follows those times. The session and film include WAV bytes. Share the film to distribute only the selected recordings. Keep the session private if it contains unused or restricted takes. Rendering uses Playwright Chromium, FFmpeg and FFprobe.

## Author a session

The [dialogue compiler](../src/film/dialogue.ts) accepts version 1, a reference Film v1 project, a bank of `takes` and `lines`. The [scene generator](../scripts/dialogue/demo.mts) is a complete example. Work from the original cut. Each line owns a separate shot at local time zero. Other shots can be silent or contain existing audio. Use separate shots for successive lines. Overlapping dialogue and action holds in a dialogue shot are outside M48.

- `lead` places the WAV after the shot begins. `anchor` is the reference frame immediately after the original line. `pause` gives the number of frames after the new line. The cut is at `lead + take.frames + pause`.
- The compiler reads exact WAV samples and rounds the duration up to a video frame. It retains source terms, the audio hash, timing origin and editable cues. Clip starts and caption times use the same film clock.
- Bind the speaker to one entry in `roles` with a face rig and a pose, or to a `mouth` bank of SVG group IDs for the five shapes. The pose uses the source shot length and holds no speech. Each face uses its active view and expression. `jawFollow` from 0 to 1 adds voice movement within the artist’s remaining jaw travel.
- Use `tailFrom` for the pose keys that follow the line ending. Keep the end of a short blink on the fixed clock. Moving only the reopening key can stretch a blink through an entire sentence.
- Each reaction identifies an actor, native track ID and first source frame to move. `cameraFrom` links a camera move in the same way. The compiler shifts these keys by the change in line end. It keeps unrelated tracks and drawing data intact. Shot-relative effects move with their shot. Existing absolute cues stay at their original time.
- Give a shorter take enough space for the fixed keys and the reaction. A key collision or a reaction beyond the cut stops compilation. Adjust the timing in the source session before retrying.

The [voice importer](../src/film/voice.ts) and dialogue compiler run in Node and the browser. `replaceLine` returns the revised session, film, captions, report, changes and an undo receipt. `undoDialogue` checks the revision before restoring the previous take and pause. The scene can be rebuilt offline from the stored recordings. See [Kokoro generation](../examples/dialogue/voices/notes.md) to regenerate the source speech.
