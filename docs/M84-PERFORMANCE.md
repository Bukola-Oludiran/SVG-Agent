# M84 · Controlled performance retakes

**Phase 7 · baseline 1ba838d · 24 fps · independent review pending**

Start at frame **478** in Three presses. The switch has started its third descent. The original fingertip is still above it. In the solved take the finger travels with the switch. Both versions bottom out at 481. An impact-frame check alone misses most of the fault.

## Reproduce the trial

Run from the SVG-Agent checkout with its installed Node dependencies, Playwright Chromium, FFmpeg and ffprobe. Choose a new output directory. The standalone run needs no film archives or network.

```sh
node --import tsx scripts/performance/trial.mts output/m84-local
npm test -- --no-cache test/performance-trial.test.ts
```

Open `output/m84-local/index.html` offline. This run includes the actual arm and switch on a plain background and the M49 handoff. The arm fixture comes from the original *Skip Ad* short. The cuts, button path, camera, arm and timing belong to this production test. Keep the original groups and IDs for a controlled comparison. No voice model or third-party cartoon artwork is in the fixture.

For all 12 scenes, supply a directory containing the four Studio ZIPs named in [the inventory](../examples/performance/phase-7/inventory.json). The runner can also read the matching extracted folders. When using ZIPs, install `unzip`. It reads the two named JSON members without extracting the archive to disk. The SHA-256 values pin the original film and the audio project. Edited copies require a new baseline. Use only trusted local projects.

```sh
node --import tsx scripts/performance/trial.mts output/m84-full /path/to/archives
```

To run the first slice alone, supply the extracted `Skip-Ad` folder with `film.json` and `studio/film.project.json`.

```sh
node --import tsx scripts/performance/trial.mts output/m84-one /path/to/Skip-Ad press
```

The optional sections are `press`, `arms`, `acting`, `weight`, `lagos` and `sky`. Each section needs a new subdirectory. After running all six under the same parent, use `report` as the section to assemble the comparison. A partial capture must be rerun in a fresh directory. Keep about 2 GB free for a full run. The generated PNGs, audio, videos and original archives stay outside Git.

### What to inspect

1. Open `index.html`. Select **Blind shuffle** before playback. It randomizes the labels and hides the findings. It cannot make the creator an independent reviewer.
2. Watch at normal speed with the sound off. Record what the character does and which detail draws attention. Allow “unclear” or “no difference”.
3. Enable sound for the dialogue scenes. Use **Key frame**, step one frame at a time, then replay at quarter speed. Use **Single view** for the closest crop. Export notes before closing the tab.
4. Inspect `evidence.json`. It records inputs, timing, changed frames, measurements and failed controls. Per-take `samples.json` files contain PNG hashes and the selected screen-space marks. `film.json` holds each isolated visual shot with its original motion clock. Audio comes from the full matching project and is sliced before encoding. The handoff and compact arm fixture are silent.

Frame numbers are zero-based. End frames are excluded. The two HTML video decoders are for review. Numerical comparisons use the SVG-Agent Film player, exact seeks and lossless PNGs. Every take rechecks the last, first and middle frame. Production captures use the fresh SVG procedure and disable partial rasterization. An early 960 px arm capture differed on a repeat seek at 147. The 1920 px rerun passed. Keep this distinction when comparing renderers.

## Findings from the full run

The run produced 26 takes and 1,995 frames across 12 scenes. Original and replacement takes share shot timing, camera and a digest of the same PCM segment. The hold and visibility tests intentionally include faulty copies. Use them to test diagnosis.

