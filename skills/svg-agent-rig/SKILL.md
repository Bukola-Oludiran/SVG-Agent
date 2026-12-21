---
name: svg-agent-rig
description: Rig SVG-Agent artwork with moving sockets, joint limits, inverse kinematics, planted supports, grip and depth checks. Bind pivots, paths, textured meshes and moving paint. Plan turns, overlap, projected contacts and changes in visibility.
---

# Plan a rig for the drawing

## Keep the constructed forms

Set bone lengths, sockets, cross sections and supports on the constructed volumes. Preserve these lengths through a turn. Check foreshortening, overlap and contact in the actual camera before binding paint. Compare the visible contours at the shortest projected reach and at full extension.

Use `../svg-agent-draw/draw.sh study NEW_FOLDER plan.json` on a matching construction plan. Follow the [drawing practice](../svg-agent-draw/references/practice.md).

## Choose a rig from the engine

Search the [engine guide](../svg-agent-draw/references/engine.md) before building a new solver. From this skill, try `scripts/rig.sh systems "feet sliding"`. Use the source and inspection named by the result.

- Use `joint` for a moving shoulder or hip, `plant` for a held foot and `pads` for a wrapped grip. Check both sides of the joint in the rendered art.
- Use `paths` for weighted curves, `mesh` for deforming textures and `wind` for paint on a moving surface. Compare the undeformed drawing with the rest pose.
- Use `space`, `turn`, `projection` or `blender` for depth and occlusion. Check the first and last visible frame of a far feature.

## Fit the rig to the drawing

For a [whole-body spin](../svg-agent-animate/references/whole-body-turns.md), keep the pivot on the support. Allow the heel to swivel. Carry both hip sockets and knee directions through depth. Check the order of the hips against the shoulders through both profiles.

For a constructed character, reuse the [head, limb, hand and cloth methods](../svg-agent-draw/references/working-methods.md). Attach the drawings to the measured joints. For a [turning head](../svg-agent-draw/references/working-methods.md#construct-the-whole-head), keep the ear on the skull. Move the chin, lower lip and lower dental arch around one hinge. Check the back of the skull against the neck at each extreme. For an eyeball, keep the globe fixed and turn the gaze about its center.

For a side-view cat-like animal, check the [course rig](../svg-agent-direct/references/course.md) first. Its support rectangles, four contact windows, spine, hocks and delayed tail already share one clock. Set body scale and direction before placing the ledges. Use `course check` for reach and slip, `course art` for source inspection and `course proof` for the final camera. For different anatomy, turns or a custom rig, use the methods below.

For new artwork, start with [rig choices and extreme poses](references/shot.md). Mark the protected shapes, their pivots, the visible grip and what passes in front. A rigid group often suffices. Use the mesh procedure below when the surface must bend.

For an articulated reach, anchor the shoulder to the moving torso. Record fixed segment lengths, the elbow bend side and the wrist socket. Plan the depth of each joint before drawing. Use the two-bone solver or an equivalent constrained rig. Check both sides of every sleeve and cuff seam. See `docs/M106-ANATOMY.md` in the checkout for the depth solver, coordinate system and example.

For the fixed cast in *The Long Way*, use the [M55 rehearsal](references/rehearsal.md) and `docs/REHEARSAL.md`. For other subjects use the general shot tools. Run this skill's wrapper with `--version` to check all four folders against the selected checkout.

The `docs/TRIAL.md` pickup example uses rigid SVG groups. Keep the shoulder and elbow pivots, hand marker, prop handle and named parent groups when updating its art. For a mesh, run separate skinning and texture checks. The SVG paint trial does not verify mesh rebinding.

Deliver a Motion Studio project retaining its original artwork, textures, rest geometry, bones, and normalized weights. SVG mesh playback uses textured canvas rendering; do not describe it as vector path deformation or promise SVG-only export.

For an explicitly weighted cubic path, see `docs/PATH-RIG.md`. Enable `experimentalPaths` only for the opt-in player. Inspect cutouts and marked widths through the full bend. Retain textured mesh assets and the original rest art.

1. Inspect the actual source and its identifiers:
   ```sh
   bash <skill-directory>/scripts/rig.sh --inspect drawing.svg
   ```
   Accept SVG, MoonXML, a studio project, or a Scopper bundle. Set `SVG_AGENT_DIR` for a checkout other than `~/Code/SVG-Agent`.
2. Read [rig instructions](references/rig-format.md). Select non-overlapping drawable subtrees. Preserve paint order and source. If a filter, mask, clip, or opacity effect spans parts, group that artwork before splitting it; do not silently drop the effect.
3. Author a rig instructions JSON. Prefer existing Scopper anchors when appropriate; otherwise place a small bone chain along the appendage. Connect a child's pivot to its parent's tip for a continuous joint. Edit rest geometry before animation, then generate or adjust weights.
4. Build and inspect a diagnostic motion:
   ```sh
   bash <skill-directory>/scripts/rig.sh drawing.svg rig.json /tmp/fox-rig-01 --motion probe-motion.json
   ```
   Use modest positive and negative bone angles in `probe-motion.json` so bending and attachment failures are visible. A static preview cannot validate a deforming rig. If no motion is supplied, the project is built at rest; author a probe before claiming deformation quality.
5. Open `frames.png` and `onion.png`; inspect `report.json`. Look for pinching, gaps, wrong draw order, texture clipping, over-rigid bending, and unintended movement of the root. A useful rig preserves the requested silhouette through the intended range, not merely one frame. Revise the rig and capture to a new directory.

Return `project.json`, the rig/probe specifications, and evidence paths. The project opens directly in Motion Studio and plays through the standalone mesh player.

For an arm that will use `project bake`, check `docs/VECTORCRAFT.md` in the checkout. Preserve named rest landmarks. A mesh reach needs an independent root chain. Use the SVG workflow for the supported mug grip. Do not silently drop a mesh attachment.

## Rigging decisions

- Scopper bundle bone indices become stable IDs such as `tail:bone:0`. Inspect the import rather than reconstructing its bones from appearance.
- Mesh points use Scopper's aspect-aware normalized y-up space: a wide 2:1 asset spans approximately x ∈ [-2,2], y ∈ [-1,1]. Read the coordinate recipe before copying pivots from SVG.
- Keep SVG group transforms separate from bone parenting. Do not add a second skeletal parent merely to reproduce an already inherited group movement.
- Automatic weights use proximity to bone segments, normalized with at most four influences. Start with a short chain. Add geometry or bones where the intended bend needs them, not uniformly everywhere.
- Moving or replacing bones changes the rest skeleton and regenerates automatic weights. Reapply intentional weight edits after that change. Never change rest positions to repair a single animated frame.
- Weight-brush `strength` is positive to paint and negative to erase. Residual rest weight is valid; weights plus rest weight must sum to one.
- Inspect the report's metric scope: mesh measurements cover skinning before part/group transforms. The rendered images are necessary to assess the complete composed pose. Existing rest gaps require judgment even if excess-gap checks pass.

Use the existing renderer and its diagnostics. Do not substitute a screenshot approximation, bypass an oracle mismatch, or treat a WebGL fallback poster as successful animation.
