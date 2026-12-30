# Phase 10 • Direct a change of mind

**Feature complete** • Verified 29 December 2026

Make one performance that an animator can direct in silence and with dialogue. Show the result in *Two Lights for Goodbye*, a new chapter of *A Song for Six*. It starts on the last drawing of *The Weight of a Star*. The train pulls away. Oru sees that Ama has something left to say. The audience needs to see the thought before hearing a word.

This fits the [approved architecture](../architecture.md). Construction owns the performance. The dialogue tools own the timing of each recording. The local compact project keeps a copy of the short originals and their timing. OpenToonz receives only the requested frames and the matching mix.

## What the viewer sees

- A detailed color film at 30 frames per second. Deliver HD, 4K, optional captions, an offline player, the compact project and an editable OpenToonz excerpt. Keep earlier chapters intact.
- Two silent takes. The camera, timing, task, scenery, light and Ama stay fixed. Oru can doubt her choice or notice that Ama needs help. Change the target of her gaze, her lids, breath, face and finger tension. Keep the wrist path and contact fixed. Show the takes without naming either direction. Ask a viewer what changed before showing the key.
- Once the silent difference reads, try “We could go back” twice. Use the same original words and stock voice for Oru. Let the second delivery take a different amount of time. Give Ama a listening beat and a reply. Choose one performance for the film.

No voice cloning, new service, character redesign, automatic emotion classification or general sequence revision tool. Shot length, exact words, performance details and color are artistic choices. Preserve the action comparison and the pause before the reply.

## How the take works

~~~mermaid
---
title: SVG Agent • Phase 10 • Local performance
---
sequenceDiagram
  actor Director
  participant CLI as SVG Agent CLI
  participant Score as Scene score
  participant Rig as Construction
  participant Film as Compact production
  participant Store as Local SQLite
  Director->>CLI: Select a take and frame
  CLI->>Score: Validate choices and frame bounds
  Score->>Rig: Shared action, acting direction and local mouth cue
  Rig-->>CLI: Detailed levels and pose record
  CLI-->>Director: Silent comparison for viewing
  Director->>CLI: Choose the reading and render
  CLI->>Film: Frames, checked voices and timing
  Film->>Store: Source, voice originals, mix and redraw records
  Film-->>Director: Movies and requested editable frames
  Note over CLI,Store: All calls and files stay local. Solid arrows request work. Dotted arrows return results.
~~~

### Approved interfaces and responsibilities

| Location | Contract |
| --- | --- |
| `src/tools` and `examples/life/farewell` | `construct farewell` selects a film or study and an exposure. Return the drawing and a reusable recipe. Reject invalid frames and conflicting options. The scene owns blocking, cameras, colors and sound. |
| `src/construction` | Sample one direction at a given time. Apply the controls to the posed actor. Build the same skull, globes, lids, dental arches and hand for each pass. Give speech priority over the opening of the mouth only while speaking. |
| `src/film/voice.ts` and the new scene | Validate a voice take with the existing importer. Adapt its mouth cues to the constructed face. Keep a short sorted list of changes per reading. The listener follows the speaker with no inherited speech cues. |
| `storage produce --scene farewell` and `src/film/storage` | Use the existing compact format. Store short voice files once with source, timing, identity and terms. Draw from small performance records. Keep the finished movies separate. Use `storage verify`, `restore` and `shot` to recover the project. |

Use a pure sampling function for random access. An adapter translates the five existing mouth shapes to head controls. This adds a small translation step but lets lip and jaw shapes follow the head in every view. An overlay would be faster and would need new masks for each turn. Revisit it for a fixed cutout character.

### Rules and cost

- **Sample the pause.** Read the common action at the requested frame. Interpolate adjacent acting keys. Direct both eyes at one mark. Apply breath through the rib cage and change tension in the fingers. For example, the glance can leave the lamp before the fingers relax. Clamp to the end poses outside a track. With K short keys, a direct scan takes O(K) time and constant extra space per control. The next drawing never depends on playback order.
- **Sample the line.** Use a one-based film frame and a zero-based local cue. If the line starts at 101, frame 101 reads cue 0. Read the last cue at or before the local time. Preserve short closures. A sealed lip closes even between two vowels. Return control to the listening pose at the exclusive end. Use the recorded sample count to place the next line after the pause. At 48 kHz and 30 fps each frame contains 1,600 samples. Round a partial final frame up. A scan of C cues costs O(C) time and constant extra space per sample. Store O(C) cue data once per performance.
- **Keep the take.** Validate the voice files and their timing before use. Keep the audio out of the individual frame recipes. Store recordings as ordinary project files in the existing catalog. Match restored data by digest. For F frames with L levels and B bytes of audio, the record count grows as O(F × L) and audio storage as O(B). Bound working images by the batch size. Abort the affected output on a mismatch and retain the prior film.

