# Expressive inbetweens · M51

In *Orbital Post · Night Shift*, Pip launches from a parcel gate. Mira leans back, catches the handle, absorbs the weight and checks on Pip. Both takes run for 108 frames at 24 fps. The performances share one camera, flight path, sound mix and contact schedule.

## Compare the two takes

Use an installed checkout and new output directories. Rendering requires Chromium and FFmpeg.

```sh
npm run film -- acting demo night
npm run film -- render night/film.json exaggerated --fresh-svg --verify-all
npm run film -- render night/restrained.film.json restrained --fresh-svg --verify-all
npm run film -- package night/film.json player
```

1. Open `night/review.html` offline.
2. Select **Play 1×** to compare both takes with synchronized sound.
3. Select **Original timing** to see the full-strength windup at frame 28.
4. Select **+6 frames** to move the same windup to frame 34. Both timing presets use full strength.
5. Step through frames 41–44. The orange sleeve drawing lasts two frames. A clean drawing returns for the stretch. Mira closes her grip at frame 44.
6. Change the strength or move an unlocked pose. Select **Apply**. The status confirms the contact and drawing checks. A failed edit keeps the last valid take.
7. Select **Save edit** to keep the settings or **Save film** to export the current shot with audio.

The restrained take stays on the left. **Reset** restores the loaded edit. The default edit is `{"strength":1,"moves":[{"id":"windup","frame":34}]}`. To reopen a saved edit, run `npm run film -- acting demo revision night-shift.edit.json`.

## Build another shot

Use `night/source.json` as a schema example. Supply the SVG Studio project in `base`, the body `rig`, the body `plan`, the spatial `stage` and an acting `recipe`. Keep the original stage inputs. Baking adds native motion tracks to the base.

```sh
npm run film -- acting inspect night/source.json night/edit.json
npm run film -- acting bake night/source.json night/edit.json rebuilt
```

The inspect command validates both performances and compares the results. Bake writes the source, edit, Studio project, motion and two reports. The demo also supplies its own sound, films and editor.

- **Poses.** Name one actor. Give each pose a unique ID, a zero-based frame and one of `key`, `anticipation`, `passing`, `stretch`, `impact` or `recovery`. Mark every root and free-hand key, each step and grip boundary in the shot, and both endpoints. Use increasing frames. A recipe accepts up to 512 poses and 4,096 frames.
- **Acting.** Each pose can override the root point, body angle, head angle and free hands at full strength. Hand points use the body plan’s local coordinates. Strength runs from 0 to 1. Each interval has `linear`, `smooth`, `early` or `late` spacing. Use `arc` for a midpoint offset of the root. The `hold` count adds stationary frames after a pose. The camera and face clock continue through a hold.
- **Timing.** Each move places a named pose at an absolute frame. Impacts, contact boundaries, endpoints and poses with `protected: true` stay fixed. The compiler rejects crossed poses and holds that reach the next pose. The [stage solver](SPATIAL.md) resolves limbs again after the edit.
- **Drawings.** Each bank names one normal SVG group and sibling groups for held drawings or smears. Each cue names its pose in `at`, a target, kind, duration, optional frame offset and minimum strength. Only one drawing can be active in a bank. Draw the smear in local space. It moves with the joint. A smear cannot cover a protected frame.
- **Flight.** Set the optional prop field `airborneUntil` to the first contact frame. The first owner starts at that frame. Until then the authored trajectory controls the object and free keys control the wrist. The handle takes control at contact. Existing shots default to an owner at frame zero.

## Verify the result

Compare `reference.report.json` and `report.json`. The four locks at 0, 44, 98 and 107 include an artwork fingerprint and motion values rounded to eight decimal places. The contact fingerprint covers the full schedule of world-space targets. Each take has 64 grip frames and 216 planted-foot samples. The browser test checks both playback directions and compares impact screenshots after a timing-only edit.

```sh
npm run typecheck
npm run studio:e2e -- e2e/catch.spec.ts e2e/turn.spec.ts --workers=1
```

M51 also updates the [speaking turn](TURNS.md). The head construction generates intermediate contours and clips the far eye behind the face. The pupil keeps its gaze during partial blinks. The two demos use the same construction. Other characters need their own construction or additional authored views. The acting edit keeps flight, dialogue, gaze and expression cues on the shot clock. Retiming these cues is a separate directing decision.
