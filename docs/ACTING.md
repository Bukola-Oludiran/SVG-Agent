# Character acting and facial expressions

Milestone 37 compiles a versioned acting sheet into editable Motion v1 tracks inside Film v1. The player uses the same film in Studio, offline playback and export. All 12 study clips are silent. A technical pass leaves the creative decision pending until independent viewers describe the actions.

## Try Lantern Vale

Use new output directories. Run these commands from the checkout.

```sh
npm run film -- acting examples/acting/fox.film.json take examples/acting/fox.acting.json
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

## Direct another character

Start from [the fox sheet](../examples/acting/fox.acting.json) and the [profile schema](../src/characters/performance.ts). Keep `version` and `compiler` at 1. The sheet lists all consecutive shots of one layered SVG project in order. The action clock must advance without holds. Use separate drawings for independent uses. The current store tracks one active acting sheet per film.

- Each stable control ID must exist in the approved drawing. Put the head and shoulders inside the body. Put each hand group under the shoulders. Hand groups include their articulated arm artwork. Put the facial features under the head. Nest each pupil under its eyelid and each mouth under the jaw. The checks reject detached control groups.
- Use document coordinates for rotation pivots and degrees for joint limits. Use positive travel distances and signed fractions from −1 to 1 for offsets. The sample art marks moving groups with `data-motion-units="document"`. Positive motion y goes up.
- Map each supported view to an approved replacement group and its facial offset. Map mouth names to distinct groups. Use `missingPoses` for unsupported body poses. Missing drawings produce a request. The compiler never creates an unseen view.
- Start the first beat at frame zero. Use unique beat IDs. Leave space before the next beat for the delayed parts to arrive. The eyes move over at most three frames. Use an explicit head delay to lead with the eyes. The compiler suppresses any scheduled five-frame blink that overlaps a protected recognition interval.
- Pick a pose from rest, attention, preparation, reaction, hesitation, pursuit, greeting, recovery and sleep. Expressions include neutral, alert, doubt, joy, alarm and sleepy. The optional `override` fields control lean, lift, head, shoulders, left arm, right arm and mouth. A mouth override takes priority over the expression.
- Replacement drawings use absolute, mutually exclusive `visible` keys. The compiler checks every frame. Do not add a competing opacity or visibility cue. The generated track IDs and their digest are stored in `bake`. A direct change to any generated key blocks a rebuild until the artist resolves it.
- The compiler checks costume identity through a shared drawing, declared grip occupancy and gaze at each cut. It checks M36 rules and protected frames when a sequence is loaded. A stored M36 move also checks the approved acting sheet. Use the contact tools for measured grip geometry. The declaration alone cannot establish physical contact.

The compiler supports layered SVG drawings with a continuous action clock. Dialogue alignment, drawing new anatomy, and automatic physical contact correction remain outside M37.

## Revisions and agent tools

```sh
node --import tsx cli.ts project init history examples/acting/fox.film.json > base.json
node --input-type=module -e "
  import {readFileSync} from 'node:fs'
  const read = file => JSON.parse(readFileSync(file, 'utf8'))
  console.log(JSON.stringify({
    revision: read('base.json').revision,
    requestId: 'fox-take-one',
    sheet: read('examples/acting/fox.acting.json')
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

Install Playwright Chromium and FFmpeg. The renderer uses the local Film player. It checks both pupils, exclusive mouth and head drawings, diagnostics and three reverse seeks per take. The geometry check measures the pupil center in the eye's local ellipse. It is specific to these drawings.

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
