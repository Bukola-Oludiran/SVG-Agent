# M54 · Recurring cast, locations and props

**Still Here** is a 16-second, two-reel example at 24 fps. Mira hands Pip to Sol. When she returns on the night shift, she discovers they are still there. The time cut changes the sky, the light and her uniform. Sol keeps the parcel. All four shots use the same character models and the same 3D station.

| Program frames | Reel | Shot | Action |
| --- | --- | --- | --- |
| 0–215 | one | pass | The M53 handoff. Both hands hold the parcel before ownership moves from Mira to Sol on frame 146. |
| 216–324 | two | late | Later that shift, Mira asks why Pip is still here. The camera follows the gesture. |
| 325–354 | two | alibi | Cut on the parcel lift for Pip's answer. |
| 355–383 | two | reaction | Cut back to Mira for the silent reaction. |

## Build and inspect

From an installed checkout, use a new directory for each output. All operations use local assets.

```sh
npm run film -- series demo still
npm run film -- series inspect still
npm run film -- series inspect still jacket
npm run film -- series inspect still crate
```

Open `still/review.html` offline. Select an asset to list the shots and versions. Select a row to seek. Compare frames 145 and 146 to see when ownership changes. Check the handoff and night shift on either side of frame 216. Select **Preview dispatch** to try the day jacket in the night scene. The preview changes only the displayed artwork. **Save edit request** downloads a proposed switch to the other night jacket, including the current revision and shot list.

## Make a scoped change

The demo saves the earlier edition in `still/original`. In that edition both scenes use the orange jacket. To recreate the violet version from the earlier edition, run the following.

```sh
npm run film -- series preview still/original afterhours midnight change.json
npm run film -- series apply still/original change.json revised
```

Inspect the preview before applying it. It lists `late`, `alibi` and `reaction` as affected and `pass` as preserved. Shot usage means the asset is bound in the shot project. A close crop can still hide it. Each request addresses a specific source revision. Changing its version, digest or shot list invalidates it. Keep the earlier directory for rollback. Apply the editor's downloaded `jacket.json` to `still` to restore orange in the second scene.

## Authoring model

- `series.json` orders reels, scenes and shots. Each scene pins a logical asset ID, kind, version and SHA-256 content digest. Pin model geometry separately from its costume palette. Keep the voice preset stable while different lines use different WAV hashes. The story lock covers the recordings, cue timing and source projects.
- `story.json` preserves the editable body, turn, stage, set, artwork, timing and dialogue inputs. `film.json` is the complete Film v1 program. `report.json` contains the usage index, owner events and required story facts. `lock.json` detects drift. Locks are consistency checks, not signatures.
- For a different production, call `assetPin` with each asset's contents. Pass the source manifest, parsed film and a map of scene evidence to `compileSeries` in `src/film/series.ts`. Each evidence entry supplies the actual pins, body plan and rig. The compiler checks contacts, shot order, source offsets and accumulated facts. Owner changes come from the body plan. A change in which hands overlap the object is insufficient. Props can stay offscreen between appearances. They keep their previous owner.
- Call `uses` before replacing an asset. `previewReplacement` and `applyReplacement` work for all five asset kinds. Compile again with the actual replacement and validate its digest. The courier adapter in `scripts/series/library.mts` supplies the two jacket options. The CLI and browser wardrobe controls are specific to this adapter.
- This version covers contiguous shots cut from one body clock per scene. Start each carried prop with an owner and a valid grip. Bake retiming before compiling. The shot list uses direct cuts. OpenTimelineIO interchange remains optional for a future external edit.

## Interrupt, resume and compare

```sh
npm run film -- series render still cache resumed 3
npm run film -- series render still cache resumed
npm run film -- series render still clean-cache clean
npm run film -- series compare clean resumed
```

The first command stops after three complete checkpoints and leaves the movie directory unpublished. The second command verifies the stored PNGs and renders the missing sections. The third uses an empty cache. Compare on the same machine and encoder build. The check requires matching program revisions, ordered PNG hashes and byte-identical WAV and MP4 files.

M44 supplies atomic checkpoints, captured frame checksums and independent join checks. Each section stays inside one shot. A jacket revision invalidates the four night sections and leaves the three handoff sections reusable. The renderer refreshes SVG paint records before capture to prevent edge differences after seeking. The audio mix is built from the full film timeline after picture verification.

Run `npx vitest run test/series.test.ts` and `npm run studio:e2e -- e2e/series.spec.ts` for continuity, version, wardrobe and offline playback coverage.
