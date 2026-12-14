# Scene continuity in Film Studio

Milestone 36 adds a versioned sequence file to [Film v1](BELL-II.md). The film remains playable by itself. Keep the sequence beside it to edit shared state, approve a reset or move a cut. Existing films need no migration. With no sequence, the checker makes suggestions and marks cuts **unassessed**. A pass covers only the declared rules.

## Review a cut offline

1. Build the ferry example.

   ```sh
   npm run film -- package examples/continuity/ferry.film.json ferry-player --sequence examples/continuity/ferry.sequence.json
   ```

2. Open `ferry-player/film.html` beside `player.js`.
3. Expand **Scene continuity**. Confirm that the incoming shot lacks its weather layer.
4. Select **Preview correction**. The left panel shows the outgoing frame. The middle and right panels show the current and proposed film.
5. Scrub around the cut. Clear **Lock incoming camera** to see each shot through its own camera.
6. Check **Shots, cues and evidence**. Confirm that only `close` changes.
7. Select **Apply preview**. Verify that the cut passes at frame 48.
8. Select **Preview move** with a delta of 6. Confirm the cut moves to frame 54.
9. Apply the move. **Undo continuity edit** restores one edit at a time.
10. Save the film and the sequence separately. Studio keeps the last eight continuity edits in memory. Use the project store for durable history.

For an intentional break, select the rule, enter a reason and select **Declare reset**. Review the proposal before applying it. A recorded reset expires if its source or frame range changes. **Keep for review** discards the proposal and leaves the issue open. A deliberate transition with explicit values can be authored as a `change` rule in JSON.

## Repeat the workflow with the CLI

Use new output directories. The two check commands below exercise a missing layer and an incorrect seed in a three-shot scene.

```sh
npm run film -- continuity-check examples/continuity/ferry.film.json ferry-check examples/continuity/ferry.sequence.json --images
npm run film -- continuity-check examples/continuity/orchard.film.json kite-check examples/continuity/orchard.sequence.json
node --import tsx cli.ts project init ferry-store examples/continuity/ferry.film.json > base.json
node --input-type=module -e "
  import {readFileSync} from 'node:fs'
  const read = file => JSON.parse(readFileSync(file, 'utf8'))
  console.log(JSON.stringify({
    revision: read('base.json').revision,
    requestId: 'restore-ferry-1',
    sequence: read('examples/continuity/ferry.sequence.json'),
    edit: {operation:'repair',rule:'lake-air'}
  }))
" > request.json
npm run film -- continuity-preview ferry-store comparison request.json --images
```

Check `report.json` for findings, rule decisions, unassessed cuts and the legacy pose report. A successful check can contain findings. Read the count in automation. A malformed input or a blocked edit throws an error. The optional PNGs use final particle quality at 640 pixels wide. `images.json` contains their SHA-256 hashes. The preview adds `preview.film.json`, the compiled `sequence.json` and `impact.json`. Use the preview hash only after review.

```sh
preview=$(node -p "require('./comparison/impact.json').revision")
npm run film -- continuity-apply ferry-store "$preview"
node --import tsx cli.ts project pack ferry-store --out ferry-offline
node --import tsx cli.ts project undo ferry-store --revision "$preview"
```

The stored revision includes both film and sequence. Subsequent requests may omit `sequence` to reuse the saved rules and pinned source. Supply a new request ID for each edit. Reusing a committed ID with the same request returns the original result. It does not redo an undone edit. A changed request with that ID fails. Apply checks the parent revision and immutable object hash. If image capture fails, the service leaves the current revision in place. Discard the incomplete output directory and retry with a fresh destination.

### Agent tools

| Tool | Input | Result |
| --- | --- | --- |
| `film.continuity.inspect` | Optional `revision` and `sequence` | Current or selected revision, decisions, findings and cut status |
| `film.continuity.preview` | `{request}` with the same fields as request.json | Preview revision, impact and undo target |
| `film.continuity.apply` | `{revision}` with the preview hash | Published revision, parent and current head |

Use `film.preview` on the parent and preview revisions to fetch images on demand. Existing `film.inspect` remains available for pose, visibility, facing, gaze and grip diagnostics.

## Author rules

Use the [Bell example](../examples/continuity/bell.sequence.json) and [strict schema](../src/film/continuity/schema.ts). Use unique rule IDs and adjacent shots in playback order. Each field can have one writer at a cut. Use integer frames from zero. Ranges exclude the end frame. A fade specifies its first and last samples, both inclusive.

