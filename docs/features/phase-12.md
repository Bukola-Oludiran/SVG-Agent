# Phase 12 • Retake a whole sequence

**Feature complete • 30 December 2026 UTC.** The owner approved this design and all six cases. The installed engine and the film passed verification. The final cut uses B, the later reply. Both takes are available.

## The Bird Below

*A Song for Six · Chapter XII*. Start with the exact closing drawing of *The Shadow Line*. Pip folds his wings. His shadow keeps flying. At the station under the bridge, something taps twice from the wrong side of the glass. Oru shields the light. Ama hesitates, then answers with the clock key. Stay close enough to see who answers back. Save the wide view for sunrise.

The film is a wordless minute in detailed color at 30 fps with original stereo effects. Let the audience hear both sides of the exchange. Use a change in the timing of the answer to direct the sequence. Deliver the preferred cut in HD and 4K, the earlier and revised sequence with sound, an offline player, both revisions in one compact project and independent OpenToonz scenes for the affected passage. The staging, number of shots and ending are artistic choices.

## One direction

Delay Ama’s answer by six frames, or 0.2 seconds. Keep the question, cut points, camera, independent motion, room tone and end of the film fixed. Let her decision, hand, key contacts and the reply from below move together across multiple shots. Keep the original take available. Show the actual difference and the space it costs.

The [approved local architecture](../architecture.md) still applies. Construction owns the performance, the chapter owns the shot and cue schedule, and the existing SQLite catalog owns the saved versions. Keep the local workers, encoder and editor. No change of service, data owner or catalog format is needed.

### Interfaces

| Owner | Rule |
| --- | --- |
| `examples/life/below` | Sample a film frame, camera and named action. Preserve the original end pose at the join. Define the question, answer, contact, response and settling times once. Use the same timing for animation, sound and captions. |
| `src/film` | Reuse the existing revision tools. Give a sequence edit an explicit list of dependent cues, shot limits and picture levels. Produce a read-only plan. The chapter supplies the relationships. Other chapters keep their existing rules. |
| `src/film/storage` and `examples/life/return/compact.mts` | Register `below` for compact production, recovery and editing. Use `storage retake FILE --base main --name late --answer-delay 6`. The value is an absolute number of frames from the authored timing. Accept integers from 0 through 12. Provide `--plan` to inspect the edit without creating a revision. |
| `storage shot` and the local player | Restore a common range to two independent OpenToonz folders. Include a handle on each side, meaning extra frames before and after the edit. Compare the two versions at the same film frame. Keep the sound of each take with its own picture. |

![Local sequence for one retake](phase-12.svg)

1. The director sets `--answer-delay 6` in the retake command.
2. [The command](../../src/film/storage/below-plan.ts) reads `main` from `Take.sqlite`. It checks the stored source against the local engine.
3. With `--plan`, it returns the affected frames, levels and cues. A painted level can require a test drawing. This step makes no changes.
4. Without `--plan`, the command starts one transaction. A transaction saves all the changes together or discards them all.
5. [Local workers](../../src/film/storage/below-retake.ts) redraw the affected exposures. [The sound worker](../../src/film/storage/below-media.ts) moves the reply. The command checks each result against its own clock and the base.
6. If the change conflicts with a painting, the command reports the film frame and level. The catalog keeps the previous take.
7. On success, the catalog adds `late`. Both takes can be [previewed](../../examples/life/below/preview.mts) or restored to separate OpenToonz scenes.

The diagram covers the edit. [The chapter guide](../../examples/life/below/README.md) gives the commands to play the result and open the selected range.

### How the retake works

1. Validate the base, sources, timing, shot boundaries and requested name. Track dependencies by stable cue names. Walk from the answer to its dependent events. Reject missing links, loops and cues outside their allowed interval. A walk costs time and space proportional to the number of cues and connections.
2. Compare the old and new frame samples. Plan the union of both affected intervals, including anticipation, release, light and sound tails. For example, moving a tap from 100 to 106 must clear the original hit and add the new one. Hold the film clock fixed while sampling the action at the revised time. Include adjacent shots when an effect crosses a cut.
3. Compare named layer inputs and verify the redrawn results. Retain references to unchanged drawings. Update the affected sound, captions and timing records. Check that a hand-painted drawing outside the change survives. Stop on a conflict with a painted drawing that would be replaced. Report its frame and level. Never silently replace an edit.
4. Append the revision only after checks succeed. Keep the old take and existing exports intact. Produce separate previews and OpenToonz excerpts. Render a clean reference independently to detect a missed dependency. That validation can cost a full render. It does not belong to the normal edit path.

