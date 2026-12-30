---
name: svg-agent-direct
description: Direct editable SVG-Agent shots, animal courses and films. Choose flat art, parallax layers or constructed volumes for each part. Stage reveals, control camera projection, hybrid 2D and 3D shots, lighting, particles, sound, continuity and transitions. Review coverage, retakes, offline playback and MP4. Check a separate OpenToonz handoff when used.
---

# Direct an editable short film

## Check the drawing in the shot

Establish the support, major forms and perspective in one camera. Compare the strongest foreshortening at two camera distances with the target scale held fixed. Inspect the silhouette, crop, overlap, light and contact at delivery size. Repeat the check through camera moves. For a Film v1 project, run `scripts/film.sh bounds FILM.json`. Inspect the [edges of the camera view](references/shot.md#check-the-edges-of-the-camera-view) at the reported frames.

For a turn, bank or camera move, [plan the depth of each part](../svg-agent-draw/references/camera-depth.md). Check the camera and the moving part together over the full shot. Choose one method for that part until the cut. Confirm the visible sides and contacts in the final ink. Compare the same frames from both versions with the same timing and sound.

Use `../svg-agent-draw/draw.sh study NEW_FOLDER plan.json` for an actual perspective construction. Follow the [drawing practice](../svg-agent-draw/references/practice.md).

For acting shots, use [the twelve principles](../svg-agent-animate/references/twelve.md). Run `scripts/film.sh twelve guide` for the selected rules. Check each change against the same cut and soundtrack. For a handoff, use the one-based rows from `twelve plan` and audit the rendered OpenToonz Xsheet.

For a chase, read [running through a moving shot](../svg-agent-draw/references/travel.md). Establish the leader, the obstacle and the last safe print. Follow the decision with the eyes. Give each runner a separate landing. Keep the guide in sight through the change of direction.

For a new member of the cast, use [Sena and the station](../svg-agent-draw/references/station.md). Give the character a decision before the reach. Set the gaze, pace and pause for this actor. Check the acting with a fixed camera before cutting to a detail.

For a scene about effort, use [the lantern study](../svg-agent-draw/references/lantern.md). Stay wide from first contact through the step and the return swing. Cut to the hand after the audience sees the recovery. Compare the loads silently in two fixed views before you reveal the labels.

For two views of a physical action, use [one performance in two cameras](../svg-agent-draw/references/return-trip.md). Keep one clock and one set of marks. Let the wide view show the foot that stops the body. Use the reverse view to show the load and the response. Check the silent sequence with guides off first.

For body contact, a passage through scenery, a reveal or a second attempt, read [drawing contact and follow-through](../svg-agent-draw/references/keeper.md). Show the cause and the reaction. Match the angle when the outcome changes. Preserve the outgoing pose. Limit a retake to the shots the edit affects. Distinguish overlap in the camera from a crossing in 3D. Check the gesture from above. Specify which parts of the set are solid. Leave water, light and painted distance out of the test unless the shot gives them a physical role. Inspect a hidden contact with a second view and the same time and pose.

For a reaction or retake across an edit, use [acting through a cut](../svg-agent-draw/references/reactions.md). Protect the performance in set space. Reproject it through the next camera. Replace the affected drawings in an independent OpenToonz project and check the retained exposures and sound.

When one gesture crosses several shots, [keep a fixed point of comparison](../svg-agent-draw/references/below.md). Watch the decision, the contact and the reaction at the same film times. Keep the first take.

For a discovery in moving light, [show what blocks the beam](../svg-agent-draw/references/umbra.md). Keep the source, the object and its shadow in one view before you cut to the result. Hold the fit before you release the mechanism.

For two readings of one line, [compare the silent reactions](../svg-agent-draw/references/farewell.md). Keep the event and its framing fixed. Ask what the actor will do next. Show the key after viewing. Keep the viewer’s words separate from your interpretation.

## Choose the production system

Search the [engine guide](../svg-agent-draw/references/engine.md) or run `scripts/film.sh systems "jaw collar gap"` from this skill. Confirm the input format and work on a separate revision.

- Use `board`, `shot`, `stage`, `frame`, `parallax` and `hybrid` for blocking and camera work. Use `light`, `weather` and `sound` for the composite.
- Use `transition`, `continuity` and `series` to protect the cut. For a defect start with `coverage`. Compare `facepatch`, `jointpatch`, `inspect` and `retake` against the source.
- Use `validate`, `capture`, `render`, `package` and `delivery` for release checks. The `toonz` entry covers the separate [OpenToonz bridge](../svg-agent-draw/references/engine.md#check-an-opentoonz-handoff).

## Direct the shot

For a new cast, [choose the construction method](../svg-agent-draw/references/working-methods.md) before animation. Compare the reference, construction and production drawing at the same angle. A study of the eyes alone cannot verify the whole face. Keep work in progress in the production review. Keep reusable skill examples independent of unapproved character designs. Check the gaze and silhouette again after the final composite.

For a side-view running animal, start with the [course workflow](references/course.md). Use `scripts/film.sh course` for blocking, paw contacts, the camera, editable Film v1 and the browser proof. Choose it when the cat-like four-legged anatomy fits. Draw the character and setting for the brief. Use the general shot workflow for turns, other anatomy, dialogue or independent camera axes.

For general shots read [the shot handoff](references/shot.md). It covers the shared files, a single-shot builder, local paint and timing revisions, and the checks before delivery. Track the camera, light, sound and weather on one film clock. Keep the editable source with the rendered result.

For a comedy scene, visual gag or dialogue reveal, use [comic staging and editing](references/comedy.md). For comedy, run the [comedy review](references/comedy.md#review-the-comedy-in-the-cut) on the rough board before polish and check the chosen moment in the delivery cut. Preserve the intended surprise across acting, image, sound and captions.

For the fixed cast in *The Long Way*, use the [M55 rehearsal](references/rehearsal.md) and `docs/REHEARSAL.md`. For other subjects use the general shot tools. Run this skill's wrapper with `--version` to check all four folders against the selected checkout.

For the legacy pickup trial, follow `docs/TRIAL.md`. Inspect both sides of the cut, the sampled grip and the two exported shot projects. Check the video row in `results.json` before reporting delivery. A skipped encoder or backend does not count as a pass.

Deliver a story expressed in film and shot data, with a portable project, viewable film, and inspected evidence. Human creative feedback and automated validation answer different questions. Do not describe structural success as narrative approval or this local workflow as an optimized filmmaking model.

Read [the film contract](references/film-format.md) before authoring. When planning how shots connect, use [the transition vocabulary](references/transitions.md). The implementation is in `$SVG_AGENT_DIR/src/film/`; default checkout is `~/Code/SVG-Agent`.

For a solid fill revision, see `docs/VECTORCRAFT.md` in the checkout. Stage the change with `project paint` on a copy of a Film v1 project. Select the right asset. Verify every shot that uses it. Check the motion hash and the rendered contact across cuts before accepting the revision.

1. Inspect available drawings and rigs before choosing actions. Write a short shot list with narrative purpose, framing, action beats, and start/end continuity. Specify the transition into the next shot and its narrative purpose; record any proposed effect duration in frames in the shot notes. Identify missing hands, expressions, and facing variants. A mesh can bend artwork; it cannot invent hidden anatomy or replace a walking pose.
2. Make a rough animatic and inspect beginning, action peak, and end of each shot. Preserve the requested story and style. Record any assumptions and unresolved visual problems in the project notes.

Before animating replacement anatomy, compare it with the source at the closest planned framing: silhouette and volume, joint/cuff shapes, hand-to-body proportions, finger articulation, line weight, palette, and texture. Revise visibly simplified or mechanical-looking parts before using the close view; preserving the face and costume alone does not preserve the drawing's style.
3. Author each shot as a complete Studio project. Use `svg-agent-rig` for rest bones and weights, and `svg-agent-animate` for authored motion and its frame/onion review. Keep original vectors and stable target IDs. Use authored eye keys when seeded idle blinking would interrupt an acting beat.
4. Assemble the film. Use one film clock and the existing renderer. Define pose visibility at frame zero; do not animate opacity on those same targets. Bake held-prop offsets from an evaluated anchor with `bakeAttachment` when needed, and inspect handoffs. Check planted feet rather than accepting a sliding character.
5. Validate and capture the film with this skill's helper. Inspect the contact sheet, both sides of cuts, pose swaps, and interactions at composition resolution. Mesh evidence alone does not include all part/group motion. Revise the cause of a defect and use a new capture directory.

Guide attention to the decisive action. Leave space in the direction of gaze. A wide view can show a cause and its consequence together. Move closer if a look, hand or small prop carries the turn. Let the listener take focus under continuing dialogue when their choice matters more. Test pauses, overlapping action and text readability at playback speed and delivery size. Remove distracting movement.

Keep motion continuous across cuts (adapted from HeyGen's HyperFrames motion doctrine). Give the film one dominant screen direction of travel and keep it at ordinary cuts; reverse it only for a visible cause, such as a character turning or an impact. When cutting on action, cut while the action is still moving on both sides, with the same direction and a similar speed. A cut from a settled pose to another settled pose is a dead beat unless the stillness is itself the joke or the thought.

Review silent beats for observable cause and change: establish the character's gaze toward the relevant object, keep expressive facial features visible, and contrast the reaction with the preceding pose through a readable preparation, change, and hold. Show the action connecting materially different prop states with intermediate artwork or a motivated cut; an unexplained visibility swap is not that action. Watch available playback at normal speed as well as sampled poses, and describe what the images actually communicate before comparing with the intended beats. Revise ambiguous attention or reactions; if playback was not inspected, leave timing judgments provisional.
6. Package and render. Deliver the editable film, shot projects, offline player, and requested video. Include diagnostics, technical results, visual-review notes, and remaining limitations. A missing encoder or static WebGL fallback is incomplete video delivery, not a successful animated export.

```sh
bash <skill-dir>/scripts/film.sh validate film.project.json
bash <skill-dir>/scripts/film.sh inspect film.project.json
bash <skill-dir>/scripts/film.sh capture film.project.json /tmp/film-review-01
bash <skill-dir>/scripts/film.sh package film.project.json /tmp/film-offline-01
bash <skill-dir>/scripts/film.sh render film.project.json /tmp/film-render-01
bash <skill-dir>/scripts/film.sh hyperframes film.project.json /tmp/film-hf-01 --start 2
```

**Sound and captions.** Film projects can include audio. Use the native player to audition the mix. Use `package` to keep the player and WAV offline. Use `render` for an MP4 with AAC when the film includes audio. Review captions separately. See [Film format](references/film-format.md).

**Optional HyperFrames composition.** Use [HyperFrames](https://github.com/heygen-com/hyperframes) for extra captions, type or transitions. The `hyperframes` command writes the adapter `svg-agent-film.js` and a full-frame `snippet.html`. Place the snippet inside the root `[data-composition-id]` element. Copy the adapter next to `index.html`. Size the clip container before loading the adapter. Each `hf-seek` event drives the film clock. Align `mix.wav` and overlays with the clip's `--start` time in seconds. To hold the last frame under an end card, extend `data-duration`. Run HyperFrames lint, snapshot and render checks. Set `HYPERFRAMES_SKIP_SKILLS=1` to avoid global skill installation during initialization.

The helper requires installed SVG-Agent dependencies and Chromium. Rendering MP4 also requires FFmpeg and ffprobe on PATH. It does not install dependencies or call model APIs. Output directories must be new. Capture/export drives exact frame seeks; never use screenshot delays to set animation time.

For a direction revision, change camera keys, motion, cues, or shot durations in data, recapture the affected frames and adjacent cuts, and explain the observable change. Do not change playback code to hard-code a subject's actions.
