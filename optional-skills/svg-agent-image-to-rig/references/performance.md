# One character, multiple views

Start with a selected image and a passing trace in the same isolated revision. Freeze the palette, jaw, eye spacing, shoulder, limb lengths, hand width, prop sockets and view-specific landmarks. Keep the original beside the sheet. Record every intentional redraw. The full trace can serve as a reference while you trace individual cutouts or construct missing poses from native shapes. Do not assume a second image preserves the design.

1. Block front, three-quarter and profile drawings. Add a breakdown on each side of the nose crossing. Give the nose an opaque backing. Replace the outer jaw contour when the nose reaches the silhouette. In profile, remove the far eye. Check the frame before and after each change.
2. Draw gaze, half-closed, closed, reaction and speech shapes for each needed view. Keep the globe fixed. Clip the pupil or remove it completely behind the shut lid. Interpolate continuous transforms only while paint ownership stays the same.
3. Draw the empty hand, inward grip, alternative grip and release at the same scale. Place the visible knuckles according to the camera. Test the silhouette from shoulder to cuff. Confirm that the visible hand covers the post. Check the prop against the table before lift and both hands before release.
4. Use a single silent frame chart or local recording. Do not call a recording service. Keep the performance on one clock. Apply camera cuts by advancing the motion start frame.
5. Run the command in an isolated job with a new run name. The helper checks the reference hashes and compiles both films.

```sh
"$S" perform lamp/v1 --trace sheet --plan "$PLAN" --run first
```

## Plan contract

The checkout example is `examples/image-rig/night-shift/plan.mjs`. Its acting and drawings are specific to Nia. The helper reads JSON and does not run supplied code.

- Use `source` and `trace` for the SHA-256 values of the accepted PNG and static SVG. Include registered `groups` in paint order, each with an ID and SVG body. Supply a [binding plan](bind.md) in `binding` with the digest of the assembled rest SVG. Use `motionUnits` set to `document` for explicit x and y tracks on groups with registered contacts. Screen units can separate a hand from a prop in a resized standalone player.
- Include `design` with palette, landmarks, proportions and redraws. Use `cuts` in increasing order from frame zero. Each cut contains id, frame, center x and y, and scale.
- In `points`, give each named point a target and a local [x,y] coordinate. In `contacts`, use point names `a` and `b` and half-open start and end frames. Cover every frame. The probe limit is 256 frames. Use separate studies for longer takes.
- In `edit.turn`, set layer, tracks, start, end and delay. Start and end must both be drawing boundaries. End starts the destination hold. Include dependent tracks with frame-aligned keys. In `edit.grip`, specify layer, from, to and the exact start and end of one existing exposure.
- Review the output in `performances/<run>/`. The two source folders hold standard shot files and a Film v1 document. A successful export confirms compilation. It still needs rendered contact proof.

## Delivery checks

Use the standard Film wrapper to validate and render both film.json files. Run the event probes on both built projects at a smaller viewport. Check the visible grip against the handle and cuff in the final film. Coincident points alone cannot prove the fingers face inward. Check all swap neighbors and play both takes at normal speed. Compare the unchanged pixels outside the edited features. Report any discrepancies with frame numbers. See `docs/M102-NIGHT-SHIFT.md` for the repeatable example.