A scan of the frame index costs at most the frame count times the number of levels. Drawing cost follows the affected samples. Keep only a bounded batch of pictures per worker. The compact catalog can reuse unchanged file blocks. The working index and sound mix consume memory. Retaining two expanded films would simplify comparison but would consume several GiB and make a small edit expensive. This feature covers directed timing changes. Arbitrary timeline rearrangement and automatic merging of two conflicting paintings remain outside this chapter.

## Approved test cases

| Check | Expected result |
| --- | --- |
| 1. Plan one edit | Preview six frames. The plan crosses at least two cuts. Only the answer and its dependents move. Check the earliest and latest delays, reverse to zero, an unchanged take, invalid values and bad dependencies. A preview writes no project data. |
| 2. Follow the action | Match the previous ending on all levels. Inspect both sides of every affected cut. Show Ama’s grip and the two contacts. Check key, fingers, costume, body and solid scenery in motion. A deliberate slip or early hit must fail. Review the eyes, hands, silhouettes and action at speed. |
| 3. Limit the changes | Compare both versions with independent draws. Compare all recorded picture levels, camera and timing. Report real changed frames and levels. Protect unaffected work. Check the cut handles. The retake must avoid a full redraw. |
| 4. Hear the reply | At 48 kHz a six-frame delay moves each dependent hit by 9,600 samples. Check the decoded mix against the timed action, the captions and the independent background. Listen across each cut and through the tail. Keep the total duration. |
| 5. Protect edits | Keep a manual drawing outside the affected levels. Reject a conflicting one. Check a duplicate revision name, the wrong source and a failed edit. Verify that a failure leaves the original available. Restore the two excerpts to separate folders and render them in OpenToonz. |
| 6. Recover and watch | Rebuild the original after the edit. Verify the revised drawings and source. Compare file sizes for one take, two takes and expanded levels. Test earlier projects, final playback through the last frame, switching takes and the offline links. Report limits. |

Exact comparisons show what changed. They cannot establish whether an audience understands the reply. Review the staging and the finished sequence separately. Contact checks cover the modeled shapes. Keep the full drawing and sound available for review.

## Decision

On 30 December 2026 UTC the owner chose “Approve the design and test cases” for *The Bird Below*. This approves the design and all six cases. The previously approved local architecture stays in effect.

## Verification

*A Song for Six · The Bird Below* runs for 60 seconds. It has 17 shots, 1,800 pictures at 30 fps and a stereo effects track. It has no dialogue or music. Take B gives Ama an extra fifth of a second before she answers. I chose it for the final cut. The timing checks cannot tell us whether a viewer reads the hesitation the same way.

### Standards review • 0 open findings

The project uses its existing local tools, catalog format and storage reserve. The production source in `Take.sqlite` matches the installed renderer and its 664 archived source files. The five SVG Agent skills include the direction, drawing, grip, timing and cue rules. I checked the diagram against the code and inspected the rendered page. Its four roles, 11 connections and 30 labels passed the layout checks.

TypeScript passed. The installed suite passed all 2,097 tests in 248 files, including 43 chapter tests. The first integration run found two failures in the opening caption generator. It now receives the cue map. Both caption files matched the earlier prints after the fix. All 15 affected tests passed again. The player also holds the correct picture after a short pause in WebKit.

Camera registration still spans several existing tools. Check [the camera record](../../src/film/storage/layout.ts), [the shot export](../../src/film/storage/shot.ts) and [the exposure sheet](../../examples/life/station/xsheet.py) together if a camera changes. Each exported sheet was read back independently.

### Spec review • 0 open findings

