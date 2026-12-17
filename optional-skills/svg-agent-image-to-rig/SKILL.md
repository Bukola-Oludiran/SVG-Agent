---
name: svg-agent-image-to-rig
description: Prepare a supplied or newly generated PNG in a separate SVG-Agent job for later vector tracing and rigging. Use only on explicit request. Episode edits, normal drawing, and reference images alone stay in their existing workflows.
---

# Image intake

Require an explicit `$svg-agent-image-to-rig` request and a separate asset study. A request for an episode, an acting change, or an approved asset import belongs to the existing production skills. Keep the series, cast, releases and native art untouched. Never infer permission to upload reference material.

M97 stops at a reviewed PNG and an intake record. Do not claim to have traced, separated or rigged it.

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

## Review and finish

View the saved candidate inside the directory returned by `status`. Check silhouette, occlusion, and visible detail. For a choice between designs, use the user's selection. Set `HASH` to the reviewed candidate's SHA-256. Optionally add `--crop x,y,width,height` in top-left source pixels to limit palette sampling. The entire original stays intact.

```sh
"$S" accept lamp/v1 --candidate 1 --hash "$HASH"
"$S" status lamp/v1
```

Check for `ready-for-trace`. Report the accepted PNG, `job.json`, generation attempts, and any unsuitable features. No series adoption follows from acceptance.
