# Bind a repaired drawing

Use a reviewed repair within one accepted job. The command validates the plan and writes a local asset under `export/<run>/`. A measurement pass leaves the art in study status. It grants no series adoption or distribution permission.

1. Copy the `repaired` digest from `coverage.json` into `geometry`. Set `version` to 1. Write a `brief` with the action and protected features.
2. Use the registered square size in `shot.width` and `shot.height`. Include `title`, `fps`, `frames` and a six-digit hex `background`. See `docs/SHOT-HANDOFF.md` in the selected checkout.
3. Build `tree` in repaired paint order. Use each source ID exactly once. A string includes a source group. An object with `id` and `children` creates a parent. A drawing bank has `id`, consecutive source IDs in `parts`, and `drawings`. Its first drawing has only an `id` and uses the source groups at rest. Each subsequent drawing has a unique `id` and an inert SVG fragment in `svg`. Use unique clip IDs. Keep each replacement complete.
4. Add version 1 `motion`. Give each property one owner. Use optional `exposures` to switch complete drawings. Each layer ID and its ordered drawing IDs must match a bank. Use the same clock as the shot. End frames are exclusive.
5. For fixed joints, add `pins`. Each entry has a moving `target`, a stationary `base` and a shared `point` of [x, y] in document pixels. Keep the pin groups and their ancestors in the original coordinate system. Use explicit rotation or scale tracks with that same document pivot. Do not translate a pinned root. Inspect the overlap of the visible contours independently.
6. Run the command in the main skill. Keep `binding.json` and `asset.json` separate from the five standard shot files. The helper checks the first composite against the repaired drawing. It emits up to 256 contact times including both endpoints.

The checkout example `examples/image-rig/ident.mjs` writes one complete plan to stdout. Its custom shapes and timing belong to the TV mascot. For another subject, design its replacements and timing from the brief.

## Production check

Copy `brief.md` and `source/` into an empty workspace. Use only the standard rig, animation and direction tools from there. Set `G` to the rig wrapper, `F` to the Film wrapper and `A` to the animation scripts directory.

```sh
"$G" --inspect "$PWD/source/art.svg" > inspect.json
"$F" shot build source original
"$F" validate original/film.json
"$F" render original/film.json movie --fresh-svg --verify-all
"$F" package original/film.json player
```

For pinned joints, run `"$A/events.sh" original/project.json - source/events.json contacts 512`. Check measured gaps, the captured art, the smallest delivery crop and both sides of each swap. Save a timing-only edit in a fresh copy of the source. Rebuild into a separate directory. Verify the camera, all unrelated channels and lossless pixels outside the edited area. Report any unresolved issue before handoff.

## Minimal binding example

Use the real layer names from `layers.json` in paint order. This example turns a needle behind a fixed cap. Replace the hash, size, pivot, IDs and timing for your own asset.

```json
{
  "version":1,
  "geometry":"<coverage.repaired>",
  "brief":"Turn the needle. Keep the cap and glass fixed.",
  "shot":{"title":"Indicator","width":240,"height":240,"frames":24,"fps":24,"background":"#fef8e2"},
  "tree":["case","needle","cap"],
  "motion":{"version":1,"seed":1,"presets":[],"sequences":[],"tracks":[
    {"id":"swing","target":"needle","property":"rotation",
     "pivot":{"kind":"point","space":"document","x":120,"y":150},
     "keys":[{"time":0,"value":0},{"time":0.5,"value":25},{"time":0.9,"value":0}]}
  ]}
}
```
