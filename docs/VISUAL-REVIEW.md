# Visual review and bounded correction

M42 reviews a rendered Film v1 program. Supply a separate plan with version 1 and compiler `visual-1`. The plan names what should be visible, when to measure it and which changes are intentional. Use [M34](REVIEW.md) for landmark checks and [M36](CONTINUITY.md) for declared shot continuity. Their results remain available separately.

## Inspect the last ferry

Run from the repository root with the project dependencies and Playwright Chromium installed. Use a new output directory.

```sh
npm run film -- visual-review examples/continuity/ferry.film.json ferry-review examples/visual-review/ferry.json
```

1. Open `ferry-review/index.html` offline.
2. Select the air check. Compare frames 47 and 48. The isolated field vanishes on the first incoming frame.
3. Inspect the proposed change at frame 48. The boat remains readable.
4. Select an action extreme or cut. Use the neighboring images to inspect the motion.
5. For more evidence, enter a program frame and select **Save extended plan**. Run the command again with that plan and a fresh output path. An agent can also append program frames to `extraFrames`.
6. Inspect `review.json` for rule measurements, documented exceptions, continuity, changed pixel counts, audio checks and rollback status. Each layer reading links the frame, isolated layer and the image without the target.
7. Restore a verified candidate to a separate file.

```sh
npm run film -- visual-undo ferry-review/candidate.film.json restored.json ferry-review/undo.json
```

For Bell II, use the original master with the missing final weather and [bell.json](../examples/visual-review/bell.json). This plan checks the first three frames of the final shot and the neighboring cut. It also samples the intentional change inside the cloud. Reviewing the corrected master should produce no additional weather patch.

## Specify intent

All visual intervals are half-open program frames. M34 checks retain their own shot-local convention. Supply a compiled [M41](STORYBOARD.md) `film.json` as input. Copy the contents of `transitions.json` into the review plan's `transitions` field when reviewing an M40 program. In an overlap, set the check's `shot` to the source whose target to isolate. Use samples where that source is mounted and visible. An ambiguous SVG ID or an unsupported effect stops the run.

The reviewer uses the film viewport at one device pixel per film pixel. It runs Chromium offline with an sRGB profile. For an SVG check it captures the frame, removes just the target from the composition and isolates the target without its siblings. Transforms and parent masks stay in place. The reviewer counts a changed pixel when the largest absolute RGB channel difference is at least 3 on a scale of 0 to 255. It counts isolated SVG support where alpha is at least 16. The particle check uses the entire shared weather canvas.

| Rule | Measurement | Default violation | Class |
| --- | --- | --- | --- |
| `visible` | Fraction of isolated support that contributes to the frame | Below 0.08 | Measured |
| `hidden` | Same fraction, before a reveal | Above 0.01 | Measured |
| `weather` | Fraction of the whole frame affected by weather | Below 0.002 | Measured |
| `exposure` | Mean weighted RGB brightness | Below 6 | Measured |
| `contrast` | Mean largest channel change over isolated support | Below 24 | Suspicion |
| `jump` | Mean largest channel change from the preceding frame | Above 75 | Suspicion |

A check supplies `id`, `kind`, `target`, `range`, `severity` and an optional threshold. A jump starts at frame 1 or later. Severity expresses a declared production priority. Confidence describes the evidence class. Neither establishes the cause of a defect. For example, a masked shape and one that matches its background can both contribute zero pixels. Inspect the isolated layer before deciding.

- Use `intent` for an intentional blackout, camera change, change of geography, palette or transition. Each interval has a reason and an explicit check list. A camera, geography or palette change can excuse a jump. It cannot excuse a vanished expression. Waived violations remain in the report.
- Use `extremes` for sampled minimum and maximum values of a named motion property in a shot. Use `prompts` for creative questions. The reviewer samples the cut pair, nearby frames, transition endpoints, requested frames, action extremes and every frame in each check interval. Intervening frames outside those intervals are unassessed.
- Use `regions` for rectangles in film pixels, each as `[x,y,width,height]`. Use `lockedFrames` for complete frame locks. A review can sample at most 7,200 frames and 20,000 rule-frame measurements. Split larger jobs.

## Limit revisions

Omit `repair` for read-only use. A plan can select one of two routes.

- For M36, include `sequence` and use `{"route":"weather","rule":"lake-air","check":"crossing-air"}`. A visible weather failure must agree with the declared continuation failure. This route tries one deterministic recompilation.
- For M34, include an existing `mechanical` plan with a unique check name and use `{"route":"mechanical","check":"join"}`. A high-confidence check needs a safe editable key. The original motion solver can try up to two revisions. The outer review cannot start a third attempt.

The verifier repeats all planned measurements, compares changed poses, neighboring frames, protected regions and downstream cut samples, and rechecks declared continuity. It compares source audio, clip schedules and transition timing. It verifies the inverse against the original film hash. A new or worse finding, unresolved primary failure, locked pixel change, audio mismatch or failed inverse blocks acceptance. Only a verified candidate receives `candidate.film.json` and `undo.json`. Use the original program sidecars with the candidate. The source file stays unchanged. Human review is still required for narrative and design.

## Reproduce the trial

Use separate fresh paths for the challenges and the answer key. Keep the key away from the runner. Build a new set before changing thresholds. The fixture generator creates 60 matched pairs across four illustration families. The trial uses one-second, 12 fps animations with different camera, particle and motion seeds. Faults cover loss of mist, an occluded expression, low contrast, an early reveal and an unintended blackout. Clean controls include an intended dark shutter frame and changes of geography and palette.

```sh
node --import tsx scripts/review/visual-fixtures.mts challenges answer-key.json
node --import tsx scripts/review/visual-batch.mts challenges trial 3
node --import tsx scripts/review/visual-score.mts challenges trial answer-key.json
node --import tsx scripts/review/severity.mts packet trial reviewer-packet
```

The batch freezes thresholds, input hashes, source hashes, runtime and eligibility before rendering. The scoring command verifies the complete run before reading labels. A fault counts only when its specific rule fires. Any noncreative finding on a clean clip counts as a false alarm. Only the 12 weather faults have a declared mechanical restoration. Report verified corrections divided by those 12 and by all 60. Keep M34's single-rig study separate.

Give each independent reviewer only the extracted packet and a different reviewer code. Have them work individually and export complete responses. Keep the score and source directories private until review is complete.

```sh
node --import tsx scripts/review/severity.mts compare trial agreement.json first.json second.json
```

The tool requires at least two complete ballots with distinct codes for this run. It reports exact agreement, mean absolute ordinal difference and a confusion matrix per reviewer. A coordinator must confirm independence. Distinct codes alone cannot establish it.

These procedural cases test the declared rules under controlled changes. They cannot estimate performance on arbitrary films. Review the evidence separately on a production sequence.
