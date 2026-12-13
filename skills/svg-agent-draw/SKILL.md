---
name: svg-agent-draw
description: Prepare static SVG art for SVG-Agent motion projects and check named paint targets, product slots and layer preservation before animation.
---

# Prepare artwork for motion

Work on a local copy. Keep the original drawing, named layers and art source with the project. For an example, open `examples/trial/summit.svg` in the checkout. Its badge is a separate path above the motif.

1. Name each editable shape with a unique SVG ID. Set its solid fill explicitly.
2. Put props in separate groups. Preserve nested arm groups and their joint coordinates. Check `examples/repertoire/fox.svg` against `examples/repertoire/fox.json`.
3. Inspect the static SVG in a browser. Check overlap, silhouette and any grip point at the intended output size.
4. Run `node --import tsx cli.ts project init art-review examples/trial/summit.svg` with a fresh directory. Substitute the path to your artwork.
5. Run `node --import tsx cli.ts project inspect art-review`. Confirm that the intended shape is editable.
6. Follow `docs/VECTORCRAFT.md` to stage a color edit. Compare the preview and protected layers before committing. Use `docs/TRIAL.md` to replay the reference checks.

For the tested exchange workflow, keep text and external resources out of the art master. Keep animation in separate motion tracks. Supply an approved replacement drawing for a new grip or silhouette. A color edit cannot create missing artwork.
