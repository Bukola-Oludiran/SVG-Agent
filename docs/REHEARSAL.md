# M55 · Rehearse The Long Way

Read the [brief](../examples/rehearsal/BRIEF.md). This is an offline exercise with a fixed cast, one location and a reserved drawing. The `rehearsal` commands validate this fixture. Use the general model, body, turn, hybrid and series tools for other productions. Do not use this rehearsal as the pilot.

## Prepare

Run the blocks in order in Bash from a checkout with `npm ci` dependencies. Use a fresh output path. For capture and export, install Playwright Chromium, FFmpeg and ffprobe. No optional integration or voice model is needed. Set `SVG_AGENT_DIR` to this checkout. All four skill folders must match it. You can substitute an absolute path for `S` when checking installed copies.

```sh
export SVG_AGENT_DIR="$PWD"
S=skills
E=examples/rehearsal
D=$S/svg-agent-draw/draw.sh
R=$S/svg-agent-rig/scripts/rig.sh
A=$S/svg-agent-animate/scripts/animate.sh
F=$S/svg-agent-direct/scripts/film.sh
X=long-way
mkdir "$X"
for c in "$D" "$R" "$A" "$F"; do "$c" --version || exit 1; done
```

For each stage read the matching `references/rehearsal.md` in the skill. Never clear an existing run to reuse its name.

## Draw and rig

```sh
"$D" "$E/stamp.xml" "$X/stamp"
"$D" model demo "$X/sheet"
"$D" rehearsal plan "$E/inventory.json" "$X/request.json"
```

Inspect `sheet/index.html` and `request.json`. Record an art request with the view, pivot, handedness, color and expression requirements. Only then use the matching approved reserve.

```sh
"$D" rehearsal supply "$E/inventory.json" "$E/profile.svg" "$X/art.json"
"$R" rehearsal check "$E/binding.json" || test $? -eq 2
"$R" rehearsal repair "$E/binding.json" "$X/fixed.json"
"$R" rehearsal check "$X/fixed.json"
```

Check returns 2 for an attachment miss and 1 for invalid input. Repair reports the input error and writes a new binding. Require zero on the last check.

## Perform and replace

```sh
"$A" rehearsal perform "$X/art.json" "$X/fixed.json" "$E/take.json" "$X/v1"
"$F" rehearsal revise "$X/v1" "$E/replacement.json" "$X/v2"
"$F" rehearsal inspect "$X/v2"
```

Read both `review.json` files. Verify the pickup text, its timing and the unchanged shots. Save the first and revised folders. The next editor needs the whole revised folder and this checkout.

## Reopen, edit one beat and undo

Start a new shell at the same checkout. Repeat the variable assignments under Prepare. Set `X` to the existing run. Skip `mkdir`. Read the inspected timeline before applying `pause.json`. It delays a single reply by eight frames. Use fresh names for the two new folders.

```sh
"$F" rehearsal inspect "$X/v2"
"$F" rehearsal revise "$X/v2" "$E/pause.json" "$X/v3"
"$F" rehearsal inspect "$X/v3"
"$F" rehearsal undo "$X/v3" "$X/v4"
cmp "$X/v2/film.json" "$X/v4/film.json"
node --import tsx scripts/rehearsal/verify.mts "$X"
```

Check that only one timeline entry changed and that `cmp` returns zero. Undo verifies the parent film digest and writes a new receipt. The audited history differs. The verifier checks the source and repaired grip across 552 frames. It compares camera, staging and audio outside each edit. It expects all four editions under the same run. For a handoff with only v2, skip this last command and compare the restored film with v2.

## Review and export

```sh
"$F" capture "$X/v1/film.json" "$X/before" --frames 392,404,414 --fresh-svg
"$F" capture "$X/v2/film.json" "$X/after" --frames 92,113,183,199,392,404,414,427,473,507 --fresh-svg
"$F" package "$X/v2/film.json" "$X/player"
"$F" rehearsal export "$X/v2" "$X/cache" "$X/movie"
```

Inspect the glove and mouth at full size. Open `player/film.html` with its siblings offline. Play `movie/film.mp4` with sound. Check `movie/render.json` for 552 frames and zero clipped samples. Keep `movie/mix.wav` and `v2/captions.srt` with the MP4. Reuse the cache with a fresh movie directory after interruption.

## Detect and recover from drift

Run `node scripts/rehearsal/skills.mjs` to compare the four installed folders under `~/.codex/skills` with this checkout. An optional argument selects a different skills root. The checker reports missing, modified, extra or non-regular files and changed executable flags. A nonzero exit or a wrapper without `--version` indicates drift. An environment override can point at an older checkout. Verify it first.

Back up each installed folder outside the skill search path. Review local differences before replacing a folder. Copy the four reviewed `skills/svg-agent-*` directories with their executable bits into the installation. Rerun the checker and start a fresh session. If verification fails, move the new copies aside and restore the backups. The checker never writes files.

## Integrations

Run the live Blender camera example in [BLENDER.md](BLENDER.md) separately. Compare the exported cache with a replay. Use the VectorCraft CLI path from [VECTORCRAFT.md](VECTORCRAFT.md) to run the project and revision tests with the real binary. Record skipped checks as skipped. Keep browser or encoder failures separate from drawing failures.
