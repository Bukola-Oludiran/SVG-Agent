# Edit artwork without losing motion

This local pilot supports one solid fill change at a time. SVG-Agent owns the rest pose, pivots, motion and shots. VectorCraft owns an optional editable artwork master. A staged edit must survive reopening that master. The adapter compares two VectorCraft exports, then transfers just the verified fill to the original SVG tree. This preserves nested transforms even when VectorCraft flattens the export.

## Run the pickup example

Use a recent Node.js release compatible with the lockfile. Run commands from the repository root. Use a new directory for each output. The project commands work without a model key.

```sh
npm ci
# Optional. Omit this line for a native demo.
export VECTORCRAFT_CLI=/absolute/path/to/vectorcraft-cli
npm run demo:pickup -- pickup-demo
npm run film -- validate pickup-demo/after.film.json
npm run film -- package pickup-demo/after.film.json pickup-player
```

Open `pickup-player/film.html` with its companion script in the same directory. Use `npm run film -- render pickup-demo/after.film.json pickup-frames` for delivery frames. Rendering uses Playwright Chromium and video encoding uses FFmpeg. The film has 144 frames at 24 fps. The shot changes at frame 60. The hand holds the mug from frame 48 through 119.

The demo uses VectorCraft only if `VECTORCRAFT_CLI` is set. Check `engine` in the output. Expect `cafe.vectorcraft` only on the VectorCraft path. The demo retains the original and revised films, the action input project, baked motion, a reach report and a revision directory. Keep `examples/pickup/action.json` with the rest project to edit the action again.

## Revise a Studio project

1. In Motion Studio, use **Save project** to save a v1 project with named SVG parts. The example below uses the baked pickup project instead.
2. Check the backend and initialize a new project directory. The CLI can find `vectorcraft-cli` on PATH or use `VECTORCRAFT_CLI`. The tested version is 0.12.0.

   ```sh
   project() { node --import tsx cli.ts project "$@"; }
   project doctor
   project init sleeve pickup-demo/action.project.json
   ```
3. Read the current revision. Stage a single editable target with a unique request ID.

   ```sh
   revision() { node -pe 'JSON.parse(require("node:fs").readFileSync(0,"utf8")).revision'; }
   base=$(project inspect sleeve | revision)
   candidate=$(project paint sleeve --revision "$base" --target cuff \
     --fill '#f66c47' --backend vectorcraft --request-id sleeve-01 | revision)
   project inspect sleeve --revision "$candidate"
   project measure sleeve --revision "$candidate" --target cuff
   project preview sleeve --revision "$candidate" --out cuff-preview.png
   ```

4. Check the preview, motion hash and comparison. The contribution count measures the pixels that change when a part is hidden. A covered part or one with the same color as its background can have zero contribution. A zero count does not prove a successful visual edit. The comparison covers the rest pose at width 640. Review the moving part separately.
5. Commit the candidate after review. To reject it, leave the current revision unchanged.

   ```sh
   project commit sleeve --revision "$candidate"
   project export sleeve --out updated.project.json
   project master sleeve --out sleeve.vectorcraft
   ```

6. In `npm run studio`, open the original `action.project.json`. Under **Linked artwork**, select **Inspect update** and choose `updated.project.json`. Check the listed colors. Use **Apply colors** and scrub the animation. Use **Undo** to revert in Studio. Save the revised project separately.
7. Use `project undo sleeve --revision "$candidate"` to undo in the directory. Use `project redo sleeve --revision "$base"` to restore it. Studio history is separate.

For native edits, skip `doctor` and `master` and choose `--backend native`. The default `auto` follows an existing master and uses native edits for unlinked artwork. A linked project requires VectorCraft for further paint changes. Playback, inspection and export work offline. Changes made separately to an exported master do not sync back automatically.

## Bake a reach

1. Open `pickup-demo/rest.project.json` in Studio.
2. Under **Two-bone reach**, select **Load action** and choose `examples/pickup/action.json`.
3. Use **Check reach**. Inspect the first missed frame if the report shows an error.
4. Select **Bake keys**. Inspect the pickup, release and intermediate poses. Use **Undo** before baking another solution.

The equivalent file workflow keeps the input project unchanged.

```sh
project init arm pickup-demo/rest.project.json
project solve arm examples/pickup/action.json
project bake arm examples/pickup/action.json --out baked.project.json
```

`chain.root`, `joint`, `tip`, key points and the grip handle use document pixels with positive Y down. The elbow bend is -1 or 1. Optional `upperLimits` and `lowerLimits` use degrees relative to the rest pose. Start at frame zero and use strictly increasing frames. A required reach fails above the configured tolerance, which defaults to 0.5 px. A check can report unreachable frames. A missed initial grip blocks the action. Keys bake at the specified fps, so check subframes separately.

For SVG, nest the lower segment inside the upper segment. Apply transforms to an outer group. Use `data-motion-units="document"` for translated parents and for the independent prop. See [Edit a reach or plant a foot](CONTACTS.md) for moving parents, fixed contacts, optional prop rotation, interactive repairs and rendered measurements.

## Model Context Protocol

Start `node --import tsx cli.ts project mcp /absolute/path/to/sleeve` from the checkout as a stdio server. Each server operates on one initialized directory. It offers `project.open`, `scene.inspect`, `scene.measure`, `scene.patch`, `scene.preview`, `revision.commit`, `revision.undo`, `revision.redo`, `project.export`, `motion.inspect`, `motion.solve` and `motion.bake`. Use `requestId` in a patch. Pass an asset key for a film. Editing a shared asset affects every shot that uses it. Motion baking returns a separate Studio project.

The server does not forward arbitrary VectorCraft commands. A temporary process uses a private read and write directory for each edit. The client checks the tool catalog, the named path, paint and output. A failed edit leaves the current revision unchanged. Repeating a committed request with the same data returns its recorded revision. Reuse with other data fails. A competing commit invalidates an older staged edit.

For [2D arm references](REFERENCE.md), use `motion.reference`. For character transfer and shot timing, use `motion.learn`, `motion.retarget`, `film.inspect` and `film.hold`. See [the performance guide](REPERTOIRE.md).

## Limits and recovery

- Use trusted local project directories. Keep the manifest and all hash-named files together. Back up the directory before recovery. If a crash leaves `.write-lock`, check its PID and confirm that no writer is active before removing that lock. The store retains uncommitted objects.
- Only named shapes with explicit solid hex fills are editable. Use six digits for a new color. The import checks reject duplicate IDs, singular transforms, scripts, external links, embedded animation, style rules, live text and unsupported elements. Do not flatten a rig to bypass a diagnostic.
- Automatic part remapping, arbitrary geometry changes and edited mesh textures require a separate binding workflow. The panel accepts matching Studio projects. Use the film CLI for Film v1.
- A finalized agent run still needs visual review. Incomplete agent output has a draft or empty status in `run.json` and exits with code 3.
- Run `npm run typecheck`, `npm test` and `npm run studio:e2e`. Set `VECTORCRAFT_CLI` for the optional ten-edit test. Run `npm run e2e` for the browser suite. Human recognition and acting reviews are separate from these checks.
