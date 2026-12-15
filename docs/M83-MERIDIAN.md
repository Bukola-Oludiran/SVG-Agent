# Meridian · The sun finder

An original sky navigator presents a brass sun compass. The profile of her cheek, the eye highlights, the hand around the ring and the diagonal of the scarf are hand-authored. The new portrait contains no reference geometry.

**Human feedback on the final stills.** The project owner ranked Solar Tide first, Meridian second and Nova third. They identified the hand holding Meridian’s compass as one clear advantage for Solar Tide. This is an overall ranking and a specific observation. The owner did not score the eight views individually or rank the anonymous finishes.

**Follow-up inspection by Codex.** The gesture needs revision. Solar Tide’s fingers bend at different angles around the earcup. On Meridian, three similar arcs meet the right edge of the compass. It is hard to see which fingers wrap behind it and where the thumb presses against them. The original review gave too much weight to whether the action was recognizable. A fixed grip in the motion proof preserves the drawing, including this weakness. For the next study, draw the palm and finger joints around the tilted rim, then check the contact and overlaps with the highlights hidden.

**Original model verdict.** Codex judged all eight views to meet the M71 criteria against Solar Tide. The matched trials split one preference each with six ties. This supports the use of both workflows. It gives no overall preference for the Phase 6 finish.

## Replay

Use the repository root with both historical commits available, the installed dependencies, Chromium, a writable local cache, a loopback port and FFmpeg. Choose a new output directory.

```bash
bash examples/illustration/phase-6/portrait/run.sh output-meridian
```

Open `output-meridian/index.html` offline. Compare A and B at full size and 112 px before selecting **Reveal workflows**. Enter your own preference and evidence for each view. Exporting saves a separate JSON ranking. The Solar Tide tab shows the model assessment. The motion tab plays the four-second proof and steps through individual frames. The two M71 pages in `review/anonymous` and `review/solar` also provide value, edge and crop location views. The anonymous M71 page starts unassessed. A relative preference and a reference-quality decision answer different questions.

The runner exports M72 at `86d3935` and Phase 6 at `1287491` into separate directories. It shares the dependency installation. `draw.mjs` imports each snapshot's brush code. The last argument selects draft 0, 1 or 2. The final files are `m72.svg` and `phase6.svg`. Keep the generator for pressure and nib edits. The SVGs contain expanded paths. Edit `source/` for motion and use the M82 shot builder to regenerate `built/film.json`. The movie is `movie/study.mp4`.

## Protocol and results

The [brief](../examples/illustration/phase-6/portrait/brief.md) records model settings, intent and the two-revision limit. The drawing uses one original underpainting, common pressure paths, a 1000-unit square, 1600 px stills, a 112 px proof and seed 83. Both versions use the same pose and manually placed material passes. The M72 control uses pressure outlines and calligraphy. Phase 6 uses tangent nibs for lines, a fixed chisel for reflections and spaced dabs for several highlights. This is a controlled comparison of finishing tools. It does not test two independent character designs.

The trial locked the brief, historical SVGs, Nova verdict and M71 questions before drawing. It drew a random order once and retained it in `lock.json`. The reviewer saw both finishes without workflow labels before recording the preferences. The reviewer also designed them and could recognize the marks. The full plan, both sources and display order determine the review ID. The runner rejects stale reviews. A digest records identity, not authorship.

| View | Model A/B preference | Original model assessment against Solar Tide |
| --- | --- | --- |
| First glance | Tie | Meets. Face, scarf and compass form a readable triangle. |
| Facial structure | Tie | Meets. The bright chin turns above the separate neck shadow. |
| Expression | Tie | Meets. The upper lid shades the teal iris and leaves the lower reflection bright. |
| Hair | M72 | Meets. The separate red sweeps read clearly. Solar Tide has more internal turns. The broken crown glint is too regular at high zoom. |
| Clothing | Tie | Meets. The band wraps the sleeve beneath the free scarf. |
| Line weight | Phase 6 | Meets. The strand across the cheek thins ahead of the mouth while the outer lock stays heavy. |
| Light and material | Tie | Meets. The rim catches a thin reflection beside the broad glass streak and softer skin. |
| Gesture | Tie | Meets. The thumb braces the near rim and the index catches the loop. The grip communicates more than the gaze. |

The full evidence and edit notes are in `assessment.json` and `ranking.json`. Review the crown dabs under M73 before reusing that finish. A continuous pressure stroke would be a better choice there. Use M79–M80 drawings for any larger turn that changes the silhouette.

## Work and cost

The shared first pass took 257 seconds through both renders. Revision 1 took 21 seconds. It moved the scarf higher, softened the forehead shadow and clarified the pupil, fingertip and nose. Revision 2 took 28 seconds. It exposed a lower shoulder band, added trailing locks and varied edge reflections. These local elapsed times include both versions. The common drawing and branches were written together. There is no separate author speed measurement. The number of pressure paths rose from 53 to 61 to 81 per version. The final SVGs each contain 417 paths and 154 ellipses including clipped shapes and repeated dial marks.

| One static rebuild, including three PNG sizes | M72 | Phase 6 |
| --- | ---: | ---: |
| SVG bytes | 362,645 | 771,134 |
| Seconds | 2.47 | 2.74 |
| Peak footprint in bytes | 317,663,336 | 502,282,984 |

These are single local runs. The Phase 6 SVG is about 2.13 times as large. The best next tool improvement is to simplify expanded nib paths within a checked pixel tolerance.

## Motion and failures

A 1200 px shot setting failed the M82 check against a 1000-unit view box. Matching the film size to the drawing fixed it. The first proof exposed a dark wedge on the half blink and a clipped scarf edge during a gust. The motion copy now clips a copy of the original iris at frames 17 and 20. Separate closed drawings replace the eyes at 18 and 19. An extra reach track keeps the streamer offscreen. The head nod leaves room at the crown. The still files and their ratings stay fixed. The small turn combines head rotation, shifted landmarks, far-eye foreshortening and lag in the ear pendant. The scarf uses rotation and stretch. A full profile and a simulated cloth fold remain untested.

The first replay read the pair ID from the wrong field. The type check caught the mistake. The corrected code uses `review.pair` and tests order and source changes. The motion export rebuilt with 96 matching lossless frame hashes at 1000 × 1000 and 24 fps. Chromium 149.0.7827.55 and FFmpeg 9.0.2 produced a silent H.264 movie. The model inspected the closed and half-closed eyes, scarf boundary, grip and turn. The interactive review passed playback, stepping, all eight crop selections, narrow layout and export checks. The owner’s feedback above covers the stills. A separate human review of the motion remains open.
