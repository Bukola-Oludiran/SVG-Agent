# Storyboard direction

Milestone 41 adds an editable storyboard that compiles into Film v1 and the [M40 player](TRANSITIONS.md). The source film supplies reusable drawing projects, motion and sound. The board owns the panel order, action beats, framing, edits and review decisions. Keep both files. A panel ID survives reordering and identifies its shot throughout review and export.

## Direct a short film

Run the commands from the checkout. Use a new output directory for each revision.

1. Create the proposal.

   ```sh
   node --import tsx scripts/storyboard.mts propose examples/storyboard/fox.json fox-draft
   ```

2. Open `fox-draft/index.html` offline. Alternatively, run `npm run film:studio`. Open `fox-draft/source.json` as the film and select `fox-draft/board.json` under **Open storyboard**.
3. Select **Play boards**. The silent animatic steps through the existing drawings, source motion, camera poses, cues and reveals. It uses reference cuts. It skips new acting, physics and contact bakes. The action line describes the intended movement. A static drawing can remain still in this preview.
4. Select a panel. Change **Zoom ×** or one of the camera offsets. Positive offsets move the camera right or down. A zoom of 1.06 magnifies the drawing by 6%.
5. Select **Check impact**. Inspect the affected panels, boundaries and missing assets. Select **Apply preview** before saving or approving. Selecting another panel discards unapplied inputs.
6. Check both sides of the cut. Select **Approve panel** for each panel that is ready. Approval records a content digest. It does not authenticate a person or substitute for visual review.
7. Select **Save board**. Save the downloaded file as `reviewed.json`. You can also save unfinished work.
8. Inspect the build and compile the film.

   ```sh
   node --import tsx scripts/storyboard.mts inspect fox-draft/source.json reviewed.json
   node --import tsx scripts/storyboard.mts final fox-draft/source.json reviewed.json fox-film
   ```

9. Open `fox-film/player/index.html` for a multi-panel film. Use **Play from start**. A single panel uses `player/film.html`. Keep `board.json`, the original `source.json`, the compiled `film.json` and the manifest. The compiled film can contain baked motion. Always use the original source for future builds.

## Edit one panel

Open the source and saved board again. Use the previous build directory for the comparison.

```sh
node --import tsx scripts/storyboard.mts preview fox-draft/source.json reviewed.json fox-edit fox-film
node --import tsx scripts/storyboard.mts inspect fox-draft/source.json revised.json fox-film
node --import tsx scripts/storyboard.mts final fox-draft/source.json revised.json fox-next fox-film
```

Save the revised board as `revised.json` before the second command. Changes in `overrides` take precedence over panel defaults. All overrides use stable IDs. Dependencies in `dependsOn` must point to earlier panels. The compiler tracks them transitively. The impact list names the changed panels, removed panels and affected boundaries. An edit to a boundary alone changes the boundary hash. A camera edit affects that shot and its two adjacent transitions. Unchanged compiled projects can be reused when the source pin, motion recipe and action clock still match. A modified cached shot or project fails its hash check and is regenerated.

The compiler still checks the entire timeline, audio and declared continuity rules. The project is the unit of reuse for a shared motion bake. A rig or recipe edit can affect every panel that uses it. The dependency list cannot infer an undeclared narrative dependency.

## Migrate the Bell boards

Use the corrected [Bell II master](BELL-II.md) with the continuing night weather. Keep the source rows intact.

```sh
node --import tsx scripts/storyboard.mts import master/film.project.json examples/bell-ii/boards.json bell-draft examples/storyboard/bell.json
```

The last settings file is optional. By default the importer converts each camera row into editable keys. The Bell settings use `keepCameraSamples` to preserve the existing densely sampled curves while the imported framing and duration stay unchanged. Camera offsets and zoom apply to all those samples. Changing the framing keys or duration replaces the dense curve with the edited keys. The original rows remain available in `originalRows`.

Check six panels and 1,440 frames. Try a 1.06 zoom on `awakening`. The affected transitions should be `departure → awakening` and `awakening → crossing`. Inspect frames 1295 and 1296 for the night field. The supplied M36 rules also check the bell phase and the intentional lighting change. Bell limits each held preview pose to 12 frames. The extra sample just after a cue helps reveal short reactions.

## Write a brief

Use [fox](../examples/storyboard/fox.json), [lake](../examples/storyboard/lake.json) or [beacon](../examples/storyboard/beacon.json) as a template. Paths are relative to the brief. The input can be Film v1, a Studio project, SVG artwork or a pinned SVG catalog entry. For a catalog entry, supply its `pin` with `id`, `version` and `hash`. The importer checks the pin and stores a pinned copy of the resolved artwork in the source project.

- Write one panel per sentence or line. Separate beats within a panel with the `;` character. Use `close up`, `medium`, `wide`, `left`, `right`, `push in` or `pull back` for simple camera directions. The parser uses explicit cues. It cannot invent missing artwork or infer a new rig performance from prose.
- Supply the project, cast target IDs, environment, total frames and an existing recipe when needed. Give each panel an ID and a frame count with `ids` and `durations`, or let the proposer distribute integer frames and assign IDs. Keep those IDs for subsequent edits.
- A board uses `version: 1` and `compiler: "storyboard-1"`. Its `order` is authoritative. Each panel has a source project and frame, a duration, local beats, camera keys, staging offsets, visibility and reveal controls, asset requirements, cues and optional dependencies. The incoming panel owns the M40 transition. Overlaps subtract frames from the program total. Fixed windows need genuine source handles.
- Use `show` and `hide` with comma-separated target IDs for silhouette variants. A reveal turns a target on at the specified local frame. Do not assign two visibility rules to the same target. The editor rescales beat and framing keys when changing panel duration. It keeps the source frame and local cues fixed. Enter a matching program total. The compiler rejects events outside the panel and keys that collapse onto one frame.
- Declare missing turn views, hand drawings, masks, props and sound by ID. The checker also reads the selected rig recipe, project targets and sound sources. The animatic marks stand-ins and blocks approval and final output until the missing bindings are resolved. A damaged source that cannot pass Film v1 validation may require restoration before review.
- The `recipes` array accepts [acting](ACTING.md), [dynamics](DYNAMICS.md) and [poses](INBETWEENS.md) data in declared order. Their original constraints still apply. Use a continuous source clock for shared acting shots. Resolve contact errors and continuity findings before release.

## Verify

```sh
npm run typecheck
npm test -- test/storyboard.test.ts
npm run e2e -- storyboard.spec.ts --workers=1
```

For production measurements, time the board compile, offline package creation and first visible pose separately. Record new per-film code and interventions separately from the cost of making the original drawings and motion recipes.
