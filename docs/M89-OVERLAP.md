# M89 · Follow-through and overlap

**Use offset keys for Revelation.** One viewer found B and C visually equivalent while the character spoke. B separates eight turns without adding a joint or a spring to any arm. Keep the jointed version for a delayed tip after a stop. This preference applies to this shot.

## Evidence

The fixture contains the original outside drawing and shot data from the M84 *Skip Ad* archive. Its Film frames run from 87 through 206 at 24 fps. The shot-local clock starts at zero. The source file stores the SVG once. Assembly restores it to both the source and asset fields.

The original lower arms ended short of the head. Their rotation pivots stayed put. Both root fills missed the head in every sampled frame. The archive export retains those gaps. All three comparison takes extend the two contours behind the head. This keeps the drawing repair constant while the timing changes.

| Take | First through last tip reversal | Last motion |
| --- | --- | --- |
| A · Linked | 163 for all eight | Original motion continues into the cut |
| B · Offset keys | 163 through 181, eight distinct frames | Each tip stops with its base, the last at 194 |
| C · Jointed spring | 167 through 185, eight distinct frames | Each tip continues ten frames after its base, the last through 204 |

These are Film frame numbers. The reversal is the low point of the mirrored angle from the arm socket to the curl, measured in head coordinates. The comparison keeps eye, mouth, camera, speech timing and ship unchanged. The local editor and Film fixtures are silent. The review video pairs all three views with the same five seconds of the original soundtrack.

## Reproduce and edit

Run from an installed SVG-Agent checkout with Playwright Chromium. Use new output directories.

```sh
npm run film -- overlap-demo out
npm run film -- overlap-build out/timing.json replay
npm test -- test/overlap.test.ts test/secondary.test.ts
npx playwright test e2e/overlap.spec.ts
```

1. Open `out/review.html` offline. Compare the three takes at normal speed.
2. Select **First reversal** and enable **Arm guides**. The marks show the base, middle and tip.
3. Change **Left 1** from zero to one. Apply the change. Take A keeps the linked motion.
4. Save the timing. Restore the original. Open the saved timing file to verify the edit.
5. Run `overlap-build` with the saved file to check both sizes and export new Film projects. The preview checks the recipe. The build checks the composed motion.

The output includes the untouched archive shot, linked, offset and spring Film v1 files, a separate station gesture, timing, the viewer, head-relative traces and an attachment report. `archive` is a deliberate negative control. Its failures do not count as failures of A, B or C.

## Reuse the recipe

`src/motion/overlap.ts` takes a map of named angle functions and a version 1 plan. The recipe drives ordinary rotation tracks. No player change is required.

- Set `sign` to 1 for linked motion or -1 for a mirror. Use a named source or another part as the driver. The baker rejects cycles, name collisions and missing drivers. The Revelation adapter also checks the protected reveal.
- Keep the shared pose through local frame 18. Delays then phase in on a continuous clock. The supplied offsets in viewer order are 0, 8, 15, 4 on the left and 11, 2, 18, 6 on the right. Each base freezes at `stop + delay`. A driver that already stopped can hold earlier.
- The existing `follow` preset uses drag mode. Frequency controls spring stiffness. Damping controls oscillation. The limit caps the extra rotation in degrees. Recovery sets the tail length. Settle caps it. The 18 pre-roll frames start at Film frame 69. The build hashes the source, direction, pre-roll and accessory fixture together. It rebakes the full short interval so a seek never depends on playback history.
- A part can supply `"tip": [[18, 0], [71, 5], [80, -2], [98, 0]]`. These local frame and angle pairs replace that part's spring in C. The first key must be zero at release. The final key must fit inside the settle boundary.
- Duplicate movement warnings compare mirrored angular changes after release. They do not penalize the shared reveal. One release and one settle boundary apply to this group. Use a separate recipe for a different gesture.

## Attachment checks

The browser seeks every frame forward and backward at 1920 and 480 pixels wide. It projects arm landmarks into the moving head's coordinates. It checks socket and hinge errors against 0.01 screen pixels. A grid of points inside both the ribbon and face fills checks the root drawing. At least three points must overlap. This is a geometric test. It cannot prove that every outline, clip or painted seam looks natural.

The station attendant repeats the test on a free cuff stripe, a lock of hair and a badge. The gesture reverses at 36 and 46, stops at 55 and holds from 80 through 95. At 1920 pixels wide the free ends moved about 9, 13 and 4 pixels after the stop. Both sizes showed zero drift during the final hold and on reverse seeks. The accessory test checks pins and endpoints. It does not simulate fabric collisions.