| Study | Observation | Decision |
| --- | --- | --- |
| Switch, 459–485 | Original and split-only each miss the marked point by up to 68.074 px across 11 contact samples. The solved take peaks below 0.001 px. All three low frames and the button travel stay fixed. | Reuse the two-bone solver. Expose the final path and the missed intervals in M85. |
| Revelation, 87–206 | All original tips reverse at 163. Eight offsets spread reversals from 163 to 181. The second segment delays each by another eight frames in this take. Base differences stay below 0.001 px. | Try timing offsets first. More delay has no proven artistic advantage. |
| Tap, 361–385 | Only frames 361–370 change when the mitten reaches the NO TIP label two frames later. The real channels are `raeright` and `refusal`. | Preserve the simple cutout. The earlier crossing button uses different tracks. |
| Reason and Paywall | A single head accent and a listener's change of attention replace the repeated nods. Reason crops out most of Oz. | Review Vee's rhythm in Reason. Compare the two reactions in Paywall. Start with direction. |
| Timeout, 666–756 | The generic analyzer warns about stillness in both takes. The listener holds through 694–725 and changes jaw angle after 729 only in the original. | Scope a pause by actor, channel and expected release. The M84 check is specific to this listener. |
| Oga and CareerChange | Restoring the wave obstruction changes 262–267. The early costume switch changes 360–365. | Evaluate visible overlap. A present pupil or costume key does not establish readability. |
| Silence, 947–973 | A six-frame delay to the glance changes only 952–954. The blink covers the rest. | Preview affected pixels before approving a timing change. |
| Parcel, 0–215 | Both actors retain their supports and grip below the 0.05 document-unit tolerance. A forced 160-unit displacement at 153 causes the first unreachable sample at 147 during interpolation. | The current body solver handles both takes. Ask a viewer which load looks heavy. |
| Ask and Signal | One needle key changes 325–341. Omitting both emitters changes all 96 frames of the next shot. | Keep the needle edit local. Check atmosphere at every cut. A fixed hand does not test a moving grip. |

### Method and limits

- **The press.** A preserves the original source. B splits the shape into sleeve, forearm, palm and finger and retains the original translation. C uses the same split artwork. The 27-frame chart specifies fingertip goals, wrist angle and index rotation. The current solver targets the wrist. The screen test independently projects the finger edge and a chosen point on the moving button face. It does not measure physical pressure or minimum distance to the entire outline.
- **Corrections.** One construction pass split the arm. The first bend opened a gap in the sleeve. A fan of overlapping fabric shapes repaired it. The first contact schedule missed 478 and 479. Extending the last contact window caught the start of button travel. The three lows stay at 468, 473 and 481. The split preserves the rest silhouette closely, with small edge differences where the strokes meet. The original shoulder mark travels with the drawing, including its offscreen entrance. Its total displacement is not a measured anatomical dislocation.
- **Calibration.** Actual 1, 2 and 4 px screen offsets at 468 measured approximately 0.9998, 1.9998 and 3.9998 px. The press uses a 2 px contact tolerance and a 1 px root limit. The arm study also tests a 4 px fault injected into a copy of a sampled trace. Only the press offsets run through the renderer.
- **Arms.** The offset test keeps the reveal through 104. The jointed take uses overlapping clipped copies of the same ribbon and the existing lag spring. Tip direction is measured against the base after frame 135. The parent uses uniform zoom. A changing camera roll or unequal scale would need a separate reference transform. This short cuts before full settling. Do not infer a general settle time.
- **Scale.** Switch and Revelation use 1920 × 1080. Other review movies use 960 × 540. Body errors come from the body solver in document units. The player checks do not infer anatomy, visibility or viewer attention from coordinates. Numerical and visual approval stay separate.
- **Cost.** Each take reports capture time, including the three repeated seeks. The full comparison ran in sections with concurrent rendering. The three full press captures took about 5.8, 5.7 and 6.6 seconds. The compact fixture differs in complexity. These times are local observations. They exclude writing the art, voice work and video encoding.
- **Use.** The full movies and voice recordings are local demonstration assets. Keep *Waterfront Property* noncommercial. The hawker uses [Meta MMS Nigerian Pidgin](https://huggingface.co/facebook/mms-tts-pcm), published under [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/). The Studio projects retain their respective voice and source notes. No model weights ship with the runner.

## Next decision

Build M85 around one missing measurement. Trace a point in the hand, its screen position and its position relative to the moving button. Link each missed interval to a scrubber. Use a camera pan and an occluded fingertip as controls. The trial's fixed SVG marks and knowledge of this shot are intentionally narrow. General support for reused shots, masks, path rigs and meshes belongs to M85.
