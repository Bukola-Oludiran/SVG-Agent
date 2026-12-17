---
name: svg-agent-image-to-rig
description: Import a PNG or generate a design, trace SVG curves, separate parts, repair hidden artwork and export an editable shot in a separate SVG-Agent job. Use only on explicit request. Episode edits, normal drawing, and reference images alone stay in their existing workflows.
---

# Image intake, tracing and repair

Require an explicit `$svg-agent-image-to-rig` request and a separate asset study. A request for an episode, an acting change, or an approved asset import belongs to the existing production skills. Keep the series, cast, releases and native art untouched. Never infer permission to upload reference material.

Stop after intake for PNG-only work. For a static vector request, continue through trace review. For independent controls, continue to part separation. For movement studies, check the surfaces that the controls uncover. For an editable shot, bind the repaired parts and verify playback with the standard production tools.

## Prepare the job

Set `S` to this skill's `scripts/image-rig.sh`. For a detached skill, set `SVG_AGENT_DIR` to the SVG-Agent checkout. Run `"$S" doctor`. Check the version, explicit-only policy and fixed output root. Stop on any error. Use the JSON result on stdout.

Use a lowercase project name and a new revision such as `lamp/v1`. Choose `static`, `prop` or `character` for `--use`. For an existing job, run `"$S" status lamp/v1` first. Reuse an accepted job. Resume a saved candidate at review. For changes, start a new revision with `--parent lamp/v1`.

## Choose one source

**Existing PNG.** Keep generation disabled. Run each command separately.

```sh
"$S" init lamp/v1 --mode import --use prop
"$S" ingest lamp/v1 --file "$PNG"
```

**New design.** Use this path only for a requested new design with an available host image tool. Keep a plain background or alpha, visible joints, and a clear outline. Include the intended pose. Keep the prompt free of private file paths, secrets and unapproved references. Set the maximum number of calls within the user's scope. Start with one for a single design.

```sh
"$S" init lamp/v1 --mode generate --use prop --budget 1
"$S" reserve lamp/v1 --provider imagegen --prompt "$PROMPT"
```

Only a fresh successful reservation permits one host call. Use its prompt. Save the returned PNG immediately. Use the candidate number from that reservation.

```sh
"$S" ingest lamp/v1 --candidate 1 --file "$PNG"
```

Stop after a failed call or exhausted budget. A reservation consumes one attempt even if the tool fails. Never replay a reservation. If interrupted, recover the saved PNG and ingest it under the same number. If there is no file, report the missing image. Never switch providers or create a replacement job to evade the budget.

## Review the PNG

View the saved candidate inside the directory returned by `status`. Check silhouette, occlusion, and visible detail. For a choice between designs, use the user's selection. Set `HASH` to the reviewed candidate's SHA-256. Optionally add `--crop x,y,width,height` in top-left source pixels to limit palette sampling. The entire original stays intact.

```sh
"$S" accept lamp/v1 --candidate 1 --hash "$HASH"
"$S" status lamp/v1
```

Check for `ready-for-trace`. Report the accepted PNG, `job.json`, generation attempts, and any unsuitable features. No series adoption follows from acceptance.

## Trace an accepted study

Use the same accepted source for all settings. Read [the tracing guide](references/trace.md) for region selection, repairs and quality checks. Define small regions for the features that communicate the idea. Use a fresh run name for each comparison.

```sh
"$S" trace lamp/v1 --run first --plan "$PLAN"
```

Inspect `review.html` and the small previews before delivering `static.svg`. If no pass qualifies, report the affected features. Keep the source intact and revise the local plan. Never substitute a different tracer silently or regenerate a picture to fix a tracing error.

## Separate parts for a performance

Choose the minimum parts needed for the intended edits. Read [the parts guide](references/parts.md) before assigning ink or accepting assisted masks. Start from a passing whole-image trace. Use the same source and a new output run.

```sh
"$S" parts lamp/v1 --trace first --plan "$PARTS_PLAN" --run study
```

Review `parts.json`, `review.html` and `rest.svg`. Try each independent edit at full size. Check the exploded view for borrowed outlines. Treat `pass: false` as a draft. Resolve pending assignments and rerun before delivery. Keep a log of corrections and report any provisional fills.

## Check hidden artwork

Use [the repair guide](references/repair.md) after a passing parts run. Inspect the original with the moving groups hidden. Choose bounds for each repair. Plan the extremes and intermediate poses before drawing new surfaces.

```sh
"$S" repair lamp/v1 --parts study --plan "$REPAIR_PLAN" --run first
```

Open `review.html` and inspect `coverage.json`. Check the outline, exposed paint and overlap at each pose. Report failed samples and limit the motion if the missing surface is uncertain. Keep each reconstruction marked as inferred until an artist accepts it. A passing measurement cannot establish artistic approval.

## Hand off an editable shot

Read [the binding guide](references/bind.md). Start with a passing repair and an explicit shot brief. Write the hierarchy, exposure banks and pivots in a binding plan.

```sh
"$S" bind lamp/v1 --repair first --plan "$BINDING_PLAN" --run shot-v1
```

Build from the returned `source/` in a fresh production workspace. Inspect the rendered extremes and each visible attachment. Reopen the film without this skill. Check the timing edit against the original frame by frame. Keep generator inputs outside the runtime files and preserve earlier revisions.

## Test a character across views

For a requested multi-view study with a handled prop, read [the performance guide](references/performance.md). Freeze one design. Author the views, contact poses and timing against that design. Use `perform` with a passing reference trace and a registered drawing plan. This route requires explicit replacement drawings for changes in overlap. Test the close view, the wide view and a smaller standalone viewport. Keep the original and the revision separate.

Before timing a turn, use the [view and revision checks](references/continuity.md). Draw each new silhouette and overlap first. Stop at the last supported angle if a required drawing is missing.
