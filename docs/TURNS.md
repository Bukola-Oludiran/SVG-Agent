# Speaking turns · M50

In *Orbital Post · Just a Box*, Mira carries a parcel across the depot. She turns toward Sol while she says “It definitely can’t hear us.” The passenger replies. The shot uses the [M49.1 stage](SPATIAL.md), two original [M48 voice takes](../examples/dialogue/voices/notes.md) and an editable [turn plan](../src/characters/turn.ts).

## Watch and revise

Use a checkout with dependencies installed. Use new output directories. The editor works offline. Rendering requires Chromium and FFmpeg.

```sh
npm run film -- turn demo box
npm run film -- render box/film.json screening --fresh-svg --verify-all
npm run film -- package box/film.json player
```

Open `screening/whisper.mp4` for the finished film. Keep `player/film.html` with its files for offline playback. To edit, open `box/review.html` in a browser.

1. Select **Turn**. Play the word “definitely” with sound.
2. Select **Profile** to see the drawing at frame 122. Step in either direction. The radio stays on Mira’s right ear. The far eye disappears behind the bridge of her nose. At frame 124 she looks slightly past profile.
3. Select **Head** and keyframe 126. Change the frame to 125 and yaw to 103°. Select **Apply change**.
4. Play from **Turn** again. The head now leads the shoulder turn by another frame. Both voice clips keep their original timing.
5. Select **Save turn** for the editable plan. Select **Save film** for the full Film Studio document with sound. Changes take effect when applied. The editor retains the last valid version if an edit fails.
6. Use **Reset** to restore the version embedded in the editor.

To render a saved revision with the original voices, run the following commands.

```sh
npm run film -- turn demo revised whisper.turn.json
npm run film -- render revised/film.json revised-film --fresh-svg --verify-all
```

## Use a different character

Use `box/turn.json` as a template. `box/art.json` is the original Studio drawing with the existing accent tracks. The rig, body and stage supply the spatial performance. Baking these gives `box/base.json`, the input to the turn compiler. `box/project.json` is the result. Keep the base to make subsequent revisions.

```sh
npm run film -- turn inspect box/base.json box/turn.json
npm run film -- turn bake box/base.json box/turn.json baked
```

The generic commands work with an SVG Studio project. Use the project’s SVG fingerprint as `artHash`. Set `version` to 1. The frame count and rate define a single clock for every part. Each lane starts at frame zero. Its keyframes must increase within the shot.

- **Axes** control separate parts. Each axis lists its ID, angle keys and views. Supply a sibling SVG group for each view. Align these drawings on the same joint. List them in increasing yaw order. Signed yaw is in degrees. The compiler uses the nearest drawing and selects the lower yaw at a tie. It rejects angles outside the available views.
- **Timing** belongs to each part. Set `ease` on an outgoing key to `linear`, `hold` or `sine.inOut`. Plan foot changes during a swing to keep the sole planted during support. The example turns the boots during three separate steps. The leg sockets stay on the original rig.
- **Overlap** can change with the view. Give every view of an axis the same optional `stack` members in back-to-front order. Members must be root groups with independent, distinct [paint order](PROJECTION.md) values on each frame. The compiler reassigns their current ranks within those slots. Other layers retain their ranks. Check every intervening layer before swapping slots. The courier keeps the far sleeve behind the jacket throughout the turn. Trading its slot with the torso would also put the hips and thighs in front of the jacket.
- **Exposures** select a drawing by name at a given frame. For a speaking head, specify the head axis and supply one mouth target per view in the same order. All targets for one view must be siblings inside it. Changing angles selects the active syllable in the new drawing. For a single view such as Pip, omit the axis and supply one target per mouth shape.
- **Output** uses stepped `visible` and `paintOrder` tracks on the original artwork. `report.json` records the revision, all view changes and each frame’s active angles, drawings, layer order and exposures. The demo command also includes the camera, sound and editor. To change the drawing inventory, use the generic bake command.

## Evidence and limits

M51 expands Mira’s 13 original head drawings to 38 views from 0° to 106°. The head construction samples the gaps between landmark views at most three degrees apart. The far eye moves under a curved mask before it disappears at 68°. All open and partially closed lids follow the same gaze. Closed drawings contain no pupil. A single nose tip connects the internal bridge and the profile. Extra mouth drawings ease changes in expression outside speech.

The demo upgrades saved M50 and M51–M54 turns with the original artwork and bindings. It preserves every angle and exposure key. The generic commands still require the base that matches the plan.

The shoulders have 31 views at 3-degree intervals. The zipper, buckle and backpack move together through the turn. The hips and each foot have seven drawings apiece. The [artwork](../scripts/turn/art.mts) uses separate contours, eye sockets, lid apertures and mouth drawings. The [director’s plan](../scripts/turn/demo.mts) adds short vowel cues to the saved Kokoro timings. These edits preserve the original recordings. The film uses a camera crop to follow the passenger’s reply.

This is a drawing substitution system. The artist supplies the hidden sides, intermediate contours and overlap decisions. A large gap between drawings will still show a jump. The skeleton retains its existing attachment points. The editor changes view timing and angles. To move a joint or change the walk, edit the underlying spatial performance and bake it again.

```sh
npx vitest run test/turn.test.ts
npm run studio:e2e -- e2e/turn.spec.ts --workers=1
node --import tsx scripts/turn/verify.mts turn-proof
```

The browser checks every frame in both directions. It measures grips, soles, shadows and seams in the uncropped stage. It then checks active views, jacket overlap with the sleeves, pelvis and thighs, radio position, eye count, pupil visibility and both mouths in the editor. The audio test compares each stereo voice contribution against the source with gain and pan applied. The maximum difference allowed is one PCM16 step because both mixes are rounded. The independent render check compares forward and reverse PNGs. Inspect the video at speed for acting and silhouette quality.

See the [reference map](BODY-REFERENCES.md) for the OpenToonz and Frite design references.
