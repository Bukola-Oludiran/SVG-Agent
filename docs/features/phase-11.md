# Phase 11 • Keep the line alive

**Feature complete • The owner approved the design and test cases on 29 December 2026. I verified the release on 30 December 2026 UTC.**

## The Shadow Line

*A Song for Six · Chapter XI*. Open on the last drawing of *Two Lights for Goodbye*. The whales recede. A gap opens ahead of the express. A bright lantern cannot open the way. As it swings across Sena, she sees what the light has hidden. Oru, Ama and the mechanical kingfisher try her idea.

Tell the story in detailed color, with silent acting and original location sound. Use the moving light as part of the action. Give the viewer time to see the cause before the effect. Deliver the full film at 30 fps in HD and 4K, a matched motion study, a local player, a compact project and an editable OpenToonz excerpt. Exact timing, staging, color and framing are artistic choices.

## What must read

- In one continuous shot the lantern crosses Sena’s face in the camera view. Part of it passes behind her projecting visor. It swings clear again. Keep the lantern physically clear of her head.
- Preserve her eyelid, jaw, cap rim and glove at normal speed, including at small size. Preserve the shape of the cheek and nose as light crosses them. Count a real cover, turn or blink separately from a lost mark.
- Give the same exposure three finishes. Show line work alone, flat color and full color with moving shadows. Keep the camera, action, contact, hidden surfaces and timing the same.
- Keep the earlier films and their recovery paths intact. Use the [approved local architecture](../architecture.md). No change to who owns source data, the catalog format or the runtime. A general retake tool belongs to a later phase.

## Drawing design

| Owner | Input | Result and boundary |
| --- | --- | --- |
| `examples/life/umbra` | Film frame, starting at 1 | Sample the shot, camera, action, light and sound cues. The scene owns timing and design. The same score drives the study and the film. |
| `src/construction` | Posed surfaces and strokes, view, light and finish | Reusable rules for moving ink and shade. Resolve cover by depth. Bind line weight to the feature and its position along the stroke. Apply light to the visible forms. Keep the new treatment opt-in. |
| `src/tools` and the scene | `construct umbra film` with a frame, pass and output, or a check range | Export a drawing and recipe. Report movement and visibility separately from drawing quality. Reject unknown passes and out-of-range exposures. |
| `storage produce --scene umbra` | Selected frames, local source and mix | Use the existing compact path. Record how to redraw each level. Keep a bounded set of temporary pictures while encoding. Use the existing verify, source and restore tools. |

~~~mermaid
---
title: SVG Agent • Phase 11 • One exposure, three finishes
---
sequenceDiagram
  actor Artist
  participant CLI as Local CLI
  participant Score as Chapter score
  participant Draw as Construction
  participant Film as Compact production
  participant Store as Local SQLite
  Artist->>CLI: Choose frame and finish
  CLI->>Score: Validate and sample time
  Score->>Draw: Pose, lamp, camera and light
  Draw->>Draw: Resolve depth, mark weights and shadow shapes
  Draw-->>CLI: Drawing levels and checks
  CLI-->>Artist: View or compare the exposure
  Artist->>Film: Produce the color sequence
  Film->>Score: Request the same exposures
  Score-->>Film: Drawings and frame records
  Film->>Store: Sources, mix and redraw records
  Film-->>Artist: Film and requested editable frames
  Note over CLI,Store: All files stay local. Solid arrows request work. Dotted arrows return results.
~~~

Use a pure frame sample. No previous drawing is required. A stroke keeps its pressure along the original curve when an object hides part of it. For example, when a rim hides its middle, each remaining piece keeps the weight it had before the cover. If the entire stroke disappears, show no stray tip. Classify that interval by what covered it. Resolve the lamp and face in the same view. Separate the warm light and cast shadow from the shape of the face. Filtering adjacent finished images would smear new edges and require earlier frames during a restore.

Use named features, sampled curves, projected surfaces and a bounded depth buffer. Work per exposure scales with the sampled marks, surface coverage and pixels in the drawing buffers. Memory depends on one exposure per worker and the short encoding batch. The compact index grows with frame count. Keep any exceptional full-size drawings to the requested edit and review samples.

## Approved test cases

