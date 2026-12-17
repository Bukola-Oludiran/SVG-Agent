# Preparing independent parts

Start with the required edit. A dial can move with its mark. A pupil needs a different owner from the eyelid. Anchor a rod at its joint and leave the mounting cap on the case.

## Author the plan

Bind the plan to the accepted PNG using its SHA-256. Name parts before tracing. List them from back to front. Use this example for a flat surface with a small dark mark. Replace the hash, coordinates, colors and names.

```json
{
  "source": "<accepted SHA-256>",
  "parts": [
    {"id":"panel","mask":{"full":true},"pivot":[80,80],"underpaint":"#ffdd77"},
    {"id":"mark","parent":"panel","over":["panel"],"pivot":[30,24],
     "mask":{"seed":[30,24],"box":[16,10,28,28],"tolerance":40},"movement":"shift"}
  ],
  "checks":[{"id":"mark","op":"hide","probe":[30,24],"expected":"#ffdd77"}]
}
```

- Coordinates start at the top left of the original PNG. Pivots and polygon vertices use pixel coordinates. Boxes use left, top, width and height. The helper restores the crop offset before it fits curves.
- Choose one mask type per part. Use `polygon` with a list of coordinate pairs, `path` with closed SVG path data, `full: true`, or a `seed` with search box and tolerance. A seed proposes a connected patch. Inspect it for leakage where objects touch.
- For a supplied file use `{"alpha":"mask.png"}` for alpha only or `{"cutout":"part.png"}` for alpha and color. Place full-size PNGs beside the plan. Alpha of at least 128 selects a pixel. Use transparency for holes.
- Use `over` to list every earlier mask the part may cover. The topmost part owns the source pixel. A lower layer leaves a gap unless assigned an explicit `underpaint`, `solid` or custom cutout. Inspect every inferred fill. Use `parent` for the future rig hierarchy. It does not change paint order.
- Use a short list of hex colors in `palette` to simplify the paint. Use `key` with `color`, `tolerance` and optional `edgeOnly: true` to remove surrounding color. Lower `minRegionPx` for thin details. List relevant M98 inspection IDs in `protect`.
- Movement labels are `fixed`, `shift`, `turn`, `tint`, `swap` and `deform`. Tests support `hide`, `turn` with `degrees`, and `tint` with `from`, `to` and `tolerance`. A hide test can check the revealed color with a probe. Add at least one check for each intended independent edit.

## Correct the result

Review `pending` parts in isolation. Trace leaks often need a tighter polygon or an explicit ink owner. Correct the plan and run again with a fresh name. List edits in order when changing the grouping.

```json
[
  {"op":"split","id":"case","piece":"button","mask":{"polygon":[[20,10],[44,10],[44,34],[20,34]]},"pivot":[32,22]},
  {"op":"reorder","id":"button","before":"highlight"},
  {"op":"merge","id":"case","from":"button"}
]
```

The split retains the original ID for the remainder. A merge keeps the target ID and paint settings. Merge compatible masks only. Recheck all child links, overlap declarations and check targets. Use the top-level `edits` array for these operations.

Record corrections in `log` as objects with a short `note` and elapsed `seconds`. After inspection, set the part's `review` to `approved`. For split, merge or reorder results, put objects with `id` and the verified `geometry` hash from the latest manifest in the top-level `approvals` array. A changed geometry needs a fresh review. No approval promotes an asset to production.

## Diagnose a rejected composite

Check the command result before starting repairs. `ok` means the command ran. Only `pass` means the composite cleared review and measurement. The `issues` list distinguishes pending reviews, failed edits, composite differences and local regions. Read `parts.json` for the full scores.

For a region failure, isolate the affected edge at the reported size. Check which part owns its antialiased pixels. Compare the mask with the source at full size. A one-pixel change to a pupil radius can restore a missing rim. Keep the original inspection boxes. Approving a part cannot fix a pixel failure.
