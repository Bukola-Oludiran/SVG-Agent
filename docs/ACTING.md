# Character acting and facial expressions

Milestone 37 compiles a versioned acting sheet into editable Motion v1 tracks inside Film v1. The player uses the same film in Studio, offline playback and export. All 12 study clips are silent. A technical pass leaves the creative decision pending until independent viewers describe the actions.

For a full-body character with separate joint pivots for each angle, see [Character model sheets](MODEL-SHEETS.md) and the [Phase 4 roadmap](PHASE-4.md). Use [Facial acting](FACIAL-ACTING.md) to edit expressions across those angles.

## Try Lantern Vale

Use new output directories. Run these commands from the checkout.

```sh
npm run film -- acting examples/acting/fox-poses.film.json take examples/acting/fox-poses.acting.json
npm run film -- package take/film.project.json player --acting take/acting.json
```

1. Open `player/film.html` beside `player.js`.
2. Play the scene once.
3. Expand **Character acting**.
4. Select frame 20 in the pose strip. The eyes turn before the head.
5. Enable **Previous pose overlay**. Compare the pose with frame 12.
6. Change **Expression** to **joy**. Leave the body pose alone.
7. Select **Preview pose**. The main film stays unchanged.
8. Select **Apply take** to publish the draft in memory.
9. Play the scene to check the new expression.
10. Save the film and acting sheet together. Use **Undo** to restore the preceding take.

Use **Stepped poses** to check timing before easing. Set the arrival frame, transition length and separate head and shoulder delays in frames. Set **Gaze target** and **Head view** independently. Apply publishes all draft beats. Studio keeps eight takes in memory. Use the project store for persistent undo and redo.

## Use eye drawings in Milestone 37.2

New Lantern Vale takes use `compiler: 3` and sheet `version: 1`. A drawing contains the visible eye opening, its liner and the clipped interior. The closed drawing contains only lid paths. A `visible` track switches the entire drawing in one frame. Each side has its own tracks. A wink changes one side.

1. In **Character acting**, select **F 8 · both**.
2. Select **Preview blink**. Check that both sides read **closed (24/24)**.
3. Move **Preview frame** between 6 and 11. The readout under the preview shows the selected drawing on each side.
4. Select **Left** and set **Hold** to 3.
5. Select **Preview blink**. Only the left eye should stay closed from frames 8 through 10.
6. Preview the event at frame 20. The recognition beat protects the turn.
7. Select **Apply take** and save both files. **Undo** restores the previous take.

### Generate a round or oval eye

The [drawing helper](../src/characters/draw-eye.ts) builds the SVG and the matching controls. Use local SVG coordinates. Give each eye a unique ID. The default count is 24, including the fully closed drawing. The upper liner and the clip boundary use the same Bézier curve.

```ts
import { drawEye } from './src/characters/draw-eye'

const left = drawEye({ id: 'leftEye', x: -39, y: 0, rx: 25, ry: 28 })
const right = drawEye({ id: 'rightEye', x: 39, y: 0, rx: 25, ry: 28 })
const eyeArt = left.svg + right.svg
const bindings = {
  lids: [left.socket, right.socket],
  pupils: [left.pupil, right.pupil],
  eyeDrawings: [left.rig, right.rig],
}
```

Put `eyeArt` in the face group. Add `bindings` to `profile.controls` and keep the existing `gazeRadius`. Start with the unbaked drawing and remove old eye layers and `eyelids` bindings. See the [complete example](../examples/acting/fox-poses.acting.json) and [study generator](../scripts/acting/drawings.mts).

### Supply custom drawings

Use [eyeDrawings](../src/characters/eye-drawings.ts) for each eye. Set `poses` to 3–32 drawings, ordered from `closure: 0` to `closure: 1`. The spacing can vary.

- Each `target` must be a separate group directly under the stationary socket. Keep the liner, lashes and decorative paths in that group. Put all eye artwork that should disappear at closure inside the drawings. A fixed outline beside the drawings would remain visible.
- Each open pose needs an `interior` group with a local `clip-path` that matches the liner. Put the white and a `pupil` group directly inside it. Put all iris details and glints inside that pupil. Use the same geometry, gaze origin and units for every pupil. Bind `controls.pupils` to the first pair.
- Omit `interior` and `pupil` on the final drawing. Keep only the closed lash paths. At rest show the first drawing and give the other groups `opacity="0"`. Keep IDs unique across both eyes.
- Compiler 3 combines the upper and lower controls into one closure value per eye. The upper input contributes `upperWeight` and the lower input contributes the remainder. The generated round eye uses 0.72. The default for custom designs is 0.84. The nearest drawing wins, with ties going to the more open pose. At or above `closeAt` (default 0.875), the compiler always selects the closed drawing to prevent a sliver of iris from showing. Use separate panel controls in compiler 2 if the two edges must move independently.
- `impact.eyeChanges` contains two lists of frame numbers and drawing IDs. They use take-local frames. Each pupil copy receives the same gaze motion. Do not add extra motion or visibility cues to the eye controls.

