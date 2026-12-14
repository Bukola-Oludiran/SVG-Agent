# Facial acting · M47

One line, three readings. Mira asks “You brought it back?” in four seconds. All three takes use the same head motion, two changes of view and the same word timing. Each take has its own gaze, eyelids, brows, cheeks, jaw and mouth. The line is silent. An artist timed the mouth cues by hand.

## Watch before reading the labels

Run from the checkout with dependencies installed. Use new output directories.

```sh
node --import tsx scripts/face/build.mts demo build/face
```

1. Open `build/face/review.html` offline.
2. Play each take in the shuffled order.
3. Describe what Mira feels in your own words. Note what changed your impression.
4. Compare your notes with the labels after the third take. You can replay each take.
5. Download the review JSON to keep the notes. Closing the tab clears unsaved notes.

Ask each viewer to start a fresh session before showing the comparison. Preserve their original descriptions. A skip leaves unanswered notes empty. An automated check cannot tell you if viewers understood the acting.

## Edit a take

Run `npm run studio`. The paths below are relative to `build/face`.

1. Open `turn.project.json` in Motion Studio. This project already contains the head turn.
2. Expand **Facial acting**.
3. Select **Load face rig** and choose `mira.face-rig.json`.
4. Select **Load facial take** and choose `suspicion.take.json`.
5. Select the key at frame 61. Increase **Strength** to 1.6.
6. Expand **Fine controls**. Set **Gaze X** to −0.5. A blank field uses the expression preset.
7. Select **Preview take**. Scrub across frames 73 and 74. The face changes view while Mira keeps her expression.
8. Expand **One-frame mouth**. Enter frame 65 or use **Use playhead**.
9. Choose **Frown** from the drawings for that view.
10. Select **Preview take**. Check frames 64, 65 and 66. Only frame 65 should use the replacement.
11. Select **Save facial take** to keep the editable keys and replacement.
12. Select **Apply take**. Save the project to keep the compiled Motion v1 tracks. One Undo restores the turn and the editable take.

To replace the line or revise the acting in a new session, open `turn.project.json` again and load the saved take. The compiler rejects a second bake on controls that already have motion. Keep `source.project.json`, `mira.model.json` and `mira.turn.json` to change the underlying [turn](MODEL-SHEETS.md). This model includes the new facial artwork. The original M46 drawing has a different fingerprint.

## Compile and verify

```sh
node --import tsx scripts/face/build.mts inspect build/face/turn.project.json build/face/mira.face-rig.json
node --import tsx scripts/face/build.mts bake build/face/turn.project.json build/face/mira.face-rig.json build/face/relief.take.json build/revision
node --import tsx scripts/face/verify-eyes.mts build/eyes
node --import tsx scripts/film-agent.mts render build/face/film.json build/comparison --fresh-svg --verify-all
```

The bake writes a normalized take, a Studio project, motion tracks and a report. The report lists the selected view, control values, speech cue, mouth drawing and override flag for every frame. `film.json` is a side-by-side comparison of the three original takes. A separate bake leaves that comparison intact. To regenerate it with new acting, update [the shared example](../examples/face/line.json) and run the demo again.

The eye check uses Playwright Chromium. It compares open, half-closed, closed and two wink poses across eight views. It hides pupils and interiors separately to check that hidden eyes contribute no pixels. It checks gaze direction, residual whites, reverse seeks and all rear views against M46. Inspect `eyes.png` and `eyes.json`. The comparison render also requires FFmpeg and FFprobe. For SVG artwork, `--fresh-svg` clears cached paint by reattaching each SVG root at its existing position before each screenshot. `--verify-all` compares every captured frame to a reverse seek instead of sampling up to 12. Both options cost extra render time. Both use exact PNG hashes.

## Authoring rules

A face rig binds a model and costume to the exact SVG used by an M46 turn. Use one view group per angle. Each visible face has a jaw, a mouth with interchangeable drawings and one socket per visible eye. Each socket holds a stack of [M37.1 eyelid drawings](ACTING.md). Every open drawing clips the eye interior. The final drawing has only lid paths. A profile has one eye. The three rear angles have no face controls.

Use `parseFaceRig`, `inspectFaceRig`, `parseFaceTake` and `bakeFace` from [the face compiler](../src/characters/face.ts). The [Mira drawing](../scripts/face/art.mts) shows the group structure, pivot coordinates and per-view limits. Keep the lid and mouth alternatives in separate groups. Place brows, cheeks, jaw and mouth under the head as independent controls. Use document units for pupil, brow, cheek and mouth translations. Use document coordinates for jaw and mouth pivots. The compiler reads the turn exposures at each sample and requires one active view.

| Take field | Meaning |
| --- | --- |
| `keys` | Start at frame 0. Use increasing frame numbers below `frames`. Choose `neutral`, `suspicion`, `relief` or `disbelief`. |
| `strength` | From 0 to 2. Zero gives the neutral pose. Values above 1 exaggerate the pose up to the view limits. |
| `controls` | Optional absolute values at that key. Blank controls use the preset. Left and right belong to the character. |
| `ease` | The outgoing interval uses `sine.inOut` by default. Use `linear` or `hold` for a different transition. |
| `speech` | Hold `rest`, `seal`, `round`, `open` or `teeth` until the next cue. Rest and open drawings depend on the expression. |
| `edits` | Each entry names one frame and one mouth drawing. The underlying speech cue resumes on the next frame. |

`lidL`, `lidR` and `jaw` range from 0 to 1. A lid at 1 is closed. All other controls range from −1 to 1. Positive `gazeX` moves right on the screen. Positive `gazeY`, `browL`, `browR`, `cheekL` and `cheekR` move up. Positive `tiltL` and `tiltR` raise the inner brow. Positive `stretch` widens the mouth. The jaw moves independently of speech. Changing a drawing leaves the jaw curve intact.

Use [Dialogue and voice direction](DIALOGUE.md) to link voice takes to these poses. The [Phase 4 roadmap](PHASE-4.md) assigns continuous turns to M50.
