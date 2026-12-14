# Supervised film direction

M43 translates a limited set of English instructions into typed operations on Film v1. The agent can inspect and stage a change. The artist decides whether to publish it. The planner runs locally without a model provider. It never passes instruction text to a shell, a code generator or a script evaluator.

## Try the last ferry

Run from the repository root with dependencies and Playwright Chromium installed. Use fresh directories for the project and each review. The commands below work with the included film.

1. Import the original. Keep the printed revision ID.

```sh
npm run --silent film -- direction-init ferry-store examples/continuity/ferry.film.json
```

2. Check the shots, supported operations, semantic names, cue frames and evidence references.

```sh
npm run --silent film -- direction-scene ferry-store examples/direction/ferry.json
```

3. Save a request as `ferry-request.json`. Replace `REVISION` with the current 64-character ID.

```json
{
  "revision": "REVISION",
  "requestId": "ferry-1",
  "instruction": "Keep the mist through the final cut. Leave the camera alone."
}
```

4. Stage the edit.

```sh
npm run --silent film -- direction-preview ferry-store examples/direction/ferry.json ferry-request.json ferry-review
```

5. Open `ferry-review/index.html` locally. Compare frames 47 and 48. Inspect the fade and check the protected fields. The report in `report.json` contains the requested scope, hashes, frame numbers and tool inputs.
6. Select **Approve this preview** to download `approval.json`. Put the file in the working directory or supply its actual path below.
7. Publish the approved edit. Record the new revision ID.

```sh
npm run --silent film -- direction-apply ferry-store approval.json
```

8. Export the edited film to a fresh path. Replace `CANDIDATE` with the new ID.

```sh
npm run --silent film -- direction-export ferry-store CANDIDATE revised.json
```

9. Undo the complete request in one step. Verify that the printed ID matches step 1.

```sh
npm run --silent film -- direction-undo ferry-store CANDIDATE
```

For a follow-up, read the current revision again and assign a fresh request ID. An intervening commit invalidates a pending approval. A duplicate publication returns the previous receipt and the actual current ID. It never replays an undone edit. If you decline a preview, leave it unapplied. The store retains immutable preview objects.

## Scope and limits

The profile pins the film ID. List targets in ordinal order. Give each one an existing SVG ID, a noun and a label. Optional `aliases` add names. Optional `shots` restrict availability. Sound names map to clip IDs in cue order. Weather needs a continuing, two-shot [sequence rule](CONTINUITY.md). The accepted sequence takes precedence over the initial profile. The summary omits source SVG, motion keys and audio payloads.

| Family | Example | Exact effect |
| --- | --- | --- |
| Weather | Keep the snow through the last cut. Fade it with the valley. | Repair the declared particle field, including its clock and any declared end fade. Snow, fog and mist name the whole field. |
| Camera | Zoom in 5% in dawn and night. | Multiply every scale key in both shots by 1.05. Pan shifts x in scene units. Zoom changes are limited to 50% and pan to 256 pixels. |
| Visibility | Hide the second crane after the last bell. | Start one frame after the cue and set visibility through the end of that shot. Preserve earlier states. |
| Motion | Hold Ember for 3 frames at frame 6 in crossing. | Insert a hold on a single declared, baked performance. Reject a change to attached sound timing. |
| Paint | Make the red crown blue in night. | Apply a solid fill through the native SVG editor and check its paint mask. Use the asset workflow for shared projects, catalog links and VectorCraft masters. |
| Sound | Lower the music by 20%. | Multiply the clip gain by 0.8. The review includes both mixes. Set an absolute level with “Set the music to 60%.” |

Frame numbers start at zero. Explicit frame numbers are shot-local. Report ranges include both endpoints on the film clock. Join operations with separate sentences. A protection such as “Leave the music and camera alone” locks the entire sound and camera families. Unsupported actions, overlaps and conflicts cannot publish. Each request supports up to 12 actions. Previews use the Film v1 cut timeline and final particle quality. External transition programs and arbitrary retiming are outside this interface.

If the planner asks a question, inspect the labeled thumbnails. Add the selected ID as `choice` to the request, for example `"choice": "pearl"`. For successive questions, preserve the answer order, for example `"choice": ["pearl", "night"]`. Include prior human corrections as the optional `corrections` string array. Run preview again with a fresh output path. Ambiguity writes no project objects. Unsupported and conflicting requests produce a report only.

## Agent and revision boundaries

Use `makeDirectionTools(store, profile, capture, review)` from `src/agent/direction-tools.ts` in a supervised host. Supply `openRenderer().capture` from `scripts/direction/renderer.mts` and close the renderer in a finally block. The host passes the full result to `renderReview` in `scripts/direction/cli.mts`. Keep its approval page local to the reviewer.

- `film_scene` returns a compact revision-specific index.
- `film_frame` reads one evidence reference from that index. A stale reference fails.
- `film_preview` accepts the typed request. The agent receives a plan and evidence hashes or a clarification with images. Only the host receives the approval receipt.

The receipt binds the parent, film content, profile digest, parsed request, scope checks and PNG hashes through the immutable candidate ID. The viewer verifies embedded PNGs. The store checks their bytes again at publication and moves the manifest under its write lock. This mechanism detects mismatched previews. It assumes a trusted local host and filesystem and does not authenticate a person.

The report identifies `svg-agent/film-direction-1` and records normalized inputs, elapsed time and supplied corrections. The retry count is the length of the correction history. Planner tokens and provider cost are zero. Meter any upstream model separately.

## Reproduce the checks

```sh
node --import tsx scripts/direction/benchmark.mts direction-results.json
npm test -- test/direction.test.ts
npm run e2e -- direction.spec.ts --workers=1
```

The benchmark checks the frozen [60 instructions](../examples/direction/instructions.json) by SHA-256. It creates a four-shot film with two cranes, a lantern, sound cues and a missing final layer. Each clear request must resolve to its expected operation, render, publish in a temporary project, preserve protected fields and undo to an identical film. Ambiguous requests must return multiple labeled images and leave the store untouched. These are automated checks. They do not measure independent artist preference or general language comprehension.

For Bell II, import the original master with the missing final layer. Use [the Bell profile](../examples/direction/bell.json) and the first frozen instruction. Inspect frames 1295, 1296, 1398, 1418 and 1439. Only the `echo` atmosphere should change. Compare all camera keys and the audio hash, then undo.