## Approved test cases

| Acceptance check | Evidence and expected result |
| --- | --- |
| Story and continuity | Draw the opening exposure. Its full picture matches the last frame of Chapter IX before encoding. Review the ending, both sides of each cut and the film at speed. |
| Same action, two intentions | Sample both silent takes through the public scene interface. Check identical camera, light, scene clock, partner and main action. Verify differences in gaze, lid timing, breathing and fingers. Seek out of order. Inspect the actual drawings and the blind viewer response. Revise if unclear. |
| Construction and contact | Inspect three-quarter eyes, bridge, full lid closure, cheek and lip shapes. Check the handle, feet and clearance during the visible action. Compare lines and detailed color. |
| Dialogue | Test cue zero, the last sample, an exact closure, rounded and open vowels, listening, the gap and reply. Compare the two readings at speed. Verify that the WAVs differ and that the words and speaker match. Reject bad timing, invalid ranges and mismatched recordings. |
| Storage and playback | Render a short range and the complete film. Restore the separate takes and compare their bytes and cues. Check generated layer hashes, a native shot with its sound, every encoded frame, running time, captions, seek and playback. Compare project size with restored layers. Exercise previous scenes and the regression suite. |

A matching picture or sample hash proves reproducibility. Only a viewer can judge the meaning of the pause. Record viewer feedback separately. Record remaining limits on contact sampling and interpretation.

## Review history

The owner approved keeping editable voice takes on 29 December 2026. The owner chose “Approve the design and test cases” for Two Lights for Goodbye on 29 December 2026. This covers the two silent takes, spoken delivery, film and compact project checks above. Start with the silent version.

The first silent comparison, *Two Pauses*, kept 150 pairs and all 1,650 other layers the same. The owner responded “unclear”. The control test passed, but the difference in thought did not read. The revision keeps both wrists, the task and the shot fixed across takes. It changes the head turn, a sustained glance, the duration of the blink and finger tension. Both takes now include the end of Ama's earlier action. The second comparison also withheld both directions.

The second silent comparison, *The Second Look*, contains 438 frames. The owner saw the two reactions before hearing Oru speak.

The owner wrote “She looks like she had an Idea but was convinced it wouldn't work”. That describes a specific thought. A follow-up question asked which take this described.

The owner added “She looked at Ama hopefull for a bit then later shook her head looking dissapointed”. Only the first take contains the head shake. This identifies one reaction by its movement. It is an inference from the description. *On the Deck* isolates the other shot with the full lead-in, 264 frames at 30 fps. The question asked what Oru was about to do.

On the isolated second take the owner wrote “She's about to say she has an Idea?” The first version of the idea dies with the shake. In the second she seems ready to say it. This is evidence that this viewer could read the change in intention. The owner did not name concern for Ama. Treat that part of the silent performance as open to interpretation. In the film Oru follows Ama’s lowered hand with her eyes, holds her look, and offers a way back. Ama starts twice before she can explain. The glint later gives Oru a different idea.

Both readings use the same words and the same stock Sound voice. An incorrect word on the second pass led to a dialogue edit. The final second reading combines the start and end from the softer take with the correct middle words from the other recording. The first holds after “could”. The files for editing contain the three isolated lines before the location mix. They run for 58, 46 and 101 frames with partial final frames rounded up. The spoken comparison follows the same order as *The Second Look*. The film uses the second reading. The first frame of each reading is 586. The reply follows the end of each recording by 38 frames. The first pass from Rhubarb treated part of the breath as speech. The corrected frame cues override that pass and keep lip contact for each B.

The jaw test caught an unwanted clench. The old drawing showed a gap of only 0.0043 head heights between the teeth on a vowel. Earlier hinge motion opens the lower arch during speech. The upper arch stays fixed. The ordinary expression controls resume in the pauses. The first check of the close-up also found 17 intervals where Ama’s index finger came too close to Oru’s coat. The revised path draws her hand back as she turns. The 71 affected poses and 70 intervals passed the revised check.

## Test and review

