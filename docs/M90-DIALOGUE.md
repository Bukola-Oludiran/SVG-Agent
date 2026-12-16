# M90 · Waterfront Property

Junior asks a traffic hawker if he sells houses. The hawker has an answer ready. Watch his eyes during the call and the pause before the suit appears.

## Rehearse the exchange

Run the command from the repository root. Choose a new output directory for each build.

```sh
node --import tsx scripts/film-agent.mts dialogue rehearse build-call
```

1. Open `build-call/review.html` offline.
2. Select **Silent blocking** to watch the thought, glance, blink and posture without the voices or speech shapes. The shot clock stays the same.
3. Try frames **19**, **25** and **31**. Use **−1** and **+1** to inspect the lids. **Fixed stare** removes the change of target. The preferred pose and range are suggestions.
4. Select the long call. Choose **Preview**. Check the frame changes and play the scene with sound.
5. Select **Apply** to accept the preview. **Discard** returns to the current edit. **Undo** recalls the previous accepted plan. **Restore** recalls the plan embedded in this page.
6. Select **Save cues**. Reopen the downloaded JSON with **Open cues**. Apply the preview after inspection.
7. Rebuild the film, captions and audio from that file.

```sh
node --import tsx scripts/film-agent.mts dialogue rehearse build-revised acting.json
```

The default build includes the second version under `long/`. Each folder contains `scene.film.json`, `silent.film.json`, `acting.json`, `report.json`, `captions.srt`, `mix.wav`, `voices-room.wav` and `music-effects.wav`. The saved plan references the repository fixture and includes any imported recordings. Treat it as audio when sharing. Undo history stays in the open page.

## What moves

Frames start at zero. Speech ends and cuts are exclusive. The table uses film frames at 24 fps.

| Cue | Short | Long |
| --- | ---: | ---: |
| Junior finds the hawker | 6 | 6 |
| Hand up | 12 | 12 |
| Call starts | 16 | 16 |
| Hawker notices | 18 | 18 |
| Lids fully closed | 22–24 | 22–24 |
| Hawker looks toward Junior | 25 | 25 |
| Call ends | 49 | 98 |
| Rustle | 52 | 101 |
| Breath peaks | 56 | 105 |
| Last camera key in first shot | 61 | 110 |
| Cut to suit | 63 | 112 |
| Answer starts | 70 | 119 |
| Film ends | 128 | 177 |

The extra 49 frames extend listening time. The 14-frame pause stays intact. Protect the cut before switching takes to see the conflict. The editor also rejects overlapping corrections, crossed keys, off-shot blinks and missing drawings.

The original gaze at 25 and the early gaze at 19 differ on frames 19–21. Closed lids hide frames 22–24. Delaying the gaze to 31 changes all six frames from 25 through 30. The editor compares bounded pupil positions and lid states. This calculation does not model arbitrary foreground occlusion. The Chromium regression rasterizes the player's SVG at three times drawing scale. It compares the early and original looks and removes both globe stacks on each character as a control. The frames must match at closure and differ with open eyes.

## Edit the performance

Use **Acting cues & mouth corrections**. Preview a track before applying it. Each track starts on the local shot clock. Use `{"end": 3}` for three frames after speech. The separate thought track records direction. It never forces a pose. The look target uses horizontal and vertical offsets from each eye centre. Each eye has its own elliptical travel limits in the front and turned poses. The turn is a small translation of the feature group inside this cutout drawing. Larger rotations need new artwork. The jaw moves the mouth group. The breath uses posture.

`src/characters/listening.ts` reuses the eyelid planner and validated open, half and closed drawings. The closed pose contains only a seam. The original pupils sit inside clipped interiors. M48 controls a single discrete speech bank. The five shapes are `rest`, `seal`, `teeth`, `open` and `round`. The fixture maps them to the actor's closed, small, teeth, wide and oh drawings. The other expressions are off. The cast, costume switch, wave and shot anchors live under `scripts/dialogue/`. The editor is specific to this exchange. The listening compiler and speech edits can be reused on other drawings with matching bindings.

## Change a recording

Use **Import a voice take** or the command below. Supply a new ID and a 48 kHz mono or stereo PCM16 WAV. The speaker must match the cast. The example uses hand-entered cues in take frames. The existing blocking needs enough time for the wave and the listener. Adjust the local keys for unusually short lines.

```json
{
  "id": "pickup",
  "speaker": "Junior",
  "words": "Do you sell houses?",
  "language": "en",
  "source": "Local recording",
  "terms": "Internal rehearsal",
  "cues": [
    { "frame": 0, "shape": "rest" },
    { "frame": 2, "shape": "round" },
    { "frame": 7, "shape": "teeth" },
    { "frame": 12, "shape": "open" },
    { "frame": 17, "shape": "round" },
    { "frame": 20, "shape": "teeth" },
    { "frame": 24, "shape": "rest" }
  ]
}
```

```sh
node --import tsx scripts/film-agent.mts dialogue rehearse build-pickup build-call/acting.json pickup.json pickup.wav
```

Omit cues for amplitude timing or provide an M48 `timing` object. The take carries the source, language, transcript, terms and timing method. Model-specific token timing stays in the voice import path. The original `dialogue import`, `replace` and `undo` commands still operate on M48 sessions.

### Manual corrections

The [cue plan](../examples/performance/phase-7/call/acting.json) and each report list all 20 hand adjustments. Ranges below include the first frame and exclude the end.

| Take | Corrected intervals |
| --- | --- |
| Short | 1–4 open, 6–10 round, 16–21 open, 21–23 round, 25–28 open, 31–33 rest |
| Long | 2–8 open, 12–14 seal, 22–24 seal, 40–43 open, 54–59 round, 66–70 open, 74–78 open, 81–82 rest |
| Answer | 1–4 open, 6–12 round, 14–16 rest, 22–25 seal, 25–27 open, 35–36 rest |

These edits hold vowels and close the lips on *been*, *bridge* and *budget*. They leave the imported token times intact. Accents use take-local horizontal head keys.

### Sources and limits

The set and characters come from the original *Waterfront Property* project. The new eye drawings, turn, cue tracks, mouth corrections and sound effects belong to this rehearsal. The English recordings use the local [Kokoro-82M](https://huggingface.co/hexgrad/Kokoro-82M) v1 int8 setup from M48. Junior uses `am_puck` at 0.94. The hawker uses `am_fenrir` at 0.92. The WAVs and token intervals ship with the fixture. No speech model is needed for playback.

The clean stem uses only procedural sound. A one-frame reflection follows each dry recording on the voice stem. Replacing the recording with an equal-length pulse leaves the clean WAV byte-identical. An arbitrary pre-mixed soundtrack cannot be separated by this method.

The separate Nigerian Pidgin study uses hand-entered mouth cues and the earlier noncommercial recordings. Its metadata accompanies that export. A fluent speaker still needs to review phrasing, stress and pronunciation. The English guide voice for Junior is not a Nigerian accent evaluation.
