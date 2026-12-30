# Camera depth • Verification

[Approved design](camera-depth.md) · [Drawing rule](../../skills/svg-agent-draw/references/camera-depth.md) · [Chapter commands](../../examples/life/below/README.md)

## What changed

Use the least expensive method that preserves what the audience can see for the full shot. [The planner](../../src/construction/camera-depth.ts) evaluates the moving camera and posed points together. The chapter asks for one plan at the largest delivery size. Each part keeps its method until the cut. [The ink check](../../examples/life/below/mask-check.mts) tests the visible material separately from glare. Construction produces editable SVG contours.

The original comparison is the `late` revision of *The Bird Below*. The depth edition has a separate `main` revision with the same six-frame delay. Both run for 1,800 frames at 30 fps. The original film, project and key are unchanged. The optional native tests used the local VectorCraft release binary.

## Standards

**0 open findings.** The review covered the changes since the local snapshot at `5b541a1`, including the untracked chapter files. The project uses the existing [architecture](../architecture.md). The camera stays with the scene. Shared construction has no chapter or film imports. The CLI uses the existing staging and disk checks. The film still stores drawings by recipe. The [diagram](camera-depth.svg) passed the layout check and visual inspection.

- Reviewed 46 registered changes and four copies of skill files. Checked the changed TypeScript functions for length, argument count and nesting. Both TypeScript builds passed.
- The project run covered 2,133 tests in 253 files. It passed 2,132 tests. An existing compass preview exceeded its internal time limit during video encoding. All six tests in the same file passed on a separate run with the original timeout. The focused run included 51 tests in seven files. Both skills passed the system check in the candidate checkout.
- The review found clipping in the first set of independent study prints. Adjusted the camera margins for the study command only. Checked 22 viewing directions at seven heights for each of three subjects. All 462 unlit prints had at least 13 pixels of margin at a width of 432 pixels. The film uses a different camera.

## Spec

**0 open findings. All six approved cases passed.**

| Case | Evidence and location |
| --- | --- |
| 1. Choose a method | [Planner tests](../../test/camera-depth.test.ts) cover size, turns, roll, a single decisive exposure, contact, overlap and cuts. The report for 11 shots has 29 part decisions. Four use flat art, two use depth layers and 23 use solid construction. The other six shots keep their existing staging. |
| 2. Lock | [Lock tests](../../test/depth-lock.test.ts) and the side study show the near gear and the casing as the glass narrows. The bill strikes at 581 and 606. The key touches at 796 and 821 with zero gap. The SVG and PNG hashes for the front level match the earlier release on all 193 frames from 640 through 832. The visible fraction of the hatchling behind the blades rises from 0% at 934 to 31% at 967 and 100% at 979. The silhouette clears the open rim throughout the crossing at 1041–1065. |
| 3. Both birds | [Bird tests](../../test/depth-birds.test.ts) and [flight tests](../../test/below-flight.test.ts) check both sides. The color and unlit studies share a pose and 360 distinct one-degree views. At some angles both lenses show. At others the head hides the bill. Both feet stay on the moving perch for 76 frames from 1059 through 1134. The final wing checks passed on 314 hatchling and 138 Pip exposures. |
| 4. Transfer | [Transfer tests](../../test/depth-transfer.test.ts) include an unrelated spool, a change of name and the second station move. On frames 88–205, the window mark follows the dome. The test point for paint adds zero error. The three rows of scenery need relative movement. A single layer would shift one mark by up to 59.65 pixels at 4K. A flat dome would miss by up to 140.23 pixels. The intentional glass shadows stay graphic. |
| 5. Reject a bad drawing | [Negative tests](../../test/depth-review.test.ts) exercise missing views, a flat substitute and a bright glint. Verify the isolated material and silhouette. At frames 1381 and 1385 a feather crosses a hinge. Test a visible patch on the hinge instead of the hidden centre. An unsupported view stops before publication. |
| 6. Playback and recovery | Eight excerpts make a 28-second comparison. Checked both panels against the corresponding source crop on every frame. All 1,800 frame records match for shot, clock, action, camera and pose. The stereo track in the HD and 4K films matches the original AAC bytes. Each movie decoded to its last frame and played in AVFoundation. Both browsers passed offline controls and layout checks. The project took 15.5 MiB. Exported 686 source files from the catalog. Regenerated 648 layers on 54 selected frames. Restored 36 PNGs to a separate folder. Their hashes matched. A separate comparison matched the original render records for 22 full 4K frames, including the vector source, the rendered pixels and 264 individual layers. The read-only timing edit still targets frames 732–889. The 1 GiB reserve remains in force. The source includes the study-only margin correction. |

### Repeat the checks

Run from the SVG Agent checkout with the project dependencies installed. Use fresh folders. The commands use the local film folder. Update the path if you moved it.

~~~sh
edition="$HOME/Documents/Codex/2026-12-17/cl/outputs/Depth in Motion"
node_modules/.bin/tsc --noEmit
node_modules/.bin/tsc --noEmit -p examples/life/below
node_modules/.bin/vitest run --no-cache --maxWorkers=1 --minWorkers=1 --testTimeout=120000 --hookTimeout=120000 test/camera-depth.test.ts test/depth-{birds,lock,review,transfer}.test.ts test/below-{cli,flight}.test.ts
skills/svg-agent-draw/draw.sh systems --check
~~~

1. Print an unlit side view. Open `Edge/lock.svg`. The casing still has width when the face is almost edge-on.

~~~sh
node --import tsx cli.ts construct below depth --azimuth 90 --elevation 0 --width 1280 --out Edge
~~~

2. Turn the same pose. Inspect `Reverse/Depth.json`. In `shots.inversion` the entries for `windows`, `skyline` and `lock` should read `flat`, `layers` and `solid`. Changing a study angle leaves these film decisions alone.

~~~sh
node --import tsx cli.ts construct below depth --azimuth 143 --elevation 9 --width 1280 --pass color --out Reverse
~~~

3. Verify the compact take. The selected frames should regenerate 36 image layers. Make a short preview of the glass. Confirm that both taps occur within this range.

~~~sh
node --import tsx cli.ts storage verify "$edition/Take.sqlite" --name main --frames 777,1081,1301 --jobs 1
node --expose-gc --import tsx examples/life/below/preview.mts "$edition/Take.sqlite" main GlassTaps 777 850 1920
~~~

4. Open `Review.html` beside the take. Start at frame 777. Sweep the divider across the lock. Check the overlap between Pip’s wing and breast at 1301. Drag the turntable to a rear view and switch off the lighting. Check the whole move at speed. The output folder includes exact frame ranges, captions, file hashes and the shot report.

### Limits

The rule uses supplied geometry, drawing methods and overlap pairs. It cannot infer the unseen side of an arbitrary picture. Pixel values measure disagreement between reference points and a proposed flat drawing. They are not quality scores. A few probes cannot certify every contour. Review new work in motion. This change teaches the engine and the two skills a drawing procedure. It does not change model weights.
