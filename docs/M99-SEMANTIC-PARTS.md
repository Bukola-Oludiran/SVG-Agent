# M99 · Separate artwork into editable groups

The explicit image skill now prepares a layered rest pose for later rigging. It keeps the original PNG, the [whole trace](M98-TRACE-REVIEW.md) and every previous run intact. It has no effect on the production skills.

## Run a study

Use an accepted PNG and a passing whole trace of the same revision. The private TV mascot is one example. A fresh checkout can run the synthetic tests below without private assets.

```sh
S=optional-skills/svg-agent-image-to-rig/scripts/image-rig.sh
"$S" doctor
"$S" parts mascot/v1 --trace m98 --plan examples/image-rig/mascot-parts.json --run study
```

Use a new run name each time. The default backend is VTracer. Use `--backend reference` for an explicit alternate study. The [plan reference](../optional-skills/svg-agent-image-to-rig/references/parts.md) covers mask formats, color selection, merge, split, reorder and review. The [mascot plan](../examples/image-rig/mascot-parts.json) contains the hand-authored masks, a bounded seed for the mouth, provisional fills, inspection regions, four edit checks and correction log. The cap belongs to the case. Each rod owns its tip. Each lid owns its horizontal seam.

## Inspect the run

Open the returned folder under `out/image-to-rig/<project>/<revision>/parts/<run>/`. The HTML embeds the source PNG. Treat it as private if the source is private.

| Output | Purpose |
| --- | --- |
| `review.html` | Try the checks together or separately. Inspect each part and mask. Save a new SVG with the chosen edits. Compare the original, whole trace and reassembled drawing. |
| `rest.svg`, `rest.png` | Registered editable groups and their full-resolution rendering. The group IDs are the stable part names. |
| `ownership.svg`, `masks/*.svg` | Colored mask overlay and editable contours. White paths use even-odd fill for holes. These outlines are simplified previews. The plan and any original mask PNGs are the inputs for another run. |
| `exploded.svg` | Inspection sheet. Each component is scaled to its own cell. The background is omitted. |
| `plan.json`, `parts.json` | Input recipe and result manifest with source hash, transforms, pivots, hierarchy, overlap counts, hashes, edit results, inspection scores and intervention log. Retain supplied PNGs with the original plan. |

A successful command can produce a draft. Check the JSON `pass` field. It requires approved parts, passing declared edit checks and passing M98 image checks on the rebuilt rest pose. An invalid hierarchy, undeclared overlap, empty part or uncovered visible pixel stops the run. The visibility test uses binary alpha at 128. Anti-aliased edges and translucent effects need visual review.

Each check compares the changed raster with the baseline. At least one pixel must change. All changes must lie inside the union of the original and edited part footprints. An optional hide probe checks the revealed paint. These tests do not determine whether an entire movement is physically convincing. The hierarchy and movement labels describe future controls. The SVG groups are siblings in paint order. Flat fills behind overlapping parts are provisional. M100 will test exposed artwork across motion.

## Regressions

Run `node --test test/image-rig/*.test.mjs` with the optional [host check](../test/image-rig/README.md). The tests include wide and tall source images, an off-center pupil, touching same-color boundaries, disconnected color matches, alpha and cutout imports, stale approvals, wrong sources, modified traces and protected output paths.
