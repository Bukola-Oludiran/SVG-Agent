---
name: svg-agent-draw
description: Draw and revise editable SVG or MoonXML art in SVG-Agent. Use the construction engine for anatomy, spherical eyes, face and body turns, foreshortening, character design, perspective, surfaces, clothing, scenery, vehicles, pressure strokes, line weight, shadows and model sheets. Find methods for flat features or skewed poses.
---

# Draw in SVG Agent

## Construct the drawing first

For original representational art, start with the gesture and support. Draw through the main forms. Use cross sections and one camera to project both ends of each form. Check foreshortening, overlap and contact before detailing. Compare the final paths to the same construction in plain ink, silhouette and light. Repair an error at its earliest cause.

Use `./draw.sh study NEW_FOLDER plan.json` to inspect the actual construction. In the study, turn the cylinder to compare the projected axis, end sizes and hidden sections. Follow the [drawing practice](references/practice.md).

## Find and apply the drawing system

Start with the actual subject. Read the [engine guide](references/engine.md) or run `draw.sh systems "whole face"` from this skill. Open the matching study, adapt the plan and use its geometry in the final drawing. Keep the approved design. Named examples supply techniques and test inputs.

- **Face.** Use `eyes`, `nose`, `mouth`, `teeth`, `ear`, `jaw` and `skull` in the [head workflow](references/head-construction.md). Turn the globe, lids, bridge and dental arches together. Check which parts of the far eye disappear.
- **Body.** Use `neck`, `shoulder`, `axilla`, `arm`, `pelvis`, `legs`, `feet` and `grasp` in [figure construction](references/figure-construction.md). Fit the costume to the posed volumes.
- **Action and design.** Use the [six drawing lessons](references/six-lessons.md) for dynamic poses, depth, expression, silhouette, exchanges, line weight and shadows. Search `skew`, `angle`, `boots` or `fabric` for common failures.
- **Finish.** Search `nib`, `sculpt`, `shade`, `rulers`, `scenery` and `surface` for the MoonXML and illustration tools. Check silhouette, line weight and cast shadows at the final size.

## Carry the construction into the art

For a face or figure, [construct the whole head](references/working-methods.md#construct-the-whole-head) before isolating a feature. Run `draw.sh head NEW_FOLDER plan.json [actor-id]`. Use the same head surface, jaw motion and camera for the silhouette, cheek, nose, lips and chin. A few measured landmarks leave the contours between them unconstrained. Compare native ink and final art at the same angle. Use `draw.sh eyes NEW_FOLDER` to diagnose gaze or lid travel.

For a new representational drawing or a construction exercise, use the [drawing systems](references/drawing-systems.md) in the local engine. Start from the brief. Retrieve the relevant methods with `draw.sh construct learn "topic"`. Combine the figure and perspective methods when a person touches an object or stands in a scene. Keep the user’s viewpoint, character design and art restrictions. If the view is open, test an oblique turn. Reserve exact front and profile views for a reason, such as measurement or a deliberate silhouette.

Establish the gesture or major axis. Block the forms in one camera. Resolve near and far contours and contacts in plain ink. Compare a second view. Read the measurements and apply the lesson correction where needed. Revise geometry before using color or light. Keep a reusable JSON plan or MoonXML source with the final vectors. For figure staging, the optional [trained camera rule](references/oblique-views.md) selects a starting view. Inspect the drawing at its final size.

For a face, use [head construction](references/head-construction.md). Check the skull and jaw junction, ear bowl, eye spheres, nose-to-chin line and two moving dental arches in a true profile and an oblique turn. Treat a previous drawing as a candidate for review. Keep the features the user has approved.

For a body, use [figure construction](references/figure-construction.md). Mount the skull behind the jaw. Let the collarbone carry the shoulder blade and socket. In a reach, check the front and rear folds from below. Choose proportions for this character and verify the grip and supporting foot. Use the [six drawing lessons](references/six-lessons.md) for action, foreshortening, expression, character design, staging, line weight and shadows. Apply them with `construct draw --perform` or `drawing_method`. For comic-specific black shapes or strokes attached to a moving surface, see [action and ink](references/action-and-ink.md).

For character design, start at rest. Choose a role, distinct masses and a tool. Judge the outline without the costume. For Ama, carry the pear shape from the lower ribs through the belly and hips into strong legs. Keep the apron clear of the waist.

For a line or shadow study, use the *Pepper & Carrot* measurements in the six lessons. Start with `finish.mode` set to `line`. Keep the same pose and camera for `form`, `cast` and `both`. Check the eye corners, the chin over the collar, seams, fingers and the shadow under a brim. Use a single light. Leave out hatching unless requested.

If a character looks skewed, run `draw.sh construct diagnose plan.json` or use `drawing_method` with `diagnose`. Compare a longer lens at the same target before changing proportions. Read `controls[id].alignment` and compare wrist scale, shoulder separation and the eye line. Turn the rib cage, pelvis and head separately. Keep contacts fixed. See the [projection and contact tests](references/drawing-systems.md#correct-a-skewed-figure).

In the illustration agent, use `drawing_method` to find methods, outline a study and prepare a customized plan. Insert the Study with the committed element ID. Preview a revision with `measure`. Apply that revision with `patch_design` and `editStudy`. Render and inspect the composition after every revision. The methods, controls and studies run locally.

## Prepare artwork for motion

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