| Check | Evidence for acceptance |
| --- | --- |
| 1. Carry a mark | Cover the middle, cover all of it and uncover it. Compare the surviving weights and endpoints. Request a frame out of order. It must give the same result. Old scenes retain the original treatment. |
| 2. Move the light | Freeze the pose and camera. Change lamp direction. The shadow must move. Check the cheek and nose against identical construction and line work. Look for false mouth shapes and disconnected edges. |
| 3. Cross and clear | Inspect the front crossing, actual visor cover and release on the printed shot. Check for contact errors on the path and between poses. Challenge the check with a deliberate overlap. Separate justified visibility changes from flicker. |
| 4. Compare the finishes | Synchronize lines, flat color and full shadow for the complete shot. Compare the motion and level registration. Inspect the lid, jaw, rim and glove at speed and small size. Review the frames around each transition. Record visual limits. |
| 5. Follow the story | Match the previous closing frame. Check screen direction, gestures, held props, cuts and cause and effect. Inspect the rendered shots and listen for sound cue errors. |
| 6. Produce and recover | Reject invalid input. Test the compact path, redraw from the saved project, compare recorded levels and render a sample from the editable OpenToonz scene. Verify both movies through their last frames, including sound, and check the offline player. Record disk use and run regression tests. |

## Decision

The owner chose “Approve the design and test cases” on 29 December 2026. The local architecture is unchanged. Start with a partially covered stroke.

## Generation

The first failing example hid the middle of a weighted stroke. The initial code treated each surviving piece as a new stroke. The moving-ink option now measures the original stroke, clips at changes of depth and applies the original pressure. The same option enables a light view of the posed surfaces. Earlier scenes use their previous settings.

The score has 17 shots. It uses the existing compact catalog and 12 film levels. The first exposure calls the previous closing drawing. The same posed pendulum shot supplies each finish. The signal and Pip share a feather pose. The ribs of the span meet at the middle. There are no dialogue takes in this chapter.

## Integrated tests

Use the SVG Agent root. Create a new working folder for each output.

~~~sh
node --import tsx cli.ts construct umbra film --frame 1 --through 1800 --check --json
node --import tsx cli.ts construct umbra film --frame 623 --out Visor
node --import tsx cli.ts construct umbra film --source Visor/source.json --pass lines --out Lines
node --import tsx cli.ts construct umbra film --source Visor/source.json --pass flat --out Flat
node --import tsx cli.ts storage produce --scene umbra --take Visor/Take.json \
  --first 620 --last 640 --effects --verify-all --width 1920 --cels 1920 --out Sample
node --import tsx cli.ts storage verify Sample/Take.sqlite --name main --frames 623
~~~

See [the shot guide](../../examples/life/umbra/README.md) for file names and the limits of the visibility check.

## First review and corrections

The initial standards review found three issues. The cabin adapter passed four arguments to a callback. The stroke, contact and sound loops had deep branches. Two test files nested assertions inside callbacks. The revised code groups the sample data and names the boundary, sound and test operations separately. The original integration functions keep their public interfaces.

The independent review of the design found one gap. Restoring the picture levels and repeating a single pose left the complete study dependent on a separate production script. The new [study command](../../examples/life/umbra/study.mts) travels with the source. It compares the depth grid, surface identities, camera and projection for each finish. It saves three clips and a small record. A mismatch stops the print.

The tests for the exported recipe and matched study failed before the change. Both passed after the change. The revised sound and caption generators reproduced the first mix and captions byte for byte. The first full test run in staging lacked five sets of existing fixtures. The five affected suites passed with their original input files. I then ran the entire suite in the installed tree. All tests passed.

~~~sh
node --expose-gc --import tsx examples/life/umbra/study.mts Study-check 620 625
./node_modules/.bin/tsc --noEmit
./node_modules/.bin/tsc --noEmit -p examples/life/umbra
./node_modules/.bin/vitest run --no-cache --minWorkers=1 --maxWorkers=1 --testTimeout=180000
~~~

For the complete study, omit the two frame numbers and choose a new output folder.

## Verification in the installed engine

The [chapter guide](../../examples/life/umbra/README.md) identifies the drawing, shot and recovery commands. The [drawing exercise](../../skills/svg-agent-draw/references/umbra.md) explains how to check an eyelid or a shadow that appears to change the shape of a cheek. In the delivery folder, open `Studio.html` to view the 17 shots. `Read me.md` gives the recovery commands. `Production.json` lists the frame ranges. `Checks.json` contains the measurements.

### Standards • 0 open