Existing compiler 1 and 2 sheets keep their playback. A new set of approved drawings is required to upgrade an existing character. The compiler cannot infer a hidden lash or distinguish every painted detail in a custom path. Inspect the corners, the first reopening frame and any decorative marks at full size.


## Timing and compiler 2 compatibility

1. Open **Character acting** and select **F 8 · both** under **Blinks and winks**.
2. Select **Preview blink**. Both lids should meet. Drag **Preview frame** from 6 to 11. The white of each eye and its pupil keep their shape under the lids.
3. Set **Eye** to **Right**. Left and right refer to the screen in the front view.
4. Set **Hold** to 3. Select **Preview blink**. Only the right eye should close from frame 8 through frame 10.
5. Select the event at frame 20. Select **Preview blink**. The status shows that the compiler suppressed the blink so the viewer can see the turn.
6. Select a pose. Try **tired** or **sad**. Adjust **Eyelid closure** for either eye. Select **Preview pose** to check the result. **Use expression** clears only the four eyelid adjustments on that beat.
7. Select **Apply take**. Save the film and matching acting sheet together.

**Timing.** A number in `blinks` gives the first fully closed frame. The default blink closes over two frames, holds for one and opens over three. Each phase accepts 1 to 120 frames. Use **Add** at the preview frame to insert a blink. Set **Closed at** to move it. **Remove** deletes the selected event. The compiler checks the entire event against the take and each recognition interval. Active events on the same eye must have separate frame ranges. Opposite eyes can move independently across a cut.

The following sheet fragment adds a blink and a right wink. The compiler records the timing and suppression result in `impact.blinkEvents`.

```json
{
  "compiler": 2,
  "blinks": [8, {"frame":91,"eye":"right","closeFrames":2,"holdFrames":4,"openFrames":5}]
}
```

Use `override.eyes.left.upper`, `override.eyes.left.lower` and their `right` equivalents on a beat. Set each value between 0 (open) and 1 (at the seam). Unspecified controls use the current expression. For example, `{"eyes":{"left":{"upper":0.52}}}` in `override` lowers just the left upper lid. A blink follows any expression change underneath it. It returns to the current pose when it finishes.

**Drawing setup.** Keep sheet `version` at 1. Use `compiler: 2` for the [panel example](../examples/acting/fox.acting.json). In `profile.controls`, keep the two stationary eye groups in `lids`. Add `eyelids` in screen order. Each entry names two SVG groups and two positive travel distances. The fox uses `{"upper":"upper0","lower":"lower0","upperTravel":47,"lowerTravel":27}` on the left.

- Place the eye white, pupil group and a fixed group with `clip-path="url(#socket0)"` directly inside the eye group. Use a clip path that covers the entire eye outline. Give each eye its own IDs.
- Inside the clip group, draw the lower lid first. Draw the upper lid and its curved lash above it. Position both panels outside the open eye. Set the travel so the two edges meet. The compiler moves the upper panel down and the lower panel up on separate `y` tracks. It leaves the gaze tracks independent.
- Start from the original unbaked film when upgrading a drawing. Add the groups and distances before you switch compilers. Use its input sheet without a previous bake receipt. Compiler 1 keeps the original eye scaling for existing films. A compiler 2 sheet with missing eyelid art requests the missing controls. Do not add a second blink preset to the eye.

The [eyelid compiler](../src/characters/eyelids.ts) supplies the timing and expression values to both versions.

## Direct another character

Start from [the fox sheet](../examples/acting/fox-poses.acting.json) and the [profile schema](../src/characters/performance.ts). Use the compiler that matches the drawing. The sheet lists all consecutive shots of one layered SVG project in order. The action clock must advance without holds. Use separate drawings for independent uses. The current store tracks one active acting sheet per film.

