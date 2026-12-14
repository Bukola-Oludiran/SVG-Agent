# The Handoff in perspective · M49.1

In *Orbital Post*, Mira steps away from the chair, toward the camera and across the depot. Her root moves from Z 1050 to 900. Watch the chair recede behind her and the parcel turn as Sol takes its weight. The camera moves in and changes focal length slightly. The [M49 version](FULL-BODY.md) has the same duration and 14 sound cues.

## Review the shot

Use the SVG-Agent checkout with dependencies installed. Choose new output directories. Rendering needs Chromium and FFmpeg.

```sh
npm run film -- spatial demo handoff
npm run film -- render handoff/film.json screening --fresh-svg --verify-all
npm run film -- package handoff/film.json player
```

Open `screening/crossing.mp4` for the film with sound. Keep `player/film.html` with its folder for offline playback. Open `handoff/review.html` for the silent editor. The editor embeds the artwork, both cuts and the solver.

1. Scrub to frame 76 to see the diagonal step.
2. Switch between **M49 · Flat** and **M49.1 · Perspective**. The frame stays fixed.
3. Select **Handoff** to jump to frame 146.
4. Select **Guides** to check the feet and grips.
5. Select a camera keyframe. Change camera Z or focal length. The overhead view shows the camera path.
6. Select a parcel keyframe. Adjust depth or yaw.
7. Select **Preview** to check the whole shot. An invalid edit leaves the last successful preview on screen.
8. Select **Save stage** to keep the editable depth and lens settings. **Save project** exports the baked Studio project.

To apply a saved stage to the demo with its original sound, run the following command.

```sh
npm run film -- spatial demo revision handoff.stage.json
```

## Author a stage

Use the [example](../scripts/spatial/demo.mts) and its generated `stage.json` as a template. Keep four inputs.

| Input | What it controls |
| --- | --- |
| `base.json` | Original SVG and independent tracks such as blinking and the passing shuttle. |
| `rig.json` | The M49 art fingerprint, rest lengths, bend directions, sockets and drawing IDs. |
| `plan.json` | The M49 action schedule, X and Y positions, roll, grip intervals and ownership. |
| `stage.json` | Shared camera, floor, actor and prop depth, prop yaw, handle orientation and set layers. |

Use the [camera conventions](PROJECTION.md). At rest, X points right, Y down and Z away from the camera. Use one world scale throughout. Each time series starts at frame zero and uses strictly increasing frame numbers. The outgoing key controls easing. The default is `sine.inOut`. Use `linear` or `hold` for explicit timing.

- Set `groundY` at the sole contact point. Each foot needs an initial `plant` depth and one entry in `landings` per step. Depth changes only during the swing. Each shadow tracks the floor below its target.
- Set `depth` for each actor. A free hand can use `freeZ` relative to its shoulder. The solver computes the elbow and knee in a 3D plane, then projects each bone. Length changes on screen while width follows the local depth.
- Set `depth` and `yaw` for each prop. Use one or two distinct handle sockets. The prop face fits the projected sockets. Additional `sections` at positive local Z offsets show thickness as the prop turns.
- Place each independent drawing in a direct child `g` with `data-motion-units="document"`. Keep the outer SVG static. Match the actor's scale and facing in each limb's rest transform. Do not animate a bound layer twice.
- Use `plane` and `floor` for backgrounds in authored order. Use `chair` and `object` for scenery that can pass in front of a character. A strip with an `end` spans local X = 0 to 1000. Both endpoints project independently. Its scale controls thickness.
- Keep the Film camera neutral after baking. The shot already contains the projected movement. `paintOrder` changes which groups cover each other at crossings. Playback requires this version of Studio or the bundled player.

### Make the grip face inward

The left handle in the demo uses this policy in parcel coordinates.

```json
{
  "socket": "left",
  "normal": [1, 0, 0],
  "approach": [0.96, 0.28, 0],
  "clearance": 18,
  "style": "wrap",
  "occlusion": "split"
}
```

Set `normal` to the direction **into** the handle. Set `approach` to the final direction of travel. Both vectors must have unit length and a positive dot product. The hand reaches a point one clearance distance outside the handle. It then follows the approach for the last 30% of the reach. The wrist rotates toward the projected normal. A wrap from the wrong side fails validation.

The demo supplies open, wrist turn, wrap, release and relaxed drawings for each carrying hand. All share one wrist pivot. For `split`, bind the hand's `back` group and pair each front drawing ID with the same ID plus `-back`. Put the far thumb behind the handle and the knuckles in front. Use `front` or `behind` for one-sided contact. For `pinch`, `push` or `support`, supply a grip drawing whose ID ends in `-pinch`, `-push` or `-support` appended to the ordinary grip ID.

## Inspect and bake

```sh
npm run film -- spatial inspect handoff/base.json handoff/rig.json handoff/plan.json handoff/stage.json
npm run film -- spatial bake handoff/base.json handoff/rig.json handoff/plan.json handoff/stage.json baked
```

Inspect checks both world and image errors against the plan tolerance. A reach failure returns a nonzero status with the actor, socket and frame. Bake refuses an unreachable shot. A valid bake produces editable motion, a Studio project, a contact report and a silent 1920 × 1080 Film at the plan frame rate. Use the demo command to keep the sample's editor and sound.

Try the supplied failure case. Only the parcel depth changes at frame 146. Both hands fail at that frame.

```sh
npm run film -- spatial inspect handoff/base.json handoff/rig.json handoff/plan.json handoff/unreachable.stage.json
```

## Verify the result

```sh
npx vitest run test/spatial.test.ts test/spatial-geometry.test.ts test/projection.test.ts test/paint-order.test.ts
npm run studio:e2e -- e2e/spatial.spec.ts e2e/spatial-editor.spec.ts e2e/paint-order.spec.ts --workers=1
node --import tsx scripts/spatial/verify.mts contacts
node --import tsx scripts/spatial/grip-check.mts sizes
```

The browser checks all 216 frames in both directions. The reference shot has 811 planted-foot samples, 811 corresponding shadows, 229 grips and 864 visible hand poses. The checks measure the mounted SVG, test surface order and compare both sides of the wrist. Mira changes head drawings under closed lids at frames 21 and 102. Sol takes hold at frame 140 and takes the weight at 146. Mira releases at 153.

Compare `contacts/grips.png` and `sizes/grip-size.png`. The latter uses equal magnification and excludes the cuff. Both inward grips keep over 99% of their M49 painted area at three test scales. This check measures the artwork. The camera still changes apparent size with distance.

The [optional Blender check](PROJECTION.md#optional-blender-reference) tests the camera separately. The scene uses projected SVG drawings and group order. A lens change cannot reveal an undrawn side or resolve every intersection. Review the silhouette after a large edit. Supply a new drawing for an end-on limb or edge-on prop. Continuous changes of view during speech remain part of M50.
