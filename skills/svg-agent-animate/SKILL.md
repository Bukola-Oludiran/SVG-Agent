---
name: svg-agent-animate
description: Animate SVG-Agent drawings with keys, exposures, guided inbetweens, acting, blinks and lip sync. Use motion paths, reach, balance, overlap, cloth, secondary motion, braking, full-body turns, runs and jumps. Review contact, timing and difficult frames.
---

# Animate an existing drawing

## Carry the forms through motion

Start from the gesture, support and major volumes. Preserve model lengths as the pose and camera change. Check foreshortening, contact, overlap and the silhouette at keys, breakdowns and both sides of each visibility change. Repair the construction before smoothing the motion.

Use `../svg-agent-draw/draw.sh study NEW_FOLDER plan.json` on the strongest pose. Follow the [drawing practice](../svg-agent-draw/references/practice.md).

## Choose a motion system

Search the [engine guide](../svg-agent-draw/references/engine.md) or run `scripts/animate.sh systems "stiff run"` from this skill. Use an existing method when it fits the action. Inspect its effect in the production take.

- Use `library`, `repertoire`, `variants` and `reference` for compatible existing motion. Use `poses`, `interval` or `exposure` to author new drawings and timing.
- Use `trace`, `event`, `reach`, `weightshift`, `bend` and `brake` for paths, support, joint shape and stops. Use `overlap`, `secondary`, `breeze` or `dynamics` to let loose parts follow the action.
- Use `headturn`, `facebeat`, `beats` and `dialogue` for gaze, listening and speech. Play the lead, action and reaction at the intended speed.

## Animate the approved construction

For a [full-body turn](references/whole-body-turns.md), mark the support in stage space. Turn the pelvis, both legs and rib cage around that axis. Hide the head and costume to check the action. Search for `spin` to find this procedure.

