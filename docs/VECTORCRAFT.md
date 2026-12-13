# Edit artwork without losing motion

SVG-Agent keeps the rest pose, anchors, motion and shots in the original tree. Use a scoped revision to alternate native and VectorCraft edits. Use the existing single-fill workflow to maintain a full VectorCraft master.

## Stage a scoped revision

Run these commands from the repository root. The example requires the tested VectorCraft CLI for the external edit. Native editing works offline without the binary.

```sh
export VECTORCRAFT_CLI=/absolute/path/to/vectorcraft-cli
node --import tsx cli.ts project doctor
node --import tsx cli.ts project init out-ornament test/fixtures/vectorcraft/ornament.svg
node --import tsx cli.ts project capabilities out-ornament
```

Save one of the following objects in `change.json`. Indices start at zero.

```json
{"kind":"palette","changes":[{"target":"ribbon","fill":"#216594"},{"target":"east--lantern","fill":"#FF9042"}]}
```

```json
{"kind":"gradient","target":"gem","index":1,"fill":"#FF9452"}
```

```json
{"kind":"path","target":"ribbon","index":1,"dx":-3,"dy":4}
```

1. Copy the current revision from the capabilities result.
2. Stage the request. Use a fresh request ID for each edit.
3. Preview the returned revision and check `comparison`. A no-op can have zero changed pixels.
4. Commit only the reviewed revision.

```sh
node --import tsx cli.ts project revise out-ornament change.json --revision CURRENT --request-id first --backend vectorcraft
node --import tsx cli.ts project preview out-ornament --revision STAGED --out review.png
node --import tsx cli.ts project commit out-ornament --revision STAGED
```

For film projects, pass `--asset KEY` to capabilities, revise and preview. MCP offers the same operations through `scene.capabilities` and `scene.revise`. Pass the object under `operation` along with `asset`, `revision`, `requestId` and `backend`. The comparison lists the affected shots and each shot's inclusive local frame range.

| Operation | Accepted input |
| --- | --- |
| Palette | 1–32 distinct named shapes with explicit solid hex fills. Local changes on catalog instances survive compatible upgrades. |
| Gradient | One stop color on a private linear fill with 2–16 opaque hex stops and strictly increasing numeric offsets from 0 to 1. Detach catalog artwork first. |
| Path | One vertex of an unbound, untransformed, strictly convex closed path with 3–32 explicit absolute M/L/Z vertices and a solid fill. Each delta is at most 16 units per axis, with at most three decimal places. Preserve winding and convexity. Detach catalog artwork first. |

For these three operations, `auto` chooses native. An explicit VectorCraft failure stops the request. After inspecting the error you can request the native backend. A project that already has a full VectorCraft master continues to require the existing single-fill workflow for that asset.

The adapter checks the installed version, MCP input schemas and relevant command parameters against `src/backends/vectorcraft/tested.ts`. The recorded version is 0.12.0. Treat other builds and any skipped backend test as experimental. Verify with the real binary before updating signatures.

For a scoped edit the adapter sends the selection, ancestor frames and referenced definitions to a temporary VectorCraft document. It saves and reopens the document and checks the entire exported selection against the expected change. The project keeps the original SVG hierarchy and applies the verified operation locally. Temporary masters do not create a persistent full-art link. SVG-Agent checks protected pixels at 640 px in the rest pose. A vertex adjustment uses the union of both silhouettes. Review motion separately.

## Two Valleys

```sh
node --import tsx scripts/valleys.mts out-valleys
node --import tsx scripts/film-agent.mts package out-valleys/offline/project.json out-player
node --import tsx scripts/film-agent.mts render out-valleys/offline/project.json out-film
```

The demonstration uses the ten original whale tracks from *The Wandering Bell*. Each landscape uses the same pinned temple. The optional `parentGroup` on catalog placement binds the temple to the moving whale group. VectorCraft changes two lanterns in the night shot. The script verifies the unchanged sunset project, whale geometry, anchors, motion and offline reopen. Review `report.json`, `before.png`, `night.png` and `sunset.png`. The film is silent.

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
- For the single-fill workflow, select named shapes with explicit solid hex fills. Use six digits for a new color. The import checks reject duplicate IDs, singular transforms, scripts, external links, embedded animation, style rules, live text and unsupported elements. Do not flatten a rig to bypass a diagnostic.
- Automatic part remapping, arbitrary geometry changes and edited mesh textures require a separate binding workflow. The panel accepts matching Studio projects. Use the film CLI for Film v1.
- A finalized agent run still needs visual review. Incomplete agent output has a draft or empty status in `run.json` and exits with code 3.
- Run `npm run typecheck`, `npm test` and `npm run studio:e2e`. Set `VECTORCRAFT_CLI` for the linked-master and alternating ten-edit tests. Run `npm run e2e` for the browser suite. Human recognition and acting reviews are separate from these checks.

To compare the two-valley motion with the original short, run `node --import tsx scripts/verify-valleys.mts out-player/film.html /path/to/original/film.project.json`. The check samples the whale and seven moving parts in document coordinates at every frame. It removes the camera transform before comparison. A changed parent frame can alter the visible path even when the keyframes match.
