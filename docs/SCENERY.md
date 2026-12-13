# Editable scenery in MoonXML

Use a recipe inside `Root` or an ordinary `Group`. The compiler expands it into named groups, polygons and paths before it applies constraints. Save the MoonXML to keep the recipe. The exported SVG works without SVG-Agent.

## Try the two scenes

Run these commands from the repository root. Use a new output directory for each revision.

```sh
node --import tsx cli.ts scenery preview examples/scenery/afterglow.xml --out dist/afterglow
node --import tsx cli.ts scenery preview examples/scenery/blue-hour.xml --out dist/blue-hour
```

Open `preview.png` and `thumb.png`. Each directory also contains the editable `design.xml`, expanded `scene.svg` and `report.json`. The report gives compile and preview times in milliseconds, the renderer and any warnings. The CLI renders the saved XML, so you can reopen the same design.

## Change one tree

1. Give tree 7 a gold fill.

   ```sh
   node --import tsx cli.ts scenery edit dist/afterglow/design.xml --target grove-7 --fill '#FFB74E' --out dist/gold
   ```

2. Add eleven trees. Check the `Override` for `grove-7` in `dist/dense/design.xml`. Each existing tree keeps its coordinates and ID. New trees can cover earlier ones.

   ```sh
   node --import tsx cli.ts scenery regenerate dist/gold/design.xml --layer grove --density 35 --out dist/dense
   ```

3. Detach tree 7. Its ordinary shapes now appear inside the recipe. The SVG should match the previous SVG byte for byte.

   ```sh
   node --import tsx cli.ts scenery detach dist/dense/design.xml --layer grove --target grove-7 --out dist/detached
   ```

4. Edit the detached tree. You can also change its points in MoonXML.

   ```sh
   node --import tsx cli.ts scenery edit dist/detached/design.xml --target grove-7-shade --fill '#DB5053' --out dist/manual
   ```

5. Change the other trees. The detached tree keeps its edits, even if density falls below its slot number.

   ```sh
   node --import tsx cli.ts scenery regenerate dist/manual/design.xml --layer grove --seed 442 --params '{"density":19,"roughness":0.75}' --out dist/reseeded
   ```

6. Freeze the layer. The resulting group contains ordinary shapes. Keep the earlier XML to regenerate the forest later.

   ```sh
   node --import tsx cli.ts scenery freeze dist/reseeded/design.xml --layer grove --out dist/frozen
   ```

## Recipe version 1

```xml
<PineForest id="grove" version="1" seed="1" center="0 0" width="2" height=".6"
  density="24" spread=".08" roughness=".65" maxElements="200"
  base="#352241" shadow="#26203D" light="#72314E">
  <Override target="grove-7" fill="#FFB74E" translate="0.01 0"/>
</PineForest>
```

| Parameter | Meaning |
| --- | --- |
| `id` | Unique layer name. Keep it stable. The generator uses this name, the one-based slot number and the seed to place each instance. |
| `version`, `seed` | Version 1. Seed from 0 to 4294967295. Both default to 1. |
| `center`, `width`, `height` | Normalized coordinates with positive Y up. Center defaults to the origin. Each coordinate ranges from −16 to 16. Extents must be positive and at most 32. Overrides can move shapes outside these bounds. |
| `density` | Required integer from 0 to 4096, subject to both element limits. |
| `spread` | Maximum individual width as a fraction of layer width, greater than 0 and at most 1. Defaults to 0.06 for trees and 0.55 otherwise. |
| `roughness` | Silhouette variation from 0 to 1. Defaults to 0.65. |
| `base`, `shadow`, `light` | Required six-digit hex colors or document palette names. |
| `maxElements` | Per-layer limit. Defaults to 4096. All live layers together can contain at most 12000 authoring nodes. |

The compiler checks limits before it creates geometry. Count one layer group plus the nodes below for each instance. Detached shapes count at their actual size. A detached instance reserves its original slot.

| Tag | Nodes per instance | Named parts |
| --- | ---: | --- |
| `MountainRange` | 6 | slope, shade, snow, spurs, facet |
| `PineForest` | 5 | trunk, crown, shade, tips |
| `CloudBank` | 5 | body, shade, rim, wisp |

Use `applyPatch` with `restyle` or `setTransform` to override a live instance or part such as `grove-7-crown`. Use `regenerate` with `layer` and `params` to update the recipe. Use `detach` with a whole instance ID before changing its geometry. Use `freeze` with a layer ID to convert the entire layer. Check `errors` before accepting the result. Call `expandScenery(doc, warnings)` to inspect the expanded document.

If density drops below an edited slot, the compiler keeps the override and reports the missing ID. Restore density to recover the edit. Remove the override explicitly if you no longer need it. Freeze blocks unresolved overrides to prevent data loss.

## Measurement

In one agent session, Afterglow took 56 seconds for 10 recipe layers and 202 instances. Blue Hour took 60 seconds for 6 layers and 92 instances. These elapsed times cover MoonXML drafting, first rendering, inspection and initial corrections. They exclude generator development. No custom drawing scripts were used. Human authoring time and comparative savings remain unmeasured.

Run `node_modules/.bin/vitest run test/scenery.test.ts` for reproducibility, editing, undo, validation and example checks.