Use the [scene guide](../../examples/life/farewell/README.md) for the drawing rules, frame numbers and tests. Use [compact production](../COMPACT-TAKES.md#direct-the-offer) for the complete selected offer and recovery. All frame numbers start at 1. In the OpenToonz excerpt, row 1 is frame 580. The B falls on rows 33 and 34.

- **Standards.** The first review identified five arguments in the wheel sound function. Grouping the cadence reduced this to three. Mixing again gave exactly the same samples.
- **Spec.** The first recovery test reproduced a fault. A damaged timing sheet could block the storage command before it read a saved project. Recording access now runs only when needed. The second test stops a film with the wrong samples before drawing. Saving also checks the samples again. Both tests passed.
- **Picture.** All 300 sections agree with their drawing records. The opening matches the prior chapter in the full composite and each of its 12 levels. The 1,800 pictures are distinct. Both Oru and Ama use detailed construction in color. The 4K master has 1,800 frames at 30 fps. The working levels use 1920 × 1080 pixels.
- **Sound.** The final 4K copy decoded to the end. The three isolated takes are separate from the stereo mix. Compare the two spoken readings in *The Offer*. For an edit, use `storage source` with the catalog, or use the isolated WAVs and timing in the scene folder.

## Final verification

### Standards

One initial finding, one correction and zero open findings for the Phase 10 changes. The revised wheel mix has the original sample hash. New engine functions and the offline player use at most three parameters. The player separates the comparison controls from the drawing and source selection. Some existing scene renderers and command handlers exceed the project’s function length guideline. This chapter adds the new scene to those handlers. It keeps its construction, timing and performance rules in the new modules.

### Spec

One initial recovery finding, one correction and zero open implementation findings. The viewer feedback above supports different intentions. It leaves the exact emotion open. The results apply to this film, the listed studies and the checked camera paths.

- **Drawing and motion.** The film has 17 shots. The first frame matches the end of Chapter IX. Each of the 1,800 decoded 4K frames matches its corresponding encoded section. All 299 joins passed. A separate redraw of 34 full 4K images across the 17 shots matched the original uncompressed pixels. For Oru and Ama the offline viewer compares line and color drawings from six identical poses. The installed drawing skill reproduced frame 616 in both passes with one pose record.
- **Contact.** The complete check covered 1,242 deck frames and 1,239 intervals. It found no errors at the grip, feet or modeled clearances. The 558 exterior frames have separate picture checks. The contact check cannot assess every fold of clothing.
- **Acting.** The first silent comparison was unclear. The second held the camera, action, partner, light and eleven other levels fixed across 150 pairs. The chosen film reproduces every paired exposure of B. A fresh edit of A reproduced the earlier audition’s 900 layer hashes over frames 580–654. The mixed recordings start at their intended samples in both movies and the spoken study.
- **Recovery.** The compact film is 16,269,312 bytes. Its editable contents total 3,537,917,863 bytes. This saves 99.54% by logical file length. The movies and the separate OpenToonz scene are outside this comparison. Verification regenerated all 21,600 images across the 12 levels. It checked all 1,810 stored files. Nothing was skipped. Export from a checkout missing the timing and dry takes recovered 592 matching files. A single changed voice sample caused a clean rejection. Four earlier catalogs retained their hashes across 256 checked drawings and eight revisions.
- **OpenToonz.** The 60-frame excerpt has 720 HD raster drawings and a stereo track. The drawings and 96,000 stereo sample pairs match the source. OpenToonz rendered all 60 frames. The native composite and encoded HD version have a mean structural similarity of 0.9939 on a scale with 1 as an exact match.
- **Playback.** AVFoundation played the six movies to their last samples. The offline player passed in Chrome and WebKit. A Chrome test paused once at frame 630 with no media error. The cause remains unknown. Independent plays of both resolutions reached the last frame without pauses or dropped frames. A deliberate pause at 20.97 seconds held the position and resumed to the end. WebKit reported one dropped display frame in the silent study and none in the feature film. Two fresh plays of the study reached the end with no dropped frames.
- **Regression.** Both TypeScript checks passed. Vitest passed 2,014 tests across 226 suites, including 41 for this feature. No tests were skipped. The installed skills found OpenToonz and the new `speakingjaw` guide. The animation skill verified the 24 drawings on Ama’s closed and open frames.

### Repeat the checks

From the SVG Agent root, run the 41 tests in the [scene guide](../../examples/life/farewell/README.md). For the full regression suite, set `VECTORCRAFT_CLI` to the local VectorCraft executable. Use `npm test -- --no-cache --minWorkers=1 --maxWorkers=1 --testTimeout=180000`. For the short storage check, set `FILM` to the folder that contains `Take.sqlite`. Use a new folder for any drawing you save.

~~~sh
node --import tsx cli.ts storage verify "$FILM/Take.sqlite" --name main --frames 612,616 --jobs 1
skills/svg-agent-animate/scripts/animate.sh storage verify "$FILM/Take.sqlite" --name main --frames 730,734 --jobs 1
skills/svg-agent-draw/draw.sh construct farewell film --frame 616 --pass lines --out Goodbye-line
skills/svg-agent-draw/draw.sh construct farewell film --source Goodbye-line/source.json --pass color --out Goodbye-color
~~~

Each verification should check 24 images and skip zero. The two draws have the same `world` value. In the release, open `Studio.html` and use **Voice takes** → **From line to color**. The first closed frame for the B sound is 623 for Oru A, 612 for Oru B and 730 for Ama. Use **Show frame** to check the drawing against the performance. The release includes `Production.json` for the shot list, `Checks.json` for evidence and `Read me.md` for the editing steps.