| Approved case | Evidence |
| --- | --- |
| 1. Plan | [The cue schedule](../../src/film/sequence.ts) moves the answer and its four dependent cues. The read-only plan left the file hash unchanged. I compared all 156 directed changes between the 13 delay settings against the sampled action. All 13 unchanged requests failed as expected. The cuts stayed at 781 and 833. |
| 2. Follow | The opening matched the last 12 SVG levels of *The Shadow Line*. I checked both sides of the cuts and watched the key and supporting hand at speed. [The contact checks](../../examples/life/below/check.mts) covered 629 acting frames, 166 additional poses in B and 790 transitions. A strikes at 790 and 815. B strikes at 796 and 821. I checked the grip and clearance at both taps for all 13 delay settings. I also checked every pose and transition in the full 166-frame interval at the maximum delay. |
| 3. Limit | The change redrew frames 732–889. It changed 101 drawings on `Front`, 100 on `Crystal` and 57 on `Shadows`. The other 21,342 drawings kept their references. For both takes, the camera record at every frame matched the reference print. The two takes match again from frame 890. |
| 4. Sound | The taps and chirp moved 9,600 samples per channel. The rest of the mix stayed identical before encoding. All 12 checks on decoded cue times had zero sample delay relative to their own cues. I listened to the film and both excerpts. The short previews use 40 ms fades at the edges to avoid clicks. The original WAV files in the catalog keep the full mix. |
| 5. Protect | A test copy refused to overwrite `Front` at 732 and left no partial take. A reverse edit to delay 0 kept an independent drawing on `Deck` at 796. The other 21,599 drawings, 1,800 frame records, timing, take, WAV and captions matched A. The delivered project contains just `main` and `late`. |
| 6. Recover | From the archived source I verified 21,600 drawings and 1,804 stored files for A, then all 1,896 layers across B’s revised frames and its stored records. No skipped layers. The remaining drawings share A’s checked data. I also regenerated 388 sample layers from ten earlier revisions in six projects. Their catalog files stayed unchanged. |

The two independent OpenToonz scenes cover 721–900 with 11 extra frames at each end. Each has 12 PNG levels at 1280 × 720 and an exact copy of 288,000 stereo sample pairs. OpenToonz rendered all 360 rows. The two renders differ on exactly 158 frames. The 22 other pictures match pixel for pixel. The lowest structural similarity to the matching HD clip at the same size was 0.989920 on a scale where 1 is an exact match. Row 76 shows the first contact in B. The 4K movie uses the detailed vector drawings. The OpenToonz files are working excerpts.

All 1,800 frames in the 4K film matched the decoded source sections in order. I checked all 299 joins and 42 fresh 4K drawings. Both movie sizes reached the last picture in Apple AVPlayer, Chrome and WebKit. Both browsers showed all 24 sound captions, played A followed by B, and resumed after a forced interruption. I checked the controls at 28 layouts in each browser, including a 320-pixel screen. These checks describe local playback. The motion checks apply to the modeled surfaces and sampled poses.

### Storage and repeat checks

The catalog holds both takes in 19.89 MiB. A used 15.48 MiB. B added 4.41 MiB. The two fully expanded sets would contain 4.83 GiB of file data. This comparison excludes the movies, player, installed tools and native excerpts. I checked the expanded data in batches. Matching native images use independent files that initially share disk blocks on this Mac. A change to one image leaves the other file intact.

The renderer kept its 1 GiB reserve. The owner approved removal of the npm cache and 20 cached extension installers, then two old incomplete VS Code updater folders when space remained low. The two groups accounted for about 2.80 GiB. The installed application stayed unchanged.

Use the engine root. The [chapter guide](../../examples/life/below/README.md) describes new prints and the [cue map](../../examples/life/below/chapter.json) defines their timing. The following commands leave the released take unchanged. Set `FILM` to the film folder if it has moved.

~~~sh
FILM="$HOME/Documents/Codex/2026-12-17/cl/outputs/The Bird Below"
node --import tsx cli.ts storage retake "$FILM/Take.sqlite" --base main --name rehearsal --answer-delay 6 --plan
node --import tsx cli.ts construct below film --frame 789 --through 822 --answer-delay 6 --check --json
node --import tsx cli.ts storage verify "$FILM/Take.sqlite" --name late --frames 796,821,858 --jobs 1
~~~

Expect 158 affected frames across three shots, two contacts without errors and 36 verified layers. Open `Studio.html` in the film folder. Choose **Compare replies**. Pause at 815 and switch from A to B. The key changes from a bright contact to a clear gap. Step ahead six frames in B to see the second contact. `Production.json` lists the shots. `Checks.json` gives the measured results and file hashes.

To repeat the automated checks, use the configured Vectorcraft executable and the locked local packages. Set `VECTORCRAFT_CLI` to the local executable if needed. Use one worker on this machine.

~~~sh
./node_modules/.bin/tsc --noEmit --pretty false -p examples/life/below
./node_modules/.bin/tsc --noEmit --pretty false -p .
./node_modules/.bin/vitest run --no-cache --minWorkers=1 --maxWorkers=1 --testTimeout=180000
~~~
