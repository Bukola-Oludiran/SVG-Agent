# Phase 7A · Character drawing and joint continuity

**Delivery order** — after M87 and before M88. Keep the Phase 7 milestone numbers. Use M87.1 to M87.4 for this work.

**Goal** — a character should still look connected when the pose changes. An aligned pivot confirms where two parts turn. The picture must also show the right overlap, outer contour and layer order. Check these separately.

## Start with the three reports from Skip Ad

| Drawing | Where to look at 24 fps | Protect | What to inspect |
| --- | --- | --- | --- |
| Eye behind nose | Reason 207–259, especially 238. Paywall 415–458, especially 435 | Nose position, original stroke, nostril, hoop, pupils and blink timing | A wedge of white eye and a short eye outline show through the open side of the nose. |
| Head on neck | Reason and Paywall. Scrub 423, 435 and 455 in both directions | Collar, jaw silhouette, expression, accents and timing | A fixed neck can leave a visible cut across the jaw or expose a corner during a head turn. |
| Hand on arm | Switch 459–485. Inspect the approach at 460–466 before the first press | Palm size, finger pad, shoulder pivot and all three button lows | Inspect both ends of the sleeve. A floating arm and a palm edge on top of a cuff can look like the same break. |

The first drawing needs a backing fill. Leave the nose where the artist put it. The two joints need moving overlap. Use the original film, the M84 articulated arm and the [M87 examples](M87-REACH-PATHS.md) as distinct controls. The M87 artwork is specific to Vee. Phase 7A will make the diagnosis and corrections reusable.

## M87.1 · Find the first broken frame

**Implemented.** The [coverage inspector](M87-1-COVERAGE.md) found the eye leak, the loss of neck overlap from frame 438, and the cuff order error at 464. The earlier drawings failed 68 of 91 selected frames. The revised drawings passed all 91. These checks apply to the declared strips.

1. Add a versioned inspection file beside a Film v1 project. Identify the shot, frame interval, foreground part, underlying part and local sample region. Declare which part must cover each region. Allow an intentional opening during named poses.
2. Use M85 to project sample points through both parts and the camera. Record the pivot distance, fill overlap, uncovered width and visible layer separately. Compare a render with and without the underlying part inside the protected region. Ignore a narrow antialiasing band at a declared outer edge. Report unsupported masks, targets that cannot be resolved and fully hidden regions as unverified.
3. Report the first frame, worst frame, duration, crop and likely cause. Let an artist jump to the previous, current and next frame. Keep reports tied to a hash of the drawing, tracks and camera.
4. Include failures with correct pivots, a wrong layer order, a displaced pivot and an intentional gap between fingers. Test a camera move, a mirror and a second output size.

**Exit** — recover the three reported examples from the original or articulated control. A removed backing or reversed cuff order must fail even with aligned pivots. The intentional gap passes. An unverified frame cannot produce a passing report.

## M87.2 · Protect the face during expressions

**Implemented.** The [face coverage tool](M87-2-FACE-COVERAGE.md) uses a separate backing and an optional eye join. The Vee and Oz studies passed all 141 face observations in 97 frames. Undo restored the source film. M87.3 is next.

1. Separate the painted coverage of an open feature from its ink line. Support an editable backing shape or a local eye clip. Keep both attached to the head. Preserve the original stroke, ornament and feature transforms.
2. Check open, half-lidded and closed eyes, gaze extremes and the transition between each pose. Any line that belongs to the open eye must disappear with that eye. Check the hoop and nostril separately.
3. Render Reason and Paywall twice with identical motion. Compare the protected region with the eye hidden. Check for unintended changes outside the repair region. Repeat on a second face with different proportions.

**Exit** — no eye pixels show through the protected skin interior. No contour remains after the lid closes. The original nose path and transforms compare equal. Deliver the editable patch, reversal and close-ups.

## M87.3 · Keep the jaw on the collar and the hand in the sleeve

**Implemented.** The [joint study](M87-3-JOINT-COVERAGE.md) passed 195 frames. Both costumes retain the full reach, all 11 contacts and three button lows. The green costume exposed a thumb on the wrong side of the hand. The new hand view puts the thumb behind the palm. Independent review follows in M87.4.

1. Define two jaw anchors and two collar anchors in their own drawing spaces. Rebuild the neck sides and shadow between them. Keep the top behind the jaw and the lower edge under the collar. Draw a replacement pose if the contour crosses itself.
2. Test the original movement first. Compare a smaller head turn separately. Never reduce motion automatically to pass a coverage test.
3. Give the upper sleeve a fixed shoulder backing. Extend the wrist inside the cuff. Draw the cuff lip above the palm. Inspect the elbow, thumb and first knuckle through the full bend. Keep wrist rotation independent from the cuff.
4. Sample an interior strip across each join. Check the centre and each end as well as total coverage. Use a local width for each rig. For Vee, retain the M87 checks on the three shoulder samples and at least 14 of the 17 wrist samples including the middle five. Inspect the outside contour in motion as well.
5. Repeat with a moving torso, opposite arm, new camera and a second costume. Compare the button contact, palm dimensions and original head timing before and after each edit.

**Exit** — no exposed background, doubled cut line or severed silhouette in any tested pose. Preserve all 11 fingertip contacts and lows 468, 473 and 481. Report an unsupported pose with its crop and a drawing suggestion. Keep the last accepted drawing available.

## M87.4 · Review, reuse and release

**Implemented and reviewed.** The [motion inspector](M87-4-MOTION-INSPECTION.md) checked 84 frames of Night Post. The courier and robot share the envelope on frames 42–47. The automated checks, replay and undo passed. The reviewer marked all three axes for rework on the original take. The correction passed connection and acting. Drawing quality still needs work. Continue to M88 with that finding open. The take remains unapproved.

1. Add a joint and face view to the motion inspector. Toggle the original, corrected drawing and coverage overlay. Preview at normal speed and quarter speed. Save, undo, reopen and verify the same frames.
2. Run a second character through a nod, blink, reach and prop handoff. Have another viewer review the takes without labels. Record a separate verdict on connection, drawing quality and acting. Keep rejected takes.
3. Test both CLI and browser output. Include deliberately broken fixtures in continuous integration. Save a short comparison, inspection file, corrective recipe and before/after report. Keep source artwork and recordings outside the test suite unless already approved as fixtures.

**Release decision** — advance to M88 when the automated failures and independent visual review agree. Carry unresolved cases forward explicitly. M88 reuses wrist and shoulder checks for grips. M90 reuses face coverage. M91.1 still covers general bend deformation, volume and joints beyond these cases. M94 updates the skills after the controls have passed rehearsal.
