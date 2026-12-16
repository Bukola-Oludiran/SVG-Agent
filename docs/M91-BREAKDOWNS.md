# M91 · Last Stop

Ida knows exactly where to stop. She starts to move the lever, changes her mind and looks down the line. The brake hits its stop at frame 61. Her hand stays on the handle while her head, shoulder and sleeve recoil at different strengths.

## Run the study

Use an SVG-Agent checkout with dependencies installed. Choose a new output directory for each build.

```sh
node --import tsx scripts/film-agent.mts brake-demo last-stop
```

1. Open `last-stop/review.html` in a browser. The editor works offline.
2. Choose **Peak**. Switch between **Restrained**, **Intended** and **Pushed**. The two lower pictures retain frame 61 for comparison.
3. Change one strength. Select **Preview**. Compare impact, peak and settle.
4. Select **Turn**. Frame 36 is an editable breakdown. Select **Draw on this frame**. Choose a replacement view and draw a stroke on the face. Select **Preview drawing**.
5. Select **Approve**. Change the hesitation to 19. Preview again. The approved stroke stays registered to the head.
6. Select **Approve** and **Save plan**. Use **Open plan** to preview a saved revision. **Discard** returns to the last approved version. **Undo** returns to the previous approval. **Restore** recalls the embedded version.
7. Rebuild from the downloaded plan.

```sh
node --import tsx scripts/film-agent.mts brake-build brake.json revised
```

The plan includes the three intensity settings, cadence, decisions, smear limits and approved ink. It references the original art generator and WAV fixture in this checkout. A film JSON is self-contained. The editor retains undo history while the page is open. The plan stores the accepted state only. The drawing tool switches a full view and adds local ink. Change the SVG generator to reshape existing filled contours.

## Exposure decisions

All ranges start at zero or later. The end is exclusive. The film contains 120 frames at 24 fps. The head turns during the first spoken line. The body has its own keys. Speech and the moving scenery retain their clocks on twos.

| Frames | Head drawing decision |
| --- | --- |
| 0–20 | Hold the three-quarter view. The glance leads the turn at 26. |
| 21–29 | Interpolate matched chin landmarks in one view. |
| 30–33 | Articulate the turn using the angle bank. |
| 34–36 | Use three separate drawings in sequence, including on twos. |
| 37–38 | Replace the face with the edge view. Frame 38 is the last exposure of the far eye. |
| 39–84 | Use the profile. Frame 39 omits the far eye. The mouth, nose and cheek move to their profile positions. |
| 85–93 | Turn back through the angle bank. |
| 94–119 | Hold the final glance during “Almost.” |

The crease covers the stripe from 64 through 68. Its material position remains at the same fraction of the upper arm. The stripe returns at 69. The smear occupies 63 and 64. The three versions share the grip, impact, gaze cues and first settled pose at 82. Keys at 0, 29, 39, 61, 66, 82, 94 and 119 protect the selected drawings. The recoil strength can change the placement of the peak. Each protected exposure starts a new sample on twos.

In **Interval decisions**, try changing the second interval from `["cab","draw"]` to `["cab","rail"]`. The contour guard requests a new breakdown. It also rejects ambiguous landmarks, changed segment counts, reversed winding and crossings. Rejected previews do not replace approved drawings. An explicit override has its own frame, view, ink and content digest. A stale approval or a duplicate on a protected frame fails before rendering.

## Evidence and limits

The build produces `turn-sheet.svg` and `contact.svg` with PNG copies. Each take has a Film Studio document and an exposure report. The intended take also has an alternate cadence film. All versions use `mix.wav`. The original dialogue uses the M48 Kokoro v1 int8 generator with `af_heart` at 0.98 and 0.86. The fixture includes trimmed WAVs and token estimates. The rail noise, stop and bell are procedural. No speech model is needed for playback.

The browser test seeks all 120 frames and eight reverse half-frame positions in each of four films. It checks the active drawing groups, mouth and pupil counts, overlap samples at the neck and shoulder, grip geometry and a material point on the stripe. It checks both stripe coverage and the fold above it. These are sampled geometry checks. Review the actual art and timing at playback speed. The sleeve uses a shaped upper-arm surface and an articulated forearm. It does not solve arbitrary deep bends. M91.1 investigates that construction.

The daylight regression uses the courier production from the M54 morning sequence. It checks Mira’s paint order through 216 frames, then deliberately exchanges the jacket and far sleeve slots. The resulting pelvis overlap must fail. The repaired production keeps the whole far arm behind the jacket and the head and near arm in front.

```sh
node_modules/.bin/vitest run test/brake.test.ts test/drawing-interval.test.ts test/turn.test.ts
node_modules/.bin/playwright test e2e/brake.spec.ts --workers=1
```