- Each stable control ID must exist in the approved drawing. Put the head and shoulders inside the body. Put each hand group under the shoulders. Hand groups include their articulated arm artwork. Put the facial features under the head. Nest each pupil in its stationary eye group and each mouth under the jaw. The checks reject detached control groups.
- Use document coordinates for rotation pivots and degrees for joint limits. Use positive travel distances and signed fractions from −1 to 1 for offsets. The sample art marks moving groups with `data-motion-units="document"`. Positive motion y goes up.
- Map each supported view to an approved replacement group and its facial offset. Map mouth names to distinct groups. Use `missingPoses` for unsupported body poses. Missing drawings produce a request. The compiler never creates an unseen view.
- Start the first beat at frame zero. Use unique beat IDs. Leave space before the next beat for the delayed parts to arrive. The eyes move over at most three frames. Use an explicit head delay to lead with the eyes. The compiler suppresses any scheduled blink that overlaps a protected recognition interval.
- Pick a pose from rest, attention, preparation, reaction, hesitation, pursuit, greeting, recovery and sleep. Expressions include neutral, alert, doubt, joy, alarm, sleepy, tired and sad. The optional `override` fields control lean, lift, head, shoulders, left arm, right arm and mouth. A mouth override takes priority over the expression.
- Replacement drawings use absolute, mutually exclusive `visible` keys. The compiler checks every frame. Do not add a competing opacity or visibility cue. The generated track IDs and their digest are stored in `bake`. A direct change to any generated key blocks a rebuild until the artist resolves it.
- The compiler checks costume identity through a shared drawing, declared grip occupancy and gaze at each cut. It checks M36 rules and protected frames when a sequence is loaded. A stored M36 move also checks the approved acting sheet. Use the contact tools for measured grip geometry. The declaration alone cannot establish physical contact.

The compiler supports layered SVG drawings with a continuous action clock. Dialogue alignment, drawing new anatomy, and automatic physical contact correction remain outside M37.

## Revisions and agent tools

```sh
node --import tsx cli.ts project init history examples/acting/fox-poses.film.json > base.json
node --input-type=module -e "
  import {readFileSync} from 'node:fs'
  const read = file => JSON.parse(readFileSync(file, 'utf8'))
  console.log(JSON.stringify({
    revision: read('base.json').revision,
    requestId: 'fox-take-one',
    sheet: read('examples/acting/fox-poses.acting.json')
  }))
" > request.json
npm run film -- acting-preview history proposed request.json
```

Review `proposed/impact.json` and `proposed/film.project.json`. The impact lists the affected shots, channel owners, frame range, cut decisions and suppressed blinks. Missing drawing requests go into `missing-art.json`. To publish an approved preview and test recovery, run the following commands.

```sh
revision=$(node -p "require('./proposed/impact.json').revision")
npm run film -- acting-apply history "$revision"
node --import tsx cli.ts project pack history --out portable
node --import tsx cli.ts project undo history --revision "$revision"
```

Use `film.acting.inspect` to read the saved sheet, pose names, expressions and shot timing. Pass `{request}` to `film.acting.preview` using the same JSON above. Use `film.preview` on the returned revision for images. Call `film.acting.apply` with `{revision}` after review. The current head must still match the parent. A repeated request ID with changed content fails. For the next edit, use a fresh request ID and the saved sheet with its bake receipt.

## Rebuild and screen the study

Install Playwright Chromium and FFmpeg. The renderer uses the local Film player. It checks both pupils, exclusive mouth and head drawings, diagnostics and three reverse seeks per take. The geometry check measures the pupil center in the eye's local ellipse. It is specific to these drawings. The final render checks eye and pupil transforms relative to the face. For compiler 3 it checks that one drawing is visible on each side at every frame. It hides each whole eye interior in selected open frames and at closures, including held winks. The image must change only on an open side. For compiler 2 the comparison covers only the pupil.

```sh
node --import tsx scripts/acting/study.mts takes
node --import tsx scripts/acting/render.mts takes boards block
node --import tsx scripts/acting/render.mts takes clips final
node --import tsx scripts/acting/screen.mts clips screening.html
node --import tsx scripts/acting/score.mts clips/private.json
```

Keep `clips/private.json` separate. Give each independent viewer only `screening.html`. It randomizes the order, shows each silent clip once and collects free text, recognition time, observed defects and approval. Responses stay local until the viewer downloads and returns the JSON file. Use separate viewers. Unique browser IDs alone cannot prove independence.

Preserve the original ballots. Have a reviewer who cannot see the answer key add `codedAction` to each response in a copy. Use `follow` for choosing to pursue after hesitation, `flee` for retreat, `wave` for greeting, `wake` for waking with a start, and `unclear` when the description is ambiguous. Keep uncertain answers in the denominator.

```sh
node --import tsx scripts/acting/score.mts clips/private.json coded-1.json coded-2.json coded-3.json
```

The scorer checks clip hashes and rejects missing or duplicate responses. It requires at least three complete ballots and a strict majority for at least 10 of the 12 clips. It preserves disagreement. No human ballots accompanied this implementation.

## Inbetweening

See [Pose intervals and contact repair](INBETWEENS.md) for story poses, timing comparisons, foot plants and hand contacts in Motion Studio.