For a head turn, [build the whole head](../svg-agent-draw/references/working-methods.md#construct-the-whole-head) in its own frame. Follow each visible contour through both sides of a visibility change. Compare neighboring frames for abrupt changes in the jaw, cheek and mouth. For gaze and blinks, use the [shared eye study](../svg-agent-draw/references/working-methods.md#draw-a-turn-and-a-blink). It gives the visible lid margins and the pigment on the globe. Check the full blink and both sides of the turn in the exported frame.

For a fast side-view quadruped, use the direct skill’s [course workflow](../svg-agent-direct/references/course.md) before writing any gait or camera code. Check the two distinct airborne shapes, last rear push, first forepaw, compression, braking step and hold. Move a landing with `course retime`. Use a short event-relative accent for an awkward free leg. For anatomy or views outside that rig, plan replacement drawings with the workflow below.

For a new shot read [blocking, exposure and timing](references/shot.md). Block the extremes and the contact first. For a visible blink, use mutually exclusive eyelid drawings or a clipped opening. Keep the eye globe at its authored size. Verify closure with the full shot camera.

For comedy and dialogue, distinguish the physical event from a character noticing it and choosing a response. See [timing the response](references/acting-workflow.md#time-contact-and-recognition). For comedy, [test the performance](references/acting-workflow.md#test-the-comic-performance) in blocking and check that the funniest pose or pause survives smoothing.

For articulated limbs, check every frame from anticipation through recovery. Verify the shoulder follows the torso, segment lengths agree with the planned depth, and the elbow keeps its bend side. Test planted hands and feet against their supports. If a goal is unreachable, restage the body or redraw the view. Inspect the exported drawing anchors and the visible contact. Use `scripts/limb.mts check` as described in `docs/M106-ANATOMY.md` for two-segment limbs.

For the fixed cast in *The Long Way*, use the [M55 rehearsal](references/rehearsal.md) and `docs/REHEARSAL.md`. For other subjects use the general shot tools. Run this skill's wrapper with `--version` to check all four folders against the selected checkout.

For the production trial, run `npm run trial -- local-trial` from the checkout. Check `results.json` for forward and reverse hand contact, seek drift and six-frame hold results. Inspect the cut and full-speed action before approval. See `docs/TRIAL.md`.

Produce a replayable motion document and visual evidence using SVG-Agent's existing player. Preserve the drawing and its IDs unless the requested motion requires a drawing change. Work with the user's requested style and motion amplitude; gentle idle motion is a starting point, not a universal rule.

For a two-bone reach, keep the editable action and rest project together. See `docs/VECTORCRAFT.md` in the checkout and `examples/pickup/action.json`. Check `project solve` before using `project bake`. Inspect the actual rendered grip before and after pickup and release, including fractional seeks. Record any missing evidence.

For moving SVG parents, planted feet and rotating props, read `docs/CONTACTS.md` in the checkout. Run `animate.sh rest.project.json - <new-output-directory> --action action.json`. Check `reach-report.json` for solver failures and `report.json` for rendered `contactChecks`. Preserve the unbaked project and the action with the output. Verify that the declared landmarks coincide with the artwork.

For authorized 2D arm landmarks, see `docs/REFERENCE.md`. Call `motion.reference` without a grip first. Review the missing marks and contact suggestions. Apply a verified interval, correct the targets and run the reach and rendered contact checks before delivery. Keep the source landmarks, settings and corrected action together.

For recorded toasts and hand sweeps, see `docs/KIT.md`. Select a recipe with adequate landmark coverage. Inspect missing intervals, use `motion.retarget` with the destination profile and check rendered contacts. The KIT arm data has no measured cup handle or verified per-take clock.

To correct missing KIT wrist frames, use the gap editor described in `docs/KIT.md`. Save the edits separately, rebuild the recipes with the edits file and repeat `kit:check`. A corrected path remains an estimate of the hidden motion.

To transfer a reach, use the source and destination rest projects with `motion.learn` and `motion.retarget`. See `docs/REPERTOIRE.md` for character roles and recipe examples. Check the destination hand, profile landmarks and rendered handle contact before approving timing.

For an offline SVG mascot, see `docs/VARIANTS.md`. Check both clip endpoints, cancel during the gesture and verify the reduced-motion still. Inspect `report.json` for rejected cards before sharing the output.

## Author, capture, inspect

1. Inspect the source and discover real target IDs:
   ```sh
   bash <skill-directory>/scripts/animate.sh --inspect drawing.svg
   ```
   Accepts `.svg`, MoonXML `.xml`, a saved studio project, or a Scopper rig bundle. Set `SVG_AGENT_DIR` if the checkout is not `~/Code/SVG-Agent`.
2. Read [the motion contract](references/motion-format.md) when authoring JSON. Use presets for simple cycles; use property keys or sequences when the action needs particular timing. On an existing mesh, animate stable bone IDs with `angle` keys.

A pose transition is the movement between two authored poses or acting states. Plan its anticipation, path, spacing, overlap and settling; easing alone does not define the action. Shot-to-shot transitions belong to the director workflow.

For an acting beat or physical interaction, read [the acting workflow](references/acting-workflow.md). Establish story keys, movement extremes and connecting breakdown poses before adding inbetweens. Test their duration in a stepped animatic using outgoing `hold` keys; a pose sheet alone cannot establish timing. Make attention, intention, action and response visible through gaze, expression and supported body poses. Resolve unclear acting or broken construction before smoothing the motion, then design spacing, arcs and overlap around the accepted action. This additional workflow is for actions that need it; a requested idle bob or blink can stay a simple preset.
3. Capture the real player at fixed times:
   ```sh
   bash <skill-directory>/scripts/animate.sh drawing.svg motion.json /tmp/fox-motion-01 --duration 6 --frames 12
   ```
   For motion already embedded in a project, use `project.json - <outDir>`. Use a new output directory each revision. The helper prints one JSON result and returns a nonzero exit code on structural or measurement failures.
4. Open **both** `frames.png` and `onion.png` using the available image-viewing tool. Read `report.json`. Check attachment, timing, silhouette readability and unintended whole-body motion. Describe the visible action without reading your timing notes, then compare that description with every requested acting beat. If attention, decision or response is only implied by your notes, revise the pose contrast before delivery. When the existing artwork cannot express a necessary pose, use `svg-agent-draw` for an on-model replacement if artwork changes are permitted; compare its proportions, limb volume and detail with the original. Otherwise state the artistic limitation instead of claiming the beat reads. A passing report is not visual approval.
5. Revise the cause of a failure and recapture. For fast impacts or blinks, increase frame count or shorten the sampled range: evenly spaced frames can miss a brief event. Do not conceal a failed target by deleting it from the checks.

Deliver the motion file, matching source/project path, and evidence paths. State any remaining visual issue or runtime diagnostic. For deployment, respect reduced motion and visibility through the player; the capture helper deliberately enables explicit frame seeking.

## Motion-specific decisions

- IDs address real parts; `--prefix p1__` lets JSON use logical unprefixed IDs. Don't infer IDs from a screenshot.
- All motion is relative to rest. `rotation:0`, translation `0`, and scale `1` return to rest. One independent owner per target/property: combine competing actions in one sequence instead of relying on overwrite order.
- Pixel amplitudes are capture-screen pixels, seconds are time, and positive motion `y` is upward. Do not copy normalized drawing coordinates into pixel amplitudes.
- Prefer an existing rig anchor or known joint over guessing a box corner. Shared tools and hands need a shared pivot. The player resolves pivots before movement; never measure a moving pose to redefine its rest pivot.
- Encode principles with the primitives rather than approximating them by hand: `follow` for tails, ears, hair and hanging props trailing the body; `squash`/`preserveVolume` for soft squash & stretch; `jitter` for fire and smoke; `"steps": 12` for the on-twos look. See the motion contract for parameters. Read `principles.warnings` and `paths[]` in the report, and use `--exaggerate` captures to choose amplitude.
- `seek(t)` determines the pose. Never use sleep, screenshot delays, or browser virtual time as animation timing.
- The report measures only sampled poses. Read its `metricScope`: mesh landmark metrics currently measure skinning before part/group transform channels. Inspect rendered frames for composed mesh motion.

For joint-check syntax and failure interpretation, read [evidence guidance](references/evidence.md). Change skill instructions only for demonstrated reusable failure patterns; keep subject-specific solutions in the authored asset.
