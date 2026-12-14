# Full-body acting and handoffs · M49

In *Orbital Post · The Handoff*, Mira rises from a chair, walks over to Sol and passes him a parcel. Sol is 80% of Mira’s rig scale and faces the other way. Watch the passenger in the window when Sol takes the weight.

This nine-second shot uses the [M47 face artwork](../scripts/face/art.mts), a [layered cast](../scripts/body/actors.mts), [an original depot and parcel](../scripts/body/depot.mts) and [14 synthesized sound cues](../scripts/body/foley.mts). The [reference map](BODY-REFERENCES.md) explains how the body tools relate to OpenToonz and Frite.

## Try the scene

Run these commands from the SVG-Agent checkout with dependencies installed. Use new directories for output. Rendering needs Chromium and FFmpeg.

```sh
npm run film -- body demo handoff
npm run film -- render handoff/film.json screening --fresh-svg --verify-all
```

Open `screening/handoff.mp4` for the finished film. Open `handoff/review.html` in a browser for a silent, full-stage view. The editor works offline.

1. Select **Sockets** to see the support and grip points.
2. Select **Shared grip** to jump to frame 140.
3. Step forward to frame 146. Both characters hold the parcel. Sol now controls it.
4. Set **Handoff frame** to 149.
5. Select **Preview**. Check that the control changes later and the parcel stays on the same path.
6. Select **Frame 146** in **Parcel keyframe**. Increase the X position by one unit.
7. Select **Preview** again. Check that the editor verifies all 216 frames.
8. Select **Save Plan** to keep editable targets or **Save Project** to download the baked Studio project.

To rebuild a saved plan with the same camera and sound, supply its path to the demo command.

```sh
npm run film -- body demo revision handoff.plan.json
npm run film -- render revision/film.json revised-film --fresh-svg --verify-all
```

The demo accepts the editor’s changes to parcel positions and the ownership frame. Use `body bake` for a different performance. The editor keeps the last valid motion when a target is unreachable. It shows the first failing frame and disables both exports until the next valid preview or reset.

## Reuse the actions

The [scene generator](../scripts/body/demo.mts) is a complete example of the [action helpers](../src/characters/body-actions.ts). All times are integer frames starting at zero. Coordinates use SVG document units. X increases to the right and Y increases down. Angles are degrees.

```ts
const rise = stand({
  start: 14, end: 48, seat: [200, 340], standing: [265, 298],
  scale: 1, facing: 1,
})
const firstStep = step(55, 76, [332, 466], 22)
const sender = release(reach('crate', 'left', 0, 0, 216), 153, 18)
const receiver = reach('crate', 'right', 140, 20, 216)
```

- Insert the rise into the actor’s root keys. `sit` reverses the support change. Allow at least ten frames between the first and last pose. Keep a root key at frame zero.
- Add the step to one foot. Both endpoints count as planted. The sole follows a lifted arc between them. For a moving support, set `platform` to a named entry in `targets`. The initial plant and landings then use that support’s local coordinates.
- Give each arm free poses relative to its shoulder, in unscaled, right-facing coordinates. The receiver opens the hand at frame 120 and grips at 140. Each grip includes its start and excludes its end. Mira’s fingers begin to open on 153 and relax on 171.
- Give each prop an ordered list of owners starting at frame zero. An owner identifies an actor and a hand socket. Its grip must cover the entire interval. Two hands can share the weight on distinct handles. In this shot both grip from 140 through 152. One wrist controls the prop translation. The prop keys control orientation.
- Place facial or costume motion on separate child groups. The compiler preserves those tracks. It rejects a second motion source on a body part or hand drawing it controls.

## Bind and compile another rig

Use the generated `base.json`, `rig.json` and `plan.json` as templates. The [compiler](../src/characters/body.ts) exports `parseBodyRig`, `parseBodyPlan`, `inspectBody` and `bakeBody`.

| Input | Contract |
| --- | --- |
| Base project | A native Studio SVG project. Keep the outer SVG static and untransformed. Bind each part to a direct child `g` with `data-motion-units="document"`. Place the pivot at local zero. Use translation and a fixed actor scale, with a negative horizontal scale for a left-facing actor. |
| Rig v1 | Set `artHash` with `fingerprint(base.asset.source)` from `src/film/continuity/schema.ts`. Bind pelvis, torso, head, neck offset, limbs and prop handles. Each limb has a base, two downward rest segments, lengths, bend direction, tip and a local contact offset. Optional limits constrain the second joint. |
| Hand art | Give each wrist four direct child groups named by the `relax`, `open`, `grip` and `release` bindings. Align them to one wrist and grip offset. Use opacity for the initial drawing choice. Keep the fingers in front of the handle in SVG paint order. |
| Plan v1 | Set `fps`, `frames` and `tolerance`. Key root position, torso angle and independent head angle. Include all named limbs and props. Start each key list at zero and use increasing frame numbers. The compiler accepts `linear`, `sine.inOut` and `hold` easing. |

```sh
npm run film -- body inspect handoff/base.json handoff/rig.json handoff/plan.json
npm run film -- body bake handoff/base.json handoff/rig.json handoff/plan.json baked
```

Inspection returns a summary and exits with a nonzero status for a miss. Baking writes the three inputs, `project.json`, native `motion.json` and `report.json`. The report includes targets, actual positions, errors, hand drawings and ownership for each frame. The compiler checks free poses as well as contacts. It uses fixed-length two-bone chains and rejects out-of-tolerance targets before writing a project.

## Verify the shot

```sh
npm run film -- body inspect handoff/base.json handoff/rig.json handoff/unreachable.plan.json
```

This command should fail. The example moves the parcel out of reach for frame **141** only. Both carry sockets must report that frame. Compare with `handoff/unreachable.report.json`.

```sh
npx vitest run test/body.test.ts
npm run studio:e2e -- e2e/body.spec.ts --workers=1
```

The [unit tests](../test/body.test.ts) include a rotating support, mirrored actors, invalid transfers and reverse seeks. The [browser tests](../e2e/body.spec.ts) exercise offline editing, resizing, saving and rebuilding. They also [measure the rendered SVG](../scripts/body/verify.mts) in both playback directions. The browser checks 811 plants, 229 grips, 864 hand drawings and 6,912 joint alignments. The tolerance is 0.02 document units. The test attaches six enlarged grip views for visual review. The solver report measures mathematical positions before track rounding and browser transforms.

**Limits.** The artist sets the root path, support changes, prop path and layer order. The solver does not simulate weight, collisions or finger deformation. A valid contact does not guarantee a readable silhouette. Inspect the fingers, face and balance in the final camera view. [M50](PHASE-4.md) addresses turns and changing visibility.
