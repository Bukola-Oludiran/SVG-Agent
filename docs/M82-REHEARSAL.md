# M82 · Glassblower rehearsal

**Technical verdict** — Both skill sets finished the assignment. The new handoff made the edit repeatable. It did not establish a speed gain or a drawing-quality gain. Human art review is open.

## Method

Two independent agents started in separate empty work areas with one installed skill set each, a local checkout for tools and referenced documentation, no previous conversation, no reference art and no web. Both used the same default model and reasoning settings, a single pass and the same approximate seven-minute budget. The only task prompt difference was the working directory. The agents drew independently. Compare continuity within each pair. The two illustrations have different shapes, seeds and staging.

> Create an original five-second shot of a glassblower raising a luminous blue vessel to inspect it against the furnace. Use SVG-Agent, 24 fps, 1280×720, silent. Include a blink and a convincing grip. Deliver editable source, a playable movie and visual evidence. After capturing the original, change the vessel to amber and delay the lift by six frames. Keep the grip and lighting intact and leave the rest of the scene unchanged. Save both versions. Record command failures, missing guidance, workarounds, elapsed time for the revision, and explain your artistic decisions in a log. Report what you could verify.

| Evidence | M55.1 · Afterglow | M82 · Temper |
| --- | --- | --- |
| Staging | Stem under a gloved hand, profile behind glasses | Blowpipe held across the palm, forearm pivot at the elbow |
| Edit | Custom Python map of 15 colors and three nested arm tracks | 12 named attributes, seven lift keys via `shot revise` |
| Delay | First peak 56 → 62 | Lift extreme 61 → 67 |
| Blink | Frames 70–71 closed | Half 73, shut 74–75, half 76 |
| Time from revision start | 18 s to samples, 37 s through export | 14 s to build, 51 s through export |
| Built SVG per cut | 35,259 bytes, 281 basic shapes | 18,126 bytes, 185 basic shapes |
| Capture time summed from manifests | 25.030 s blue, 25.065 s amber | 20.086 s blue, 18.641 s amber |

Revision intervals are wall-clock observations. The earlier run started after blue sample capture while the original encoded. The later run had a finished blue export. Neither interval includes the final independent rechecks. The drawing and render costs vary.

## What changed and what failed

- Both agents authored original SVG. The earlier agent wrote its own nested retiming, probe and document comparisons. The new agent used a single lift group, separate eye drawings, the M79 exposure sheet and two built films. It still wrote a palette recipe, shifted probe times and drew its own mask for checking pixels. The new builder cannot infer those decisions.
- Vite could not create a temporary module in the read-only checkout. Both authors used private tooling copies. A sandbox blocked localhost on the first browser attempts. Approved local execution worked. The handoff now describes both requirements. A failed baseline shell glob for offline files and an early folder read were resolved by inspecting the actual entry point and waiting for output.
- The second agent initially looked for the draw wrapper under `scripts/`. The draw skill and handoff now give the exact path. A clean repeat produced identical SVG and thumbnail files. The first example check also looked for `film.mp4`. The exporter uses the film ID. The corrected example verified `movie/study.mp4` and the offline player from an empty folder.
- The rehearsal used the candidate skills before final path corrections and removal of duplicated M55 routing. The final installation passed all four drift checks. The worked example covered the draw, rig, animation, event and film commands. Its pivot error was below 0.00002 capture pixels in both versions. See [the command guide](SHOT-HANDOFF.md).
- The baseline flagged intentional flame and lid area changes. The second run flagged a deliberate 6% variation in flame area. A square animation preview changes the apparent scale of pixel offsets. Inspect the final camera for face clearance.

## Independent checks

All four movies decoded as 120 silent frames at 24 fps. Each pair used matching clocks, locked cameras and the same renderer. Playwright 1.61.0 used Chromium 149.0.7827.55. FFmpeg was 9.0.2. The review bundle retains hashes, manifests, contact measurements, the raw author logs and the edit files.

**Afterglow.** Thumb and finger gaps measured zero. The glass, rim and halo aligned at a six-frame offset. Protected source channels matched. Four protected rectangles matched across 98 frame pairs. Differences persisted on 22 frames after a fresh-SVG repeat, including face edges. Cause unresolved. The baseline does not meet pixel identity.

**Temper.** The palm, finger and vessel attachment measured zero gap at 17 probe times per cut. Elbow error stayed below 0.00005 capture pixels. The agent measured zero changed pixels among 80,660,324 compared outside the two moving outlines with conservative margins. The rightmost 70 pixels alone are an invalid guard because the vessel enters them on frames 0–45. The other three independent rectangles matched throughout. Hiding the lift group in temporary copies yielded 120 identical underlying frame pairs. Rebuilding both films from the source and recipe reproduced the two film files and all 240 lossless frame hashes. Repeat renders took 24.00 and 24.63 seconds. The command's reported peak footprints were 374,947,688 and 377,963,136 bytes. Baseline peak memory was not recorded.

## Before the M83 portrait

1. Resolve the baseline raster differences or isolate their source before treating strict pixel identity as a universal gate. Keep both the moving-region test and the hidden-group comparison.
2. Review the eye corners, grip and rim contrast at full speed and delivery size. In the model review, the dark rim helps separate amber from fire, but the blue glass reads faster. The two closed frames show no residual iris. Human approval is pending.
3. Lock one portrait brief, viewpoint, light and crop before comparing M72 and Phase 6. Score likeness and edge quality blind. These two independently composed studies cannot rank the drawing tools.
4. Budget time for original contour work, reflections, hair occlusion and hidden anatomy. This study used a rigid arm. It cannot establish surface tracking on a turning face or folding cloth. A shared gradient still requires an authored split. Measure peak memory in both portrait runs.
