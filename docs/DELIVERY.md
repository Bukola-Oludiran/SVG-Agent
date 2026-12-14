# Reusable scenes and resumable delivery

M44 compiles a versioned location library to Film v1. Each shot keeps its own camera, performance and visibility cues. A shared edit creates a new catalog pin. An excluded reel keeps its previous pin. A shot override wins over the shared paint. Changes always go to a new source directory. Keep the old directory for rollback.

## Rehearse a delivery

Run from the repository root with the project dependencies and Playwright Chromium installed. The render memory sampler uses POSIX `ps`. MP4 export also needs FFmpeg with libx264 and ffprobe. Use fresh source, package and movie directories. Keep the cache separate.

1. Create the included three-minute **Passage** rehearsal and inspect its dependencies.

```sh
npm run --silent film -- delivery-init original
npm run --silent film -- delivery-inspect original
npm run --silent film -- delivery-library original review
```

2. Open `review/library.html` offline. Select **Shared scene**, **harbor** and **reel2** under **Keep current revision**. Check the three affected shots. Toggle a card to compare source colors. The cards show source artwork before camera and motion. Select **Save edit request** and keep the downloaded `edit.json`.
3. Render the original. If the process stops, run the same command again with the same cache path.

```sh
npm run --silent film -- delivery-resume original render-cache
```

4. Compile the requested revision. Compare the reported shot IDs with the preview. Reuse the same cache to render its changes.

```sh
npm run --silent film -- delivery-edit original revised edit.json
npm run --silent film -- delivery-resume revised render-cache
npm run --silent film -- delivery-sheets revised render-cache sheets 62
```

5. Open `sheets/index.html`. Check motion extremes, cut boundaries and contact events in the film. A sheet samples the complete program at equal intervals. It is a navigation aid.
6. Export an MP4 and a separate offline package.

```sh
npm run --silent film -- delivery-movie revised render-cache movie
npm run --silent film -- delivery-pack revised portable
npm run --silent film -- delivery-verify portable
```

The encoder reads the verified PNG sequence through a bounded pipe. The decode report checks the output dimensions, frame count and audio duration. The package builds directly from the pinned sources without using a render cache. It contains `index.html`, `library.html`, the compiled picture, editable source, credits, checksums and a playback WAV when sound is present. Preserve the directory layout.

## Authoring contract

See `src/film/delivery/plan.ts` and `scripts/delivery/rehearsal.mts` for the strict manifest and a complete example. Use `compileDelivery` and `savePackage` to build your own source. The manifest includes the frame rate, dimensions, color, chunk size, history length, optional M40 transitions, reels, scenes and stems. Shot and chunk intervals are half-open program frames.

- Scenes reference SVG artwork by catalog ID, positive version and SHA-256. Use the catalog's normalized JSON bytes for each file named `<hash>.json`. Use explicit palette bindings, provenance and local reuse terms. Outline fonts before import. The SVG subset rejects live text, external resources, scripts and ambiguous paint. The validator checks declarations. Artists remain responsible for reuse rights.
- Each reel lists ordered Film v1 shots with `scene` in place of `project`. An optional shot pin freezes that version. An override names a solid fill and a palette target. Each scene owns its motion tracks. Shot IDs must be unique across reels.
- Full-program stereo PCM16 WAV stems use 48 kHz. Name each file `<hash>.wav`. Set each stem's ID, gain, mute state, hash and local license. Stems already follow the program clock, including any musical crossfades. Transition audio must use carry mode. There are no external cue tracks in this package format.
- A stem edit uses `{"scope":"stem","revision":"CURRENT_HASH","stem":"flight","gain":0.5,"mute":false}`. Run `delivery-edit` as above. No picture chunks depend on audio gain.
- Use `npm run --silent film -- delivery-restore original backup.wav` to replace a missing stem with verified bytes. It cannot overwrite an existing file. Rebuild or restore corrupt files from a known good package. Verify again.

The mixer enforces the existing 64 MiB limit on the playback WAV and each individual stem. It accumulates one stem at a time, verifies the exact sample count and rejects clipping. Split longer programs into reels when one mix exceeds the limit. A revision hash detects drift. It does not identify an author.

## Checkpoints and recovery

The compiler resolves actual shot windows, outgoing and incoming transition branches, held poses, grip intervals and declared solver history. It evaluates overlap but publishes each program frame exactly once. Baked tracks use the absolute program clock. An invisible preceding shot's paint does not affect the next pose.

The checkpoint key covers effective picture inputs, camera, motion, particles, transitions, viewport, player bundle, renderer code, OS, architecture, Node and browser build. On restart the renderer verifies checkpoint metadata and every PNG. Partial or corrupt chunks are regenerated. A fresh page samples both sides of every join. The index is published only after all comparisons pass. Use one writer per cache.

The sheet builder handles up to twelve inputs per batch. It downsizes each to at most 240 pixels wide, checks saved thumbnails and retries a failed batch once. The browser only opens the small index images.

## Qualification

```sh
npm test -- test/delivery.test.ts
npm run e2e -- delivery.spec.ts --workers=1
node --import tsx scripts/delivery/benchmark.mts new-trial
```

The benchmark uses independent caches for three controlled interruptions during capture, halfway through the job and during join validation. It compares every resumed PNG hash against a cold baseline. It also checks local edit reuse, intentional damage and missing stem recovery. The report records render and recovery time, per-run checkpoint bytes, hit rates, Node peak resident memory and sampled aggregate browser RSS. Browser RSS can count shared pages more than once. Time excludes browser startup from individual runs. The overall elapsed time includes startup and package work.

For second-machine qualification, copy the complete package to a separate computer. Disconnect from the network, open `index.html` and play through a transition. Scrub to the final frame and open the library. Verify the transferred package with `delivery-verify` on that machine. Record the package digest, revision, machine, browser and outcome. A successful same-host relocation is a separate check.