| Rule | Evidence |
| --- | --- |
| `particles` with `continue` | The first shot supplies the recipe. The compiler pins the recipe and hash. It derives offsets, birth windows and an optional film-end fade. Use `preserve` only to compare layer presence. |
| `wind` | Name the emitter in `entity`. Check its vector and seed. A continuing rule also checks the clock. |
| `lighting` | Compare project IDs or bind a named surface with a light or palette ID. |
| `appearance` | Compare a bound material, variant or direct solid SVG fill. Bind a material when lighting changes its color. |
| `ownership` | Name the prop. The checker resolves the grip interval and hand across projects. Declare a transfer as a change at the cut. |
| `motion` | Name the entity and numeric property. Check the next world sample and direction against the outgoing track. Set `tolerance` in property units. |
| `facing`, `gaze` | Compare performance declarations. Gaze can use an entity mapping. |
| `audio` | Name the clip. Check the source length, schedule, trim, mute, gain and cut stop. A continuing clip must play through the first six incoming frames or the end of a shorter shot. |

A binding maps `entity` to `project` and `target`. Optional fields include `variant`, `anchor`, `material`, `palette` and `light`. Use matching target IDs directly when they already agree. Missing required evidence blocks the edit. These checks use authored metadata. They cannot infer a costume, grip geometry, light direction or perceived loudness from rendered footage.

A `preserve` rule compares both sides. A `continue` rule advances time. A `change` rule requires `from`, `to`, a reason and `at: {shot, frame: 0}` for the incoming shot. A `reset` rule covers one named cut with a reason. A reset made with the editor or API also records its source revision, target and frame range.

### Edit limits

- Only a declared, unambiguous weather sequence supports automatic repair. Other domains require author review. All declared checks must pass before publication.
- A move uses `{operation:"moveCut", outgoing:"wide", incoming:"close", deltaFrames:6}`. A positive delta extends the outgoing shot. A reset uses `{operation:"reset", rule:"lake-air", reason:"Below deck"}`.
- Declare camera handles explicitly. The compiler preserves retained integer samples and holds the edge camera for extensions. It rejects cuts with held poses, visibility cues, missing motion handles or conflicting weather. Total handles at one cut cannot exceed 240 frames. A trimmed shot is limited to 7,200 frames. A weather verification span is limited to 24,000 frames.
- A short birth interval can alter the initial particle distribution. The compiler rejects intervals shorter than the emitter lifetime. Keep a film-end fade within the final shot.
- The preview checks all projected particle IDs, generations, color, angle, size, turn and opacity against one uninterrupted simulation. Position tolerance is 0.01 pixel. Scalar tolerance is 0.0001. Reduced-motion playback suppresses particles.
- `lockedFrames` protects sampled camera, shot identity, motion time and projected particles. The impact lists shot ranges, camera handles, asset and soundtrack hashes, scheduled cues and projected changes. Projected changes are an estimate of visible differences. Use rendered PNGs to prove pixel equality.

## Reproduce the tests

Build the corrected master with [the M35 instructions](BELL-II.md). Keep its independent checks. The benchmark reconstructs the missing layer defect in memory and checks exact restoration, a six-frame move, two undo operations, 100 shuffled seeks and 12 reverse seeks. Add the original and corrected PNG directories as the last two arguments to hash frames 0 through 1,295.

```sh
node --import tsx scripts/continuity/bell.mts master/film.project.json bell-proof
npm run film -- render bell-proof/retimed.json retimed-render
npm test -- test/continuity.test.ts
npm run e2e -- continuity.spec.ts
node --import tsx scripts/continuity/fixtures.mts trial
node --import tsx scripts/continuity/batch.mts trial/inputs predictions.json
node --import tsx scripts/continuity/score.mts trial predictions.json
```

The generator creates 120 randomized synthetic cases with three simple drawing variants. Keep the private key outside the detector. Score exact rule, entity, domain and boundary matches. Count unknowns separately. These cases exercise declared state. They do not measure generalization to unseen productions or independent artist review.

On the development Apple M2, the initial Bell run took 51 ms at p95 across 30 warm inspections. This excludes loading, rasterization and export. The corrected trial detected 10 of 10 faults in each of weather, lighting, appearance, ownership, motion and audio. It flagged none of the 60 controls. All 10 eligible weather edits passed verification and undo. Coverage was 10 of 60 total faults. The initial fixture generator lacked required prop tracks. The corrected set added the same tracks to all inputs and kept the labels fixed.
