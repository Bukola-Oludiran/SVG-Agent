# The Shadow Line

**A Song for Six · Chapter XI · 1,800 frames · 30 fps**

The express pulls away from the whales. The railway stops at a long drop. Oru tries the two flashes that carried her goodbye. Sena watches a small lantern swing across the cabin.

## Find the drawing

Use the SVG Agent root. Use a new output folder for each drawing. The film uses one performance and one camera track, `shadow`. The score starts at frame 1. Each row of [chapter.json](chapter.json) gives the first exposure of a shot.

~~~sh
node --import tsx cli.ts construct umbra film --frame 623 --pass lines --out Lines
node --import tsx cli.ts construct umbra film --source Lines/source.json --pass flat --out Flat
node --import tsx cli.ts construct umbra film --source Lines/source.json --pass color --out Full
node --import tsx cli.ts construct umbra film --frame 529 --through 738 --check --json
~~~

Each folder holds an SVG, a PNG, the take, the drawing recipe and a contact report. Add `--layers Front,Crystal` to isolate the captain and light. Use `--width 3840` for a 4K print. Request the two construction passes on character shots. Use color on exterior shots.

## Follow the lamp

[The arm](swing.mts) moves the lamp through a horizontal arc. [The cabin](cabin.mts) uses the same posed surfaces for the lantern, glove, face, cap and uniform. The light moves with the glass. Its housing cannot block its own source. A separate view from the lamp tests which surfaces receive light.

A line under the visor can disappear for a good reason. The [stroke sampler](../../../src/construction/life/moving-ink.ts) places the taper along the whole stroke. The [depth check](../../../src/construction/life/cover.ts) compares the two objects in the same grid. The [motion check](check.mts) measures contact at each pose and tests straight paths between adjacent poses within each shot. This check uses collision geometry. Inspect the actual print for fine overlaps, changes of tone and stray marks.

Watch 552–572, 612–643 and 683–711. The first and last intervals put the lamp in front of the face. In the middle interval the cap rim hides part of the lamp. These intervals use the full drawing grid. The contact command samples a smaller grid for speed. At a grazing edge the first or last pixel can differ.

## Repeat the matched study

From the engine root or a verified source export with its dependencies installed, run the [study script](study.mts). It uses FFmpeg and writes three 1080p clips plus `study.json` in one new folder. It holds a drawing only while it needs it.

~~~sh
node --expose-gc --import tsx examples/life/umbra/study.mts Finishes
~~~

Append `620 625` to print just those six frames. For each frame, the script compares the camera, depth, visible surfaces and placement across the three finishes. It stops on a mismatch. The report includes a drawing hash for each pass and counts for the visible glass, face cover and visor cover. These counts describe what is visible. Use the clips to judge the quality of a line.

## Print a compact take

~~~sh
node --import tsx cli.ts storage produce --scene umbra --take Full/Take.json --out Swing \
  --first 529 --last 738 --width 1920 --cels 1920 --effects --verify-all
node --import tsx cli.ts storage verify Swing/Take.sqlite --name main --frames 623 --levels Front,Crystal
node --import tsx cli.ts storage source Swing/Take.sqlite --name main --out Sources
~~~

Omit the range for the full minute. Use `--width 3840` for the master. NumPy and SciPy produce the stereo location effects. [The sound cues](foley.py) use one-based frames. Each exposure spans 1,600 samples at 48 kHz. [Sound captions](captions.py) follow the same cuts.

The project stores a renderer snapshot, records for 12 layers per exposure and one mix if enabled. The picture files are reproducible. To work on native drawings, select a range with [storage shot](../../../docs/COMPACT-TAKES.md). To change timing or direction, edit a working copy of the source and produce a new take.

## Other places to look

- [The hand](load.mts) keeps all six contacts on the spindle. [The side view](beam.mts) uses the same lantern.
- [The lock](lock.mts) projects Pip onto the opal. The eye, bill and feather tips register with the engraving before the six catches move.
- [The span](viaduct.mts) has opposed ribs. Each one ends at the pivot for the next one. The two tips meet at the center.
- [The last shot](ends.mts) draws Pip and the shadow on separate levels from the same wing pose.
