# The Weight of a Star

The ninth chapter of *A Song for Six* starts on the final drawing of *The Last Passenger*. A light drops towards the express. Ama sees it in her glasses. Oru catches the signal lantern as the clips spring open.

Run from the SVG Agent checkout. Use a new output folder for each command. Use Node with `node:sqlite`, the locked dependencies, Python 3, FFmpeg and ffprobe. The optional effects track uses NumPy and SciPy.

## Draw one exposure

~~~sh
node --import tsx cli.ts construct lantern film --frame 548 --out Deck
node --import tsx cli.ts construct lantern wing --frame 72 --load heavy --out Recovery
node --import tsx cli.ts construct lantern aisle --frame 72 --load light --pass lines --out Glove
node --import tsx cli.ts construct lantern --source Glove/source.json --pass color --out Paint
~~~

Open `frame.png` or `frame.svg`. Inspect `contacts.json`. Use `source.json` to redraw an exposure and `Take.json` to render a timeline. Add `--layers Front,Crystal` to draw only those two levels. The film runs from 1 to 1440 at 30 fps in detailed color. The studies run from 1 to 180. Their passes are `lines`, `flat`, `silhouette` and `color`. Both cameras share the same performance. Neither follows the actor.

| Film | Study | Event |
| --- | --- | --- |
| 477 | 1 | Begin with both boots down |
| 520 | 44 | Release the spindle |
| 528 | 52 | Seat the handle in the left palm |
| 533 | 57 | Complete the thumb lock |
| 543 | 67 | Plant the left heel under the heavy load |
| 548 | 72 | Lower the toe and take the weight |
| 596 | 120 | Bring the trailing heel up to the new stance |
| 603 | 127 | Finish the second plant |
| 656 | 180 | End the silent study |

The film continues past the catch. Use `shots.mts` for all 15 cuts. Use `motion.mts` for the trajectory and `oru.mts` for the active hand, shoulders, hips and prints. `ama.mts` controls Ama's reaction. `score.mts` gives them a shared clock. `stage.mts` and `sky.mts` project the cast into 12 levels.

## Show effort

Keep the release, flight, grip axis and camera the same. Use the two carried masses of 0.76 kg and 11.4 kg as animation settings. At 30 fps the handle takes 3.4 or 12.8 frames to brake. The wrist, shoulder, hips and free arm respond at different times. The extra step catches the heavier load. The bail and body turn under the spindle. The pendulum uses eight substeps per frame in world coordinates. Its free period depends on gravity and length.

~~~sh
python3 -B examples/life/lantern/weigh.py Compare.mp4 --receipt Compare.json
~~~

Watch the two six-second views in silence. Ask which feels heavier before you check the key. Use `--swap` to exchange A and B. Each panel is the center 960 columns of an independently drawn 1920 × 1080 study. Each view uses the same object, deck and light on both sides. The renderer checks every pair before the labels go on. It also checks the world records across the two views. A comparison of the pixels cannot tell you how a person will interpret the motion.

## Check the contacts

~~~sh
node --import tsx cli.ts construct lantern film --frame 528 --check --json
node --import tsx cli.ts construct lantern aisle --frame 45 --through 78 --check --json
node --import tsx examples/life/lantern/audit.mts heavy
node --import tsx examples/life/lantern/audit.mts light
node --import tsx examples/life/lantern/effort.mts
~~~

The complete audit covers film frames 91–1230 and comparison frames 477–656 on the film clock. For separate jobs, repeat the boundary frame so each interval has both ends. Inspect `ok`, `errors`, `events` and `max`. Check the two actors on the film take. The light take checks Oru. Compare the boot and axle marks from both fixed views. For the moving shell, check the actual metal and a volume that encloses the glass.

`check.mts` uses posed surfaces at exposures and linear sweeps of selected panels between exposures. The grip checks signed pad gaps and axial slip separately. `effort.mts` samples the reach and catch at 240 Hz and parts of the recovery, lift and recoil at 120 Hz. It follows the prescribed hand path. A simplified body mass, the lantern mass and the active footprint polygon give a pose estimate. It omits inertia, friction and muscle forces. Inspect the silhouettes, cuffs and strap in motion, especially across cuts.

## Store the film or change the study

See [Compact film takes](../../../docs/COMPACT-TAKES.md#render-the-lantern). Use `lamp` as the storage camera for both the film and a study. The take selects the lens. Change the load or angle on an unpainted study. Keep custom drawing edits as their own revision. Render the full story with the heavy catch.

The silent comparison in its standard order shows the lighter load on A and the heavier load on B. The film uses a different camera and includes Ama.
