# Cinematic transitions in Film Studio

Milestone 40 combines two editable shots on one film clock. Keep the Film v1 project and its transition plan together. Existing Film v1 players still show the original cuts. The editor and player in this release use transition schema 1 and compiler `two-shot-1`.

## Try a transition

1. Run `npm run film:studio`.
2. Open [lens.film.json](../examples/transitions/lens.film.json) in Film Studio.
3. Select **Transitions**.
4. Select **Open plan** and load [lens.transitions.json](../examples/transitions/lens.transitions.json).
5. Check the cue sheet. The fixed edit has 96 frames. The wipe starts at frame 42 and ends before frame 54.
6. Use **A · Cut** and **B · Effect** at the same frame. Both use the edited clock and the same audio. Use **Play from start** for the full sequence.
7. Select **Overlap** and **Check timing**. The same 12-frame effect now gives 84 frames.
8. Save the plan separately before you edit or replace the source film. **Return to film** restores the original timeline. Save the film too if you edited the source.

**Check timing** applies the current boundary. It validates all other boundaries again. You can change the effect, duration, source handles, easing and weather. Use the JSON plan to specify custom mask contours, ownership, crossfades, protected cues and fallback approval. A new boundary defaults to an unapproved fallback.

## Compile and package

Run from the repository root. The first command prints the cue sheet without rendering. The second writes the player to a new directory.

```sh
npx tsx scripts/transitions.mts examples/transitions/lens.film.json examples/transitions/lens.transitions.json
npx tsx scripts/transitions.mts examples/transitions/lens.film.json examples/transitions/lens.transitions.json lens-player
```

Open `lens-player/index.html` offline. The directory includes the player manifest, editable film, plan, cue sheet and a PCM mix if the film has audio. The page embeds its own copy of the sources. Rebuild it after editing the files. The existing portable Film v1 export omits particles and sound and cannot encode the transition plan.

For an embedded preview use `createFilm(container, film, { transitions: plan })`. Call `seek(frame / film.fps)`. Use `transitionMode: 'cut'` for comparison. Set `maxScenes: 1` for a device that supports one scene. If a mask path is unsupported or two scenes cannot mount under the declared limit, automatic fallback to cuts requires `fallback: "reviewed-cut"` on every blended boundary. Only set that after inspecting the reference cuts. Otherwise the player rejects the effect. Hardware memory limits are caller supplied. There is no automatic video substitution.

## Timing and source handles

Use adjacent outgoing and incoming shot IDs once per boundary. Omitted boundaries keep hard cuts. The compiler derives half-open ranges in film frames. It rejects two windows that need three simultaneous scenes. In the following example each source shot has 48 frames.

| Policy | Frames | Outgoing tail | Incoming head | Effect interval | Program frames |
| --- | ---: | ---: | ---: | --- | ---: |
| Match cut | 0 | 0 | 0 | [48, 48) | 96 |
| Overlap | 12 | 0 | 0 | [36, 48) | 84 |
| Fixed | 12 | 6 | 6 | [42, 54) | 96 |

- `match` switches on the first incoming frame. Author the matched poses in the original shots. The player does not infer a geometric match.
- `overlap` moves the incoming shot and all later starts earlier by the effect duration. It cannot exceed either shot.
- `fixed` keeps the existing starts. Each frame must come from a real handle. The incoming head uses motion before `motionStartFrame`. The outgoing tail must fit in `motion.previewDuration` at the film frame rate. The camera and visibility hold their nearest endpoint on handles. Motion continues in source time.
- Blends require at least two frames. Mix goes from zero at `start` to one at `end - 1`. The reference cut switches at `start + floor(frames / 2)`.
- `ownership` selects the shot ID for prop and event attribution. With `midpoint` the incoming shot owns the prop from the reference cut onward. `outgoing` or `incoming` pins ownership for the entire window. Both drawings still contribute their visible pixels. Keep the grip and prop registration aligned in both sources. For a single physical prop, set visibility in the shots or bake a matched handoff with [contact tools](CONTACTS.md).

## Rendering and sound

The compositor flattens each source onto the opaque film background in a separate plate. In standard sRGB browser output, source-over uses premultiplied alpha. During a dissolve the outgoing plate stays opaque. The incoming plate has opacity `mix`. This gives `(1 - mix) × outgoing + mix × incoming` without a gap. This is a display-space dissolve. The player does not perform linear-light conversion.

A `mask` animates one vector asset in film coordinates. Provide normalized translations `from` and `to` and an array of closed contours. Start each contour with `[x,y]`. Append points for lines or `[cx1,cy1,cx2,cy2,x,y]` for cubic curves. The even-odd fill rule makes holes. The player forces the endpoints fully hidden and fully revealed. Check the adjacent frames for jumps. The built-in [cloud](../src/film/transitions/cloud.ts) has two openings.

The `carry` weather policy runs one particle layer above both plates. It uses the first shot's clock, frame offset and density. The player blends the two camera positions for this layer. Leave incoming particles empty or supply the same emitters. Give the last shot the final fade. The compiler extends continuous birth windows through the run. Short one-time bursts need explicit authoring. The `cut` policy selects one field at the reference cut.

Audio uses the same edited clock in the Web Audio player and WAV file. Shot cues follow their shot starts. Absolute cues stay fixed. `protectedCues` locks cue frames and rejects missing or shifted cues, a crossfade on a protected clip, or duplicate attacks with the same source hash, start and trim. One `carry` mix plays each clip once. For a sample-linear crossfade, set `"audio": {"mode":"crossfade","out":"clipA","in":"clipB"}`. Use two distinct audible clips that cover the interval. The mixer rounds the two absolute boundaries to samples, then applies complementary gains. Existing clip fades, pan and gain still apply.

## Verification

```sh
npm test -- test/transitions.test.ts
npm run e2e -- transitions.spec.ts --workers=1
npx tsx scripts/transition-profile.mts examples/transitions/lens.film.json examples/transitions/lens.transitions.json
```

The browser matrix covers three effects, two window sizes and two viewport widths. A match has zero duration and uses both inspection spans. Tests compare the adjacent frames, both endpoints and midpoint. The reverse test allows up to four antialiased marker pixels to differ by at most 12 channel levels. Plate colors and coverage must remain stable. The unit suite compares carried particles against an uninterrupted field and checks exact sample placement.

The profiler starts fresh Chromium instances for the reference and effect. It seeks forward and backward across the same boundaries. It samples resident memory after screenshots with `ps` on macOS or Linux. Host RSS is separate. The Chromium sum can count shared pages more than once. These are sampled peaks for visual playback, with audio locked. Repeat on the target device before selecting a memory budget.