I compared the 76 changed paths with the initial worktree at `5b541a1fe802537c84d23c55266fe37a2410e627`, including existing uncommitted work. I checked the four skill installations against the reviewed copies. The source captured by the project matched the installed renderer. All 2,693 other files in the initial comparison retained their hashes.

The three initial standards findings are closed. Both TypeScript checks passed. The installed test suite passed all 2,054 tests in 238 files, including 40 tests for this chapter. No test was skipped. The original long registration functions remain a maintenance risk. When adding a camera, check its name, range and level order in the command, compact project and OpenToonz scene.

### Spec • 0 open

The saved study closes the original repeatability gap. I ran the following checks against the approved design.

| Case | Result and way to check |
| --- | --- |
| 1. Carry a mark | [The stroke test](../../test/construction-moving-ink.test.ts) preserves widths of 2 and 3 at the two new boundaries. Full cover removes the stroke. Full release restores it. I checked 316 earlier picture levels across nine revisions in five projects. All matched. |
| 2. Move the light | [The fixed portrait test](../../test/construction-signal.test.ts) changes the light and compares the rest of the drawing. I also tested the six actual poses in `Where the Light Falls.jpg`. Depth, visible surfaces, line work and flat color remained identical within each row. Only the light group changed. |
| 3. Cross and clear | [The contact tests](../../test/construction-umbra.test.ts) caught an overlap at a pose and a jump through the head between two clear poses. The film passed on 798 poses, 791 intervals and 3,060 grip samples. Inspect the crossings at 552–572 and 683–711. The visor covers part of the lantern at 612–643. The contact checks use modeled shapes and straight paths between poses within each shot. |
| 4. Compare the finishes | Run the study command above. All 210 views shared the same projected surfaces, camera and depth in all three finishes. The 630 redrawn SVGs, source images and decoded study frames matched. In **Light study** choose **Behind the visor** and press **W**. At 320 pixels, flat color showed a short contrast dip on frame 696. The rim covers a lash. Step through the adjacent frames. No measured mark in the finished film showed this dip. |
| 5. Follow the story | [The opening test](../../test/construction-rejoin.test.ts) compares the drawing and twelve levels with the previous ending. The full-resolution pixels also matched. Inspect the two flashes, the first catch, the held light and the bridge. At 1150–1151 the fast change of brightness follows the wing over the dial. I checked the direction, contacts and timing of the pictures and sound. The story assessment is my own. |
| 6. Produce and recover | The 21-frame `Sample` above reproduced the 252 corresponding HD levels with sound and captions. The saved renderer verified all 21,600 levels and 1,807 stored files in memory. A separate restore supplied OpenToonz with frames 529–738 and 336,000 stereo sample pairs. OpenToonz rendered all 210 frames. Row 95 corresponds to film frame 623. |

### Playback and disk use

The 60-second film has 1,800 distinct pictures at 30 fps. Every decoded 4K frame matched its original movie section in order. Both resolutions reached the end in Apple AVPlayer, Chrome and WebKit. The local player displayed all 28 sound captions in both browser engines. On the final pass, Chrome reported no dropped frames. WebKit reported two in HD and one in 4K. Those counts describe playback on this machine. The separate file check decoded all 1,800 frames at each resolution.

Early WebKit runs sometimes paused a silent study. The player now mutes the study explicitly and restores the film’s sound setting. Twelve consecutive plays of the revised study reached the end. I also forced an interruption in each browser. **Resume** continued the shot at its previous position.

The editable project takes 15.88 MiB in `Take.sqlite`. A full expansion would take 4.09 GiB of file data. This saves 99.62% for the editable project. It excludes the installed tools, movies, player and separate native excerpt. I verified the full project in memory because a full disk restore would exceed the available space with the reserve.

For a short check, use the SVG Agent root and set `FILM` to the delivery folder.

~~~sh
FILM="$HOME/Documents/Codex/2026-12-17/cl/outputs/The Shadow Line"
node --import tsx cli.ts storage verify "$FILM/Take.sqlite" --name main --frames 561,623,724 --jobs 1
node --import tsx cli.ts storage restore "$FILM/Take.sqlite" --name main --out Shadow-full --plan
~~~

Expect 36 verified levels in the first command. The second command estimates a full restore without expanding it. The delivered clip uses 12 raster levels in OpenToonz. Seven carry paint in this shot. Sena and the lamp share `Front` to preserve the overlaps. For a change to their motion, use [the swing](../../examples/life/umbra/swing.mts) and print a new take.
