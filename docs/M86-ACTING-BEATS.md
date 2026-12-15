# M86 · Acting beats and deliberate holds

**What ends the pause?** In *Skip Ad*, Oz holds his jaw while the announcer asks the last question. The camera keeps pulling back. At frame 729 the jaw starts its release. It crosses the requested 30° change on frame 734. A camera move alone cannot answer the question.

## Open the studies

Use a checkout with Node dependencies and Playwright Chromium. Supply the directory containing the original `Skip-Ad-Studio.zip` or its matching `Skip-Ad` directory. The demo checks the project digest from M84 before using the artwork or sound. Keep generated files outside the source tree. Use a new output folder under an existing directory.

```sh
npm run film -- beats-demo m86-review /path/to/archives
```

Open `m86-review/index.html` in a browser. It runs offline. Sound starts off. The original soundtrack includes one expletive.

1. Select **Reason**. Compare **Original film** with **Directed**. Watch Vee's head. The repeated nods give way to one accent at frame 238. Choose **Stepped poses** to inspect the planned keys.
2. Select **Paywall**. Compare **Listen** with **Anticipate** in **Directed** view. Both use the same voice recording, camera and Vee performance. At the stress on frame 442, does Oz look toward Vee or down at the panel? In the first take he waits. In the second he leans toward the control. The bars below the picture show the beat, hold and speech intervals. The JSON contains individual track keys.
3. Select **Timeout**. Jump to **Hold 694**, **Release 729** and **Observed 734**. Open the raw warnings. Stillness remains in the raw project report. The hold only explains the named jaw channel for this interval.
4. Try **Missing release**, **Late release** and **Wrong actor**. These are deliberate failures in test copies. The last case assigns the jaw hold to Vee without changing the original motion. Select **Listen** to return to the directed take.
5. Return to **Reason** and select **Later**. Save the sheet, restore the take and reopen the sheet. Check that the accent moves from 238 to 239. Export the current film to keep the editable result. Use the CLI again to refresh browser measurements after an edit.

## Direct another film

```sh
npm run film -- beats film.json review beats.json
npm run film -- beats film.json comparison beats.json alternative.json
```

Each command writes an offline desk, resolved reports, normalized beat sheets and directed Film v1 files. Use the original film as input when revising the sheet. The CLI reports failures with a nonzero exit code after saving the review. The demo expects the three negative cases and verifies their classifications. The desk keeps browser changes in memory until export.

The complete input examples are `examples/performance/phase-7/beats/listen.json` and `anticipate.json`. Use `src/film/beats.ts` for the strict Zod schema and the functions `resolveBeats`, `bakeBeats` and `reviewBeats`. The sheet is separate from Film v1.

| Field | Authoring rule |
| --- | --- |
| `actors` | Give each actor a unique ID, owned target IDs, posture, preferred pose names, and inclusive duration bounds for `tempo` and `holds`. A voice-only actor can have no targets. |
| `anchors` | Use a fixed `frame`, an annotated `word` with a speaker and stress frame, an `event` with a description and frame, or a `cue` with an existing Film audio cue ID. Cues use the resolved film clock, including action holds. |
| `lines` | Supply speaker, text and half-open film-frame ranges. No automatic transcription or speaker identification occurs. An attached soundtrack alone does not identify a speaker. |
| `beats` | Name the actor, shot, objective, attention target, knowledge before and after the beat, pose and trigger. `accent = trigger + offset`. Set inclusive offset limits. `start = accent − prepare` and `release = accent + recover`. Omit preparation for surprise. A supporting beat can name a `primary` beat. The reference expresses intent. Each beat keeps its own timing. |
| `channels` on a beat | Use existing track IDs. A track with no keys stays as authored. Optional `[offsetFromAccent, value]` pairs must include the start, accent and release in order. Values use the original track units. Two edits cannot write the same track on the same frame. |
| `holds` | Use named start and release anchors. Hold the specified tracks in `[start, release)` for a reason. Set `within` to the number of additional frames permitted after release. A channel must stay within `tolerance` of its starting value and reach its signed `delta` by the inclusive deadline. Supply a local SVG `point` for a visual check. |

Each directed shot gets its own project when a track changes. The original, other shot instances, cut timing, cameras and audio stay intact. For interpolation the compiler samples the named continuous property tracks on the film clock. It uses sine easing inside the authored spans and retains source values at other film frames. The stepped view holds the edited keys. Other channels, including speech, retain their existing timing. The bake preserves integer-frame samples rather than the original between-frame curves. Use the sheet and source film for revisions.

## Read the evidence

The report includes the original analyzer output for each project under review. It clips raw intervals to each shot and reports the relevant speaker annotations, audio availability and camera movement. Film v1 requires a camera at frame zero. A stationary camera is valid. Missing camera data fails film validation. Every hold channel gets its own result. The evaluator follows the shot's project offset and existing performance hold. It searches only inside that shot for a late response.

| Study | Result |
| --- | --- |
| Reason | Vee stresses “exist” at frame 238. The edit changes the head and gaze, preserving the mouth. |
| Paywall | Oz crosses the chosen response threshold at 450 in Listen and 442 in Anticipate. The poses differ as well as the timing. |
| Timeout | The spoken line spans [694, 726). The hold spans [694, 729). The jaw crosses the requested change at 734, before the 736 deadline. The painted point moves 104.49 document pixels from frame 728 to 734. |
| Missing release | The test copy removes the later rotation keys. The moving camera cannot pass the check. |
| Late release | Shifting the motion by six frames moves the threshold crossing to 740. |
| Wrong actor | Vee does not own Oz's jaw. The report identifies the ownership error. |

A channel result checks motion values. The optional visual test also requires a painted landmark throughout the check and displacement in document space. Use the receipt's top-level `ok` for the combined result. Hidden marks and unsupported geometry cannot certify a visible release. A moving parent can contribute document travel, so the channel itself must also pass. The test does not measure the audience's interpretation. Independent review of comic timing remains open.

## Verify

```sh
npm run typecheck
npm test -- test/beats.test.ts test/trace.test.ts test/motion-principles.test.ts test/film-review.test.ts
npx playwright test e2e/beats.spec.ts e2e/trace.spec.ts --workers=1
```

The small fixture needs no production archive. It uses a moving camera, two instances of one project and a nonzero project offset. It tests a hidden release separately from a missing release.
