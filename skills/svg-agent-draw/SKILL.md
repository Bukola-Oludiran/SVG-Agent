---
name: svg-agent-draw
description: Draw editable SVG or MoonXML artwork for SVG-Agent. Use for silhouettes, brushwork, materials, model sheets, motion-ready replacement art and animal markings.
---

# Prepare artwork for motion

For a moving side-view quadruped, first check the [course art slots](../svg-agent-direct/references/course.md#draw-the-character-and-set). Sketch a recognizable silhouette, a face, a second expression and a distinctive moving mark. Let the engine place the drawing on the solved body. Verify named groups with `film.sh course art` from the direct skill. Keep the sky and distant detail quiet along the leap. Check the muzzle, tail tip and paw separation in the final camera. For a still drawing use the tools below.

Start with the silhouette, the intended focal point and three value masses. At thumbnail size, check which edge draws the eye first. Remove strokes until each remaining mark explains a plane, overlap or reflection. Read [drawing a new shot](references/shot.md) for nib choice, contour edits, lighting passes and the shared files for animation.

For the fixed cast in *The Long Way*, use the [M55 rehearsal](references/rehearsal.md) and `docs/REHEARSAL.md`. For other subjects use the general shot tools. Run `"$HOME/.codex/skills/svg-agent-draw/draw.sh" --version` to check all four installed folders. The draw wrapper is at the root of its skill folder. Use `draw.sh` for MoonXML or JSON IR. Inspect native SVG with the rig wrapper.

Work on a local copy. Keep the original drawing, named layers and art source with the project. For an example, open `examples/trial/summit.svg` in the checkout. Its badge is a separate path above the motif.

1. Name each editable shape with a unique SVG ID. Set its solid fill explicitly.
2. Put props in separate groups. Preserve nested arm groups and their joint coordinates. Check `examples/repertoire/fox.svg` against `examples/repertoire/fox.json`.
3. Inspect the static SVG in a browser. Check overlap, silhouette and any grip point at the intended output size.
4. Run `node --import tsx cli.ts project init art-review examples/trial/summit.svg` with a fresh directory. Substitute the path to your artwork.
5. Run `node --import tsx cli.ts project inspect art-review`. Confirm that the intended shape is editable.
6. Follow `docs/VECTORCRAFT.md` to stage a color edit. Compare the preview and protected layers before committing. Use `docs/TRIAL.md` to replay the reference checks.

For the tested exchange workflow, keep text and external resources out of the art master. Keep animation in separate motion tracks. Supply an approved replacement drawing for a new grip or silhouette. A color edit cannot create missing artwork.
