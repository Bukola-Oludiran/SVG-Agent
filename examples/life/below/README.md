# The Bird Below

*A Song for Six · XII · 1,800 frames at 30 fps*

Pip folds his wings. His shadow keeps flying. Oru covers the lamp. When a beak taps twice from inside the window, Ama has to choose whether to answer.

## Direct the answer

Run the commands from the SVG Agent root. Use Node with `node:sqlite`, the locked dependencies, Python 3 with NumPy and SciPy, FFmpeg and ffprobe. Give each export a new directory. Set `--jobs 1` if memory is limited.

1. Draw the first tap. The film starts at frame 1.

~~~sh
node --import tsx cli.ts construct below film --frame 790 --out Key
~~~

2. Print a passage that spans both cuts. The new folder includes a compact catalog with the take named `main`. The `glass` camera uses 12 levels. The movie width and the editable layer width are independent.

~~~sh
node --import tsx cli.ts storage produce --scene below --take Key/Take.json --first 721 --last 900 \
  --width 1920 --cels 1280 --effects --jobs 1 --out Window
~~~

3. Inspect the proposed edit. The plan lists the shots, levels and sound cues. It leaves the catalog unchanged.

~~~sh
node --import tsx cli.ts storage retake Window/Take.sqlite --base main --name late --answer-delay 6 --plan
~~~

4. Save a second performance. The delay is an absolute number of frames from the original performance. It must be an integer from 0 through 12. To return to the original timing from `late`, use 0 and a new name.

~~~sh
node --import tsx cli.ts storage retake Window/Take.sqlite --base main --name late --answer-delay 6 --jobs 1
~~~

5. Play the change. [The preview tool](preview.mts) writes `Preview.mp4` and a frame record. When the take includes effects, the movie has stereo sound and `Preview.vtt` contains the captions for this range. Substitute `main` and a new directory to see the other performance.

~~~sh
node --expose-gc --import tsx examples/life/below/preview.mts Window/Take.sqlite late Listen 721 900 1920
~~~

For an existing two-take project, go straight to step 5 with its path. Select a recorded range and a width from 320 to 3840 in multiples of 32. Use the matching local engine. The tools compare the renderer and runtime to the source in the catalog. They never run code from an untrusted project.

## Watch the cut

[The shot list](chapter.json) holds the cue links and first frames. [The score](score.mts) keeps the camera, moving train, question and iris on film time. The hand, key, rings and answering bird use action time.

| Event | main | late |
| --- | ---: | ---: |
| Question | 581, 606 | 581, 606 |
| Decision starts | 731 | 737 |
| Cut to hand | 781 | 781 |
| Key strikes | 790, 815 | 796, 821 |
| Cut below glass | 833 | 833 |
| Chirp | 852 | 858 |
| Settled | 884 | 890 |

The first and last poses are holds. The six-frame edit can affect frames 732–889. A frame spans 1,600 stereo sample pairs at 48 kHz. [The sound editor](../../../src/film/storage/below-media.ts) removes the original reply and adds it back 9,600 pairs later. The wheels and wind continue. The catalog keeps the full mix, caption file and cue record even for an excerpt.

## Inspect the work

- Run `node --import tsx cli.ts construct below film --frame 796 --answer-delay 6 --check`. The gap between the tip and the glass should be zero within rounding. Add `--through 822` to check motion. Contact checks use the modeled solids and straight paths between adjacent poses.
- Add `--pass lines` or `--pass flat` to a drawing command for a character shot. Use `--layers Front,Crystal` to isolate the figure and glass. `--source Key/source.json` reopens a drawing recipe. Redraw a contact from the pose for each angle.
- Run `node --import tsx cli.ts storage verify Window/Take.sqlite --name late --frames 796,821,858` to regenerate the selected layers and compare their hashes.
- Run `node --import tsx cli.ts storage shot Window/Take.sqlite --name late --frames 721-900 --out Edit --plan` to estimate the OpenToonz export size. Replace `--plan` with `--agent /path/to/OpenToonz/agent` to write it. Use a different folder for each revision. Each scene starts on local frame 1. PNG filenames retain film frame numbers.

A painted PNG can replace a level through [a saved overlay](../../../docs/COMPACT-TAKES.md). The retake preserves independent work. It stops if it would replace a different painting. Start from the unpainted take in that case. Check the changed drawing before you paint it again. Keep custom sound edits separate. The retake supports the authored cue links in this chapter.

## Check depth through a camera move

This drawing revision uses the same 1,800-frame clock. The late performance still uses `--answer-delay 6`. A previously saved take carries its original renderer. Use that source to restore the previous look.

Print the housing, Pip and the copper hatchling at a held pose. Use a fresh output folder for each direction.

~~~sh
node --import tsx cli.ts construct below depth --azimuth -33 --elevation 9 --width 1920 --out Near
node --import tsx cli.ts construct below depth --azimuth 90 --elevation 0 --width 1920 --out Edge
node --import tsx cli.ts construct below depth --azimuth 147 --elevation 9 --pass color --out Reverse
~~~

Each folder contains editable SVG and PNG studies and `Depth.json`. An angle of zero looks at the lock face and the birds in profile. A negative quarter turn looks along their bills. The angle rotates the camera about each subject. The default pass removes lighting and gradients. The report lists the parts checked against the visible ink at that angle. At some angles a part is hidden or too narrow to check.

The report also gives the method for each registered part in the film. The [planner](../../../src/construction/camera-depth.ts) uses every frame of each shot at 3,840 × 2,160 for the shared 4K and HD art. The `error` field gives the worst separation of the proposed flat points in pixels. The `frame` field gives the first decisive frame. A contact or a change of visible side can require construction even below one pixel. These measurements test the proposed drawing method. They do not grade the finished artwork.

Keep the painted marks on their own surfaces and the sky on separate scrolling layers. The first shot retains the exact match to *The Shadow Line*. The figures behind the glass and the last shadows stay graphic. See [the camera study](../../../docs/features/camera-depth.md) for examples and checks.
