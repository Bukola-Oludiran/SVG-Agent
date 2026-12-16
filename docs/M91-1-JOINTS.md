# M91.1 · Joint studies

Use a bound surface when the stripe or the silhouette must change with the bend. Use the continuous rim for a new version of the switch press. The old M84 fan leaves a small hole at the deepest bend. The surface study starts from a straight limb and tests a different problem.

## Run the comparison

Use the installed project dependencies and Playwright Chromium. Choose a new output directory each time.

```sh
node --import tsx scripts/film-agent.mts bend-demo joints
node --import tsx scripts/film-agent.mts bend-build joints/plan.json take-two
```

Open `joints/index.html` offline. The study runs at 24 fps. The sleeve and mirrored knee share an angle chart. The return through zero and the reverse bend test the drawing. They do not specify a human range of motion.

1. Select **Deep bend**. The sleeve reaches 116° at frame 28.
2. Select **Show sections**. The white lines follow the surface.
3. Toggle **Fold above stripe**. Check which shape covers the other at the inside of the bend.
4. Select **Correct outer edge**. Drag one white point. Release it to check both bindings over the entire take. This replaces the selected limb's angle correction.
5. Select **Draw fold on this frame**. Draw a small closed shape inside the selected limb. The editor replaces the fold on this frame only. One frame can have one replacement. Remove the override before moving it to a different frame.
6. Select **Undo** to step back or **Restore** to recover the initial plan.
7. Select **Save plan**. Use **Open plan** to resume editing. Rebuild with `bend-build` to refresh the press evidence. **Export film** saves the sweep alone.

The editor previews the generated SVG poses. Film v1 playback uses a compiled exposure sheet. Open `sweep.film.json` for playback. The plan is the editable source. The export holds a separate drawing per frame. The static files `rest.svg` and `switch-rest.svg` preserve the straight test pose and the original unsplit M84 drawing respectively. The original press fixture stays unchanged.

## Bind another joint

Start with [bend.json](../examples/performance/phase-7/bend.json). The [solver](../src/motion/bend.ts) has no character names. The [drawing adapter](../scripts/bend/scene.ts) supplies the glove, boot, rigid guards and paint.

- Call `bindBend` once for the rest profile. Call `poseBend` with the signed angle in degrees and an integer frame. Local x runs from the proximal attachment through zero at the pivot and on to the cuff. Local y runs across the surface. The adapter places the pivot and reflects the whole assembly, including the rigid child.
- Specify half widths from left to right in `radii`. The surface interpolates those samples. The two flexible boundaries are at ±`influence`. Put the protected guard centre at `cuff`. Keep its near edge inside the sleeve. This demo rejects a gap beyond the reach of its guard drawings.
- `falloff` changes the length of the region around the pivot. A circular arc meets the rigid sections at their tangents. A partial outward shift restores the crown. `compression` and `stretch` adjust the inside and outside separately. The sign of the angle selects the inside edge.
- `perspective` scales the expected section widths. `guide` limits the absolute fractional deviation from that projected reference. The guide checks projected width only.
- The stripe shares two columns of the same 24 × 4 surface grid. Each pose checks the rest hash, triangle orientation, overlap, contour winding and self-intersection. A changed rest mesh requires a new binding.
- The five `correction.offsets` are local displacements of the outer edge. Keep the first and last zero. Choose a signed `from < at < to` range on one side of zero. The influence eases to zero at each boundary. Changing the angle keys preserves the correction range.
- The M91 drawing approval covers the frame, limb ID and fold polygons. Use this replacement when the fold changes topology. It takes precedence over the procedural fold and is clipped to the surface. Retiming keeps absolute frame overrides. A stale approval, duplicate frame or shortened take that drops an override fails validation. Redraw an override if the new pose changes its meaning. Whole-limb topology changes still need a separate exposure.
- The demo allows up to 128 frames. Keep the ordered `[frame, degrees]` keys, starting at zero. The example limits apply to these drawings. Recheck attachment edges and negative space for new art.

## Controlled press

The [press adapter](../scripts/bend/press.mts) uses the solved M84 motion. The open seam is a reconstruction made by removing its twelve wedges. The original rigid take would also change the contact chart. The bound take uses the exposed edge of the pre-bent sleeve and one continuous rim per pose. The inner edge stays under the forearm. This adapter does not bind a second texture to the original switch art.

The three films retain the same camera, shoulder, forearm, palm, finger and button keys. The [probe](../scripts/bend/proof.mts) also captures a wider diagnostic view because the original camera clips the elbow during the entrance. It checks the blue backdrop inside a 68-unit sector from the upper rim to the moving rim with an 18° margin at both ends. Results apply to this palette and region.

| Measured at 24 fps | Open seam | M84 wedges | Bound rim |
| --- | ---: | ---: | ---: |
| Frames with background inside the sector | 16 / 27 | 6 / 27 | 0 / 27 |
| Exposed samples at 461 | 3,224 | 36 | 0 |
| Exposed samples at 464 | 725 | 1 | 0 |
| Contacts within 2 screen px | 11 / 11 | 11 / 11 | 11 / 11 |
| Guard displacement from control | 0 px | 0 px | 0 px |

All three takes hit the lows at 468, 473 and 481. The largest contact error was below 0.001 px. At 478 the button has already started to move. Check `before-after.png` for the elbow and fingertip crops and `press-report.json` for all samples. The first check used a 6° margin. It missed a small hole in the wedges. A slow replay exposed it at 461. The widened region includes that hole and checks the same 118,408 sample positions per take. The diagnostic also exposed a thin triangular leak on the first rim pass. Extending the fill under both cut edges fixed it.

## Transfer and decision

The 96-frame knee transfer changed the profile, scale, influence length, guard position, mirror and rigid artwork. It needed zero angle corrections and zero frame replacements. The sleeve uses one angle correction. Maximum projected width deviation was 11.59% for the sleeve and 4.83% for the knee. The sample tolerance is 21%.

[transfer.mts](../scripts/bend/transfer.mts) measures setup of the control data. The M84 outer edge spans 6.25° before stroke. A 116° sweep with twelve strips would step 9.67° at the extreme. The geometric estimate calls for nineteen strips per side, with a second fan for reversal. This estimates a control count. There is no rendered wedge-knee quality result. The reference run took about 0.14 ms to create both sets of rotation keys and 0.19 ms to bind the knee surface. See `transfer.json` for local medians. These timings exclude authoring, rendering and verification. Human setup time remains unmeasured.

Keep M84 unchanged as a control. The continuous rim closes the remaining gap on this split sleeve. The bound surface carries a stripe, handles a reversal and supports a local corrective drawing. It has no demonstrated speed advantage. Keep the current roadmap priorities until artist edit times and viewer feedback justify a change.

```sh
node_modules/.bin/vitest run --no-cache test/bend.test.ts
node_modules/.bin/playwright test e2e/bend.spec.ts
```
