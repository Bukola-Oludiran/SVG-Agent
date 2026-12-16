# M92 · Shot review

At frame **675** of *Waterfront Property*, the sign disappears for one frame. The source turns off the entire listing group, including the tank and washing. This happens in the exported film too. At **366**, the suit turns on while the salesman is out of shot. The suit first contributes visible pixels at **380**. These two events need different responses.

## Review a take

Open `index.html` locally. The full example is about 94 MB. It contains the evidence in one file. Each view uses the actual SVG-Agent film player. The film clock starts at zero.

1. Choose a shot or select a prompt. The prompt opens its first affected frame.
2. Use the arrow buttons to inspect the sampled frames. Select a landmark if several appear together.
3. Compare **Full**, **320 px**, **Crop** and **Silhouette**. Click an image to inspect its original size. White in the silhouette marks visible pixels. Grey marks isolated paint covered by another layer. The crop can be empty if the shape falls outside the camera.
4. Open **Cuts**. Each pair shows the final outgoing frame and the first incoming frame. The table compares the declared states. Use **Test cases** to see the separate fault copies and repair previews.
5. Enter a reason to accept a prompt. **Save record** writes the decisions to JSON. **Open record** checks the revision. **Undo** steps back. **Restore** resets the review.
6. To try a different rule, change **Allowed overlap** or **Reveal**. Select **Recheck**. The preview uses the same measured pixels. Save the revised plan and rebuild before accepting exceptions for the new review.

Give `screen.html` to a first-time viewer before sharing the analysis. It plays the original film with sound. Press the space bar or **I got it** at the moment of understanding. The question appears after playback. The viewer can leave the moment unmarked and explain why. Save the response and import it with **Open record**. This records a viewer action, which includes reaction time. No audience judgment is inferred from the measured reveal. A response is optional.

## Reproduce

Install the project dependencies and Playwright Chromium. The production study uses the two original studio archives, `unzip`, and, for the optional screening, FFmpeg and ffprobe. Choose new output paths.

```sh
npm run film -- stage-demo review /path/to/archives
npm run film -- stage-build review/film.json review/plan.json second-review
npm run film -- stage-accept review/report.json decisions.json accepted.json
```

Put `Waterfront-Property-Studio.zip` and `The-Wandering-Bell-II-Production.zip` in the archive folder. The demo checks both source film digests. Add the original `Waterfront-Property.mp4` to enable the first-view screening. Its length and frame count must match. The demo omits audio from the visual tests. It leaves the source archives untouched.

`stage-build` needs only a Film v1 SVG project and a [staging plan](../examples/performance/phase-7/staging.json). It produces the review and measurement report without the archive-specific tests. `stage-accept` checks the recorded revision, finding IDs, duplicate entries and response frame before writing a separate record. Decisions leave the measurements intact.

## Declare what matters

A beat belongs to one shot. Use ordered, non-overlapping [start, end) intervals on the film clock. The primary landmark spans the entire beat. Give each landmark a unique ID, an SVG target and an optional local rectangle. The optional secondary action has its own landmark and active interval. Limit a run to 1,200 landmark frames.

The [capture driver](../scripts/stage/capture.mts) evaluates the live camera and parent transforms. It clips the projected landmark rectangle to the camera and captures the final composition, the view without the target and the isolated target. The check uses the original PNG pixels. The offline images use WebP for display. Alpha of at least 16 counts as support. A difference of six or more levels in an RGB channel counts as a visible contribution. The default threshold is six pixels. Similar paint can reduce the measured contribution. Check the image before accepting a change.

- Before `reveal`, only a visible contribution can trigger an early reveal. Afterward, absent paint or overlap above the declared fraction produces a prompt.
- A blink needs the closed drawing and absent open paint. A deliberate cover needs a visible witness inside the protected crop. Both require a scoped reason. A declared exception cannot hide an early reveal.
- Secondary motion compares screen travel against the primary in pixels per frame. Camera motion counts. The lettering check projects the supplied letter height into the 320 px view. It prompts for inspection and does not read words.
- Cut states are author declarations. Compare gaze, owner, direction, costume, illumination, wind, weather identity and phase. Use `changes` to record a reason for a reversal, time jump, shelter or other intended change. Phase advances by one tick per frame. Matching weather can use different layer IDs. The engine does not infer ownership or story intent from pixels.

## Production results

The study measured 408 landmark samples over 267 distinct frames, including 18 cut pairs. Four blink intervals and three directed gaze changes have recorded reasons. Eight prompts remain for review.

| Film frames | Evidence |
| --- | --- |
| 237–293 | The raised hand moves faster than the eye during four intervals. The approved wave kept over 99% of the protected eye edge visible. Restoring the M84 hand angle at 262 left 5,134 of 12,290 pixels visible. The pupil alone missed that obstruction. |
| 359–430 | Moving the switch to 360 exposed the suit early. At 380 only a sliver of the suit is visible. Inspect the entrance. Shifting the glasses at 395 left 71 of 334 pupil pixels visible. |
| 668–750 | The listing appears at 672. Review the small lettering on both sides of 675. The alternate `sign-held.film.json` changes only the visibility value at 675. Frames 674–676 were checked again. |
| 947–973 | The stare retains the intended blinks. No additional occlusion was detected in the declared pupil regions. |

### Night air

The original *Wandering Bell II* cut loses the particle recipe at **1296**. The snow-like effect uses petals, mist and sparks. The M36 sequence repair restores the recipe and its clock. M92 checks the named `blossom` emitter and the pixel contribution of the combined atmosphere at 1295 and 1296–1299. The particle mask shows the entire atmosphere.

A copy with all emitter opacities at zero failed the check. An opaque test foreground hid the active particles during camera motion. The repair gate rejected this view. A second pass declared the same coverage as intentional shelter. Only the continuous, visible, phase-matched preview passed. The test uses a synthetic foreground and checks the cut window only. No automatic edit was applied to the film.

See [the rules](../src/film/staging.ts) and [the production probes](../scripts/stage/trials.mts). Run the archive-independent tests with the following commands.

```sh
node_modules/.bin/vitest run --no-cache test/staging.test.ts
node_modules/.bin/playwright test e2e/staging.spec.ts
```
