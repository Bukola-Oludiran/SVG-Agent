---
name: svg-agent-draw
description: Draw and revise editable SVG or MoonXML art in SVG-Agent. Use the construction engine for natural poses, MakeHuman body types, head and neck motion, weight shifts, anatomy, spherical eyes, face and body turns, foreshortening, character design, perspective, surfaces, clothing, scenery, vehicles, pressure strokes, line weight, shadows and model sheets. Choose flat art, layers or solid construction through a moving camera. Find methods for flat features or skewed poses.
---

# Draw in SVG Agent

## Construct the drawing first

For original representational art, start with the gesture and support. Draw through the main forms. Use cross sections and one camera to project both ends of each form. Check foreshortening, overlap and contact before detailing. Compare the final paths to the same construction in plain ink, silhouette and light. Repair an error at its earliest cause.

When a prop looks flat or the camera shows a new side, use [depth through a turn](references/camera-depth.md). Check the most revealing view without light. Attach the paint to the visible surface. Give a lock its wall and recess. Turn each bird’s head, bill, breast, hinges and feathers together. Keep a cast shadow flat on its receiver.

Use `./draw.sh study NEW_FOLDER plan.json` to inspect the actual construction. In the study, turn the cylinder to compare the projected axis, end sizes and hidden sections. Follow the [drawing practice](references/practice.md).

For a turned face, construct the full bridge in depth. Use it to hide the far inner eye corner. In Oru’s design, taper the visible line at the top of the far upper lid. Check the final image after head roll. See [the head guide](references/head-construction.md).

For a nod, tilt or turn, read [how the head sits on the neck](references/neck.md). Use the `neck` turn to carry the skull in the chest frame. Use `head` for a small adjustment at the new pivot. Compare the nape and the throat in profile and a rear view. Use [one head in every view](references/turn.md) for both actors. For a color close-up, add `--pass color --quality detailed --bust`. Use `--portrait` alone for the extra ink proof.

For running, stairs and jumps, read [running through a moving shot](references/travel.md). Use the floor projection for the boots and the local view for the head. Draw the clothing around the moving pelvis. Try `./draw.sh construct travel kingfisher --frame 409 --out Crossing`.

For Sena, a uniformed figure or a bird on a moving glove, use [Sena and the station](references/station.md). Keep the face, cap, earrings, glove size and movement limits with the character. Check the visor and far eye in lines and in detailed color at the same angle.

For a round handle, use [the lantern study](references/lantern.md). Check the palm, fingers and bearings at the same depth. Inspect the glove with lines first. Keep the far elbow, thigh and swinging glass separate through the recovery.

For a handoff, a recast action or two views of one action, use [The Return Trip](references/return-trip.md). Fit both hands to one rigid key. Redraw the face, fingers, shadows and hidden edges through each lens. Check the far eye and the silhouette of the free hand before you add detail.

For hands, a jaw near a collar, boots, loose cloth, or contact with a tool, animal or set, read [drawing contact and follow-through](references/keeper.md). Construct both contact surfaces before you add light. Check the unsupported drawing, the supported drawing and the release. Try `./draw.sh construct keeper dawn --frame 636 --out Spark`. Inspect the whole glove and cuff against the moving garment. Construct the head with its hair and accessories. Keep the sewn edges, free edges and load points separate. Use the actual posed surfaces for every ink pass.

For a close reaction, use [acting through a cut](references/reactions.md). Build both eyes from one mark in the set. Check the bridge, mouth opening, cuff and palm in the actual camera. Use `./draw.sh construct response clock --frame 354 --out Landing` for a worked example.

For a rise, step or turn under load, read [movement under load](references/winding.md). Draw the heel and toe pivots. Check the full waist, coat and supporting foot in profile and three-quarter view. Use `./draw.sh construct winding clock --frame 334 --quality detailed --out WIND`.

For a handoff, read [hands that take weight](references/weight.md). Seat the pads on the prop before you load the wrist. Check the hidden thumb from the palm side. Use `./draw.sh construct handoff key --frame 168 --shot hands --out GRIP`.

For a reach, a raised arm, or a planted hand, read [shoulder construction](references/shoulders.md). Check the independent collar and arm pivots in `construction.svg`. Compare `form.svg` and `drawing.svg` at the same camera. Follow the neck slope into the arm and check the far fold from the back.

For natural poses across builds and camera angles, use the [MakeHuman drawing study](references/life.md). Try `./draw.sh construct life oru --pose run01 --view 3 --compare --out NEW_FOLDER`. Inspect the reference joints and the silhouette. Use `--move` to create a new gesture with fixed contacts. Keep the approved character proportions and costume.

For a natural pose, use [gesture and support](references/force.md). Draw the intention small. Try two paths from the leading mass to the support. Compare a touch with a load. Check the compressed side, the free limb and the negative space before fitting the costume. Use `./draw.sh construct learn "Force p25"` or `./draw.sh construct draw sprint --step rhythm --out NEW_FOLDER`.

For a key hitting glass, [draw the contact from both views](references/below.md). Project the same point from the hand and window cameras. Inspect the bare tip before adding a glint.

When a shadow crosses a face or glove, [follow the moving line](references/umbra.md). Use the same camera for lines, flat color and full shadow. Keep pressure tied to the whole stroke. Check the eyelid, jaw and rim at playback size.

For a speaking close-up, [check the lip seam and both arches](references/farewell.md). Draw the upper teeth on the skull. Let the lower teeth turn with the chin. Compare the closed consonant and the next vowel in the final view.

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
