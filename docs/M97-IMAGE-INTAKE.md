# M97 · Isolated PNG intake

The optional `svg-agent-image-to-rig` skill prepares a PNG for tracing. M97 ends with a reviewed file and a verified record. See [Phase 9](PHASE-9.md) for the subsequent tracing and motion work.

## Use a separate profile

The package lives in `optional-skills/`. No production skill or installation script imports it. For development, copy only this package into the skills folder of a separate profile. Set `SVG_AGENT_DIR` to the checkout for a detached copy. Leave the normal profile unchanged. The host must honor `allow_implicit_invocation: false`. If it cannot, keep the profile isolated.

Invoke `$svg-agent-image-to-rig` explicitly for a new study. A PNG in a production brief is a reference. No release, series asset or episode is a job destination.

## Run an offline import

Use a trusted checkout with the existing dependencies and Node 24 or later. Run from the checkout. Set `PNG` to a regular local PNG. Choose an unused project and revision.

```sh
S=optional-skills/svg-agent-image-to-rig/scripts/image-rig.sh
"$S" doctor
"$S" init study/v1 --mode import --use character
"$S" ingest study/v1 --file "$PNG"
"$S" status study/v1
```

Inspect the saved candidate. Set `HASH` to the reviewed candidate's SHA-256 from the report.

```sh
"$S" accept study/v1 --hash "$HASH"
"$S" status study/v1
```

Check for `ready-for-trace`. The optional `--crop x,y,width,height` parameter on acceptance limits palette sampling in source pixels. It leaves the original file intact. A new revision can name its accepted predecessor with `--parent study/v1`.

## Run a new design

Use the [skill procedure](../optional-skills/svg-agent-image-to-rig/SKILL.md) to reserve a host call before generating. The CLI has no provider client or credentials. Only the host calls the generator. It must honor the reservation. The cap applies to reservations in one revision. It cannot control independent provider calls made outside this workflow.

Use a prompt such as “Draw a suspicious red camping lantern in flat colors on plain mint. Show the full handle. Keep the eyes and mouth separate.” Review the output before accepting it. Prefer a saved input to another call. A failed call still consumes one reservation. Stop and keep any available PNG.

## Storage and recovery

The wrapper resolves the checkout independent of the working directory. Output stays under the ignored `out/image-to-rig/<project>/v<number>/` folder. Commands take a job key. They do not accept output paths. Each revision has its own exclusive directory. The helper rejects links and publishes completed files without replacement. Use a local filesystem that supports hard links. Keep concurrent writers out of the job directory.

| Record | Meaning |
| --- | --- |
| `request.json` | Schema version 1, project and revision, optional parent, use, mode, budget, local scope, root and tool versions. |
| `attempt-N.json` | One reserved host call, provider label and prompt. Never include secrets. |
| `inputs/N.png` | Exact candidate bytes. Import jobs have one candidate and no reservation. |
| `job.json` | Accepted request, selected candidate, source metadata and generation record if applicable. |

The runtime schema is `jobSchema` in [jobs.mjs](../scripts/image-rig/jobs.mjs). Status reconstructs the accepted record from the selected bytes and verifies equality. Use `status` after interruption. A saved candidate needs only review and acceptance. If the host already saved a PNG elsewhere, ingest it under the existing reservation. If initial directory creation stopped before the request was published, preserve the folder and use a fresh revision. This workflow does not guarantee recovery after disk failure.

The decoder checks PNG chunks and CRCs before using the existing resvg dependency. It accepts a single still up to 32 MiB, 8192 pixels per side and 16,777,216 pixels in total. The palette is an approximate sample of visible pixels. The original color profile stays in the PNG. Native addons are required for decoding. Node permissions are a precaution. Run the helper only with trusted dependencies.

## Verification and rollback

Run [the isolated tests](../test/image-rig/README.md). The optional `--version` check compares the installed skill tree and executable bits with this checkout. The four-skill M96 release check remains independent. The prompt check needs a Codex CLI that supports local prompt rendering. It uses a disposable profile and a positive control. Author and viewer trials belong to M104.

Remove the optional copy from its isolated profile to stop using the skill. Retain the private job folder for restart. Back it up before clearing ignored build output. No production migration or rollback is required.
