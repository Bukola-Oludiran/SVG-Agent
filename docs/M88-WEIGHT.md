# M88 · Last ferry

Can the audience tell which parcel is heavy before either parcel moves?

## What the viewer saw

One viewer saw the first 56 frames at 24 fps. The last pose held for another 18 frames. The take labels and the lift were hidden.

| Pass | Left | Right | Choice | Cue reported by viewer |
| --- | --- | --- | --- | --- |
| First viewing | A | B | Left | The lifter's face |
| Follow-up with matched expressions | B | A | Right | No reason supplied |

A was the intended heavy take both times. The follow-up kept the head angle, staging and timing. It removed the changes in brows, mouth and sweat due to effort. This was a repeat viewing by one person. It gives no independent estimate of how often viewers will recognize the weight. The matched preview and review page always show A first. The follow-up video reversed the order.

The earlier Night Post verdict still calls for drawing revisions. These results answer the weight question only.

## Rebuild

Run from the checkout root after installing dependencies. Choose a new directory for each build.

```sh
npm run film -- weight-demo out
npm run film -- weight-build out/shift.json replay
npm run film -- capture out/A.film.json samples --frames 0,55,67,85,99,110,120,143
npm run film -- weight-meridian compass
```

1. Open `out/review.html` offline.
2. Select **Before lift**. The parcel still touches the floor.
3. Enable **Match faces**. Compare the stance, hip drop and shoulder timing.
4. Enable **Swap roles**. The smaller right courier now lifts the full-size parcel.
5. Select **Transfer**. The receiver owns the parcel. Step back one frame to see the sender own it while both hands hold it.
6. Enable **Grip detail** and **Guides**. The detail view cuts to the receiver when the sender releases. The exported camera stays fixed.
7. Open **Edit and reopen direction**. Change `pass` to 107 and apply. Verify the transfer moves to frame 107.
8. Save the direction. Restore the original, then reopen the saved JSON. Build a new output with `weight-build` to export the revised films.

The demo writes four Film v1 files, one per take and cast. Each uses one shot, one background and one visible vector drawing per frame. Frame IDs follow `dock-{frame}`. The input file is the editable source. The baked drawings trade file size for exact exposure changes. Rebuild from the direction file to edit the action. `report.json` records source and film digests, Node version, support and grip samples, and the isolated fault checks. The numbered SVGs show compression, rise and release.

## Constraints

- Both six-second takes use the same actor, camera, parcel, endpoints and lift-off frame. The direction changes the step width, hip drop, delayed shoulder, lean, lift duration and recovery. The second cast mirrors the action and solves the limbs again at 84% scale. The parcel remains 144 by 122 units.
- The body action helpers set root keys, steps, reach and release. The existing two-bone solver preserves segment lengths in each drawing plane. The far limbs have authored projected lengths. The green mass point lies 48% of the way from hip to shoulder. The gold cross is an artist-selected point relative to the parcel center. Lean outside the support span is allowed. The guides do not simulate forces.
- The floor carries the parcel through frame 55. The sender grips from frame 36. The shared hold is [99, 116). Ownership changes at 110. One owner controls the parcel during the shared hold. Thumb artwork sits behind the parcel, and near fingers and contact shadow sit in front. The sleeve bends at one elbow. Width and knuckle checks are specific to the courier drawing.
- The inspector checks drawing geometry. It checks foot anchors, knee direction, waist attachment, projected segment lengths, parcel dimensions, grip placement, shadow and taper separately. It cannot judge every painted seam or decide whether a drawing looks natural. The demo injects foot drift at 48, parcel stretch at 70 and a wide wrist at transfer in separate copies. Additional tests cover missing support and duplicate owners.
- `weight-meridian` regenerates the M83.1 artwork and needs FFmpeg. It makes a four-second comparison of the layered art and joint guide. The near fingers lift and return in sequence. The thumb stays behind the dial. Each chain rotates at the knuckle with its internal bends held. The ring follows its finger. The guide drops the contact markers as the fingers rise. The dial is fixed. This study does not simulate friction or resolve collisions. Meridian's wrist ratio stays local to its guide.

## Regression checks

```sh
npm run typecheck
npm test -- test/weight.test.ts test/body.test.ts test/grip-study.test.ts
npx playwright test e2e/weight.spec.ts
```
