# SVG-Agent Phase 4

**Character animation and episodic production · M46–M56**

14 December 2026 · Branch `motion-studio` · Phase 3 baseline `f453a93`

## From one performance to a reusable cast

In *Return Policy*, George carries a planet to the counter, sets it down and starts talking. The scene works because the artist controls the pose, the camera and the exact moment the hand lets go. A different camera angle would expose the limits of those drawings. A new line would require another pass over the custom mouth timing.

**The next test** is one uninterrupted shot. A courier turns toward a customer mid-sentence, stands, steps around a counter and passes over a parcel. The camera moves. The customer changes their mind. Can an artist revise that last reaction without rebuilding the exchange?

M46 provides a model sheet for Mira, the courier. [M47](FACIAL-ACTING.md) adds facial controls. [M48](DIALOGUE.md) adds dialogue editing and an offline audition. [M49](FULL-BODY.md) adds full-body actions, measured contacts and a handoff editor. [M49.1](SPATIAL.md) adds perspective, depth-aware contact and inward grips. [M50](TURNS.md) adds speaking turns, independent body timing and layer changes. The [reference map](BODY-REFERENCES.md) identifies production tools and design sources. [M51](EXPRESSIVE.md) adds retiming, pose holds, motion smears and intermediate face drawings. [M52](BLENDER.md) adds an optional Blender point exporter and offline reach playback. [M53](HYBRID.md) combines world-space set surfaces, foreground masks and editable SVG acting on one clock. [M54](SERIES.md) pins recurring assets and tracks custody across cuts and reels. [M55](REHEARSAL.md) exercises all four skills on the 23-second rehearsal *The Long Way*. [M56](PILOT.md) is the original five-minute pilot *Leave It On*.

### Delivery order

| Milestone | Main dependency | What to demonstrate |
| --- | --- | --- |
| M46 · Model sheets | Phase 3 | Use one set of joint names across eight drawings. |
| M47 · Facial acting | M46 | Keep a skeptical expression through a change of view. |
| M48 · Dialogue | M47 | Replace a line without disrupting the listener. |
| M49 · Full-body acting | M46 | Stand up, plant a foot and transfer a parcel. |
| M49.1 · Perspective and grips | M49 | Walk toward the lens and pass a turning parcel without losing contact. |
| M50 · Turns and overlap | M47–M49.1 | Turn while speaking without exposing hidden features. |
| M51 · Inbetweens | M50 | Change the timing of a fast action and keep the key poses. |
| M52 · Blender integration | M49.1 | Follow a 3D handle with an editable SVG hand. |
| M53 · Hybrid scenes | M50–M52 | Move the camera through the uninterrupted exchange. |
| M54 · Recurring cast and sets | M48, M53 | Reuse the cast and location in a second scene. |
| M55 · Skills and rehearsal | M46–M54 | Produce and revise a new scene using the updated skills. |
| M56 · Original pilot | M55 | Deliver an editable five-minute episode and review it. |

The dependencies describe the order of the production tests. Optional tools can run during authoring. Keep the approved drawings, timed tracks, projections and audio in the project for offline playback.

## The character model

### M46 · Model sheets and multi-angle rigs

**Build the first reusable character.** Give each view its own full-body SVG drawing, layer order, joint pivots and attachment points. Use the same logical names across all views. View names use the direction the character faces on screen. Joint names use the character’s own left and right. Mira’s right wrist keeps its identity when she turns her back.

1. Author front, back, both profiles and four three-quarter views for Mira.
2. Bind the versioned model to the layered SVG. Define each joint’s parent, target and pivot. Attach named sockets to joints so later tools can locate a hand or the top of the head.
3. Schedule view changes and joint rotations in a separate turn plan. Compile the plan into editable Motion v1 tracks. Keep the drawings and plan available for the next revision.
4. Inspect individual views and preview the timed sequence in Motion Studio. Check the boundary frames before applying the change.

**Acceptance test.** Compare a forward pass with direct seeks in reverse order. Exactly one intended view must be visible at each frame. Remove a requested view and check that the report names the missing drawing. Try the wrong costume and verify the mismatch. Reject broken joint links. Review the feet, jacket, hair and asymmetric details at each switch.

This milestone switches between authored drawings. M50 adds the motion and overlap rules for a continuous turn.

### M47 · Facial deformation and expression

Separate gaze, lids, brows, cheeks, jaw and mouth. Set limits for each view. Allow an artist to exaggerate a reaction or substitute a drawing at a specific frame. Keep the existing eyelid drawings as a regression case.

**Acceptance test.** Play the same line silently with suspicion, relief and disbelief. Ask viewers to describe the change. Check that no eye interior remains visible during a full blink and that the far eye stays hidden in profile.

### M48 · Dialogue and voice direction

See [Just a Box](DIALOGUE.md) and the [voice auditions](DIALOGUE-AUDITIONS.md).

Store each take with its speaker, words, source, usage terms and timing. Convert Kokoro timing or imported voice recordings into editable mouth cues. Map the cues to the current angle and expression. Audition Rhubarb for recorded dialogue and Qwen3-TTS for expressive takes. Keep manual timing available.

**Acceptance test.** Replace one line with a longer reading. Preview its effect on mouth cues, captions, pauses, listener reactions and cuts. Preserve unrelated tracks. Undo the change and verify that the original mix and timing return.

## Acting in motion

### M49 · Full-body movement and hand animation

See [The Handoff](FULL-BODY.md) for the editable scene, command examples and browser checks.

Build reusable sit, stand, step, reach and release actions. Connect hands and feet to moving targets through named sockets. Record who controls an object before, during and after a transfer. Give each visible hand a suitable open, gripping or releasing drawing.

**Acceptance test.** Show the entire body during a rise from a chair. Pass the parcel between characters of different heights. Measure planted feet and grip positions on every contact frame. Insert an unreachable target and require a report that identifies the failing frame. Review the fingers at full size.

### M49.1 · Perspective, ground contact and grips

See [The Handoff in perspective](SPATIAL.md) for the stage editor and the [camera guide](PROJECTION.md) for lens conventions and independent calibration.

Use one camera for the set, floor, bodies and parcel. Solve reaches in three dimensions before projection. Give each handle an inward direction, an approach and a rule for which fingers pass behind the object. Bake the result to editable SVG tracks.

**Acceptance test.** Replay the same exchange while the courier steps toward the lens and the camera moves in. Compare both cuts at the same frame. Check every planted foot, grip, wrist seam and drawing change in both directions. Measure hand size at equal magnification. Reject a depth-only miss. Check the lens against Blender on an independent calibration shot.

### M50 · Turns and changing visibility

See [Just a Box](TURNS.md) for the speaking turn, editor and verification commands. The turn compiler selects artwork independently for each body part. It changes sleeve order as Mira turns, preserves the spatial grip and keeps speech on the same frame clock. The [reference map](BODY-REFERENCES.md) explains the design sources.

**Acceptance test.** Turn through profile during a spoken word. Check the frames around each change of view for duplicate eyes, reversed costume details and broken grips. Play both directions. Listen for lost syllables.

### M51 · Expressive inbetweens

See [Night Shift](EXPRESSIVE.md) for the two takes and offline editor. Mark anticipation, passing, stretch, impact and recovery poses. Edit timing and strength while protecting selected drawings, grips and planted feet. The revised [speaking turn](TURNS.md) also uses intermediate face drawings, partial-blink gaze and a curved mask for the far eye.

**Acceptance test.** Produce restrained and exaggerated versions of the same catch. Change the preparation by six frames. Confirm that the protected impact drawing and contact targets survive. Compare the two versions at normal speed.

## Camera and episode continuity

### M52 · Optional Blender integration

See [First Light](BLENDER.md) for the Blender scene, projection format, saved café example and offline viewer. Export named points on props and sets together with lens settings, camera transforms, frame rate, units, resolution and optical depth. Bake a projected point into native reach keys. Check the rendered wrist and foreground coverage separately.

**Acceptance test.** Repeat the 72-frame mug study with a 30-degree camera move. Compare the projected handle with the rendered wrist. Then place an obstacle between the hand and camera. Check the visible overlap separately from the coordinate error. Report invalid points and camera mismatches.

### M53 · Hybrid 2D and 3D scenes

[Just a Box](HYBRID.md) combines a moving camera, a reusable 3D counter and gate, convex masks and SVG characters. The camera, voices, props and actors use one clock. Rebuild the scene offline, revise camera keys and check the projected corners with the M52 Blender exporter.

**Acceptance test.** Watch the uninterrupted exchange at normal speed. Inspect footsteps, grip changes, the counter edge, shadows and line weight. Reopen the saved scene offline and compare key frames with the original render. Revise the camera and identify which projections need rebuilding.

### M54 · Recurring cast, locations and props

[Still Here](SERIES.md) pins models, costumes, voice presets, props and locations. The offline review shows shot usage and previews a jacket change. The two reels share the cast and terminal, carry story facts and check parcel ownership against the body plans. The renderer can resume from verified checkpoints. OpenTimelineIO remains optional if a separate editor needs the cut.

**Acceptance test.** Build a second scene from the same cast and set. Change the courier’s jacket for only that scene. Check that the original scene keeps its costume and that the parcel remains with its last owner. Interrupt the export, resume it and compare with a clean run.

## Skills before the pilot

### M55 · Update all four skills and rehearse the workflow

**Schedule this work after M54 and before M56.** Update the repository’s skill guides, command wrappers, reference formats and sample inputs together. Verify the installed copies against the reviewed repository versions. Document how to detect and recover from an older installation.

| Skill | Update | Rehearsal evidence |
| --- | --- | --- |
| `svg-agent-draw` | Plan all required views, hand drawings and replacement art. Match proportions, palette and asymmetry. | A model sheet and a precise request for a missing drawing. |
| `svg-agent-rig` | Bind per-view joints, name sockets, check handedness and choose between cutouts and mesh deformation. | A working rig plus a detected and repaired attachment error. |
| `svg-agent-animate` | Combine expression, speech, view changes, holds, contact timing and secondary motion. | A timed performance, close-up contact frames and a revised take. |
| `svg-agent-direct` | Assemble shots, manage versions, handle camera data and audio, review continuity and package delivery. | An editable sequence, a scoped revision and an offline export. |

**Rehearse with a fresh agent session.** Supply a new 20–30 second two-character brief, approved assets and the revised skills. Keep the pilot materials separate. Include a missing angle, a misplaced socket and a replacement line. Require the agent to identify each problem, request any missing art and verify the repair.

**Pilot entry test.** Run each documented example from a clean checkout. Check the standard path with optional tools absent. Exercise each enabled integration separately. Have a second session reopen the rehearsal, revise one beat and undo it using the documentation alone. Save versions, commands, warnings, before-and-after frames and remaining creative concerns. If a step needs an undocumented workaround, fix the skill and repeat that step before starting the pilot.

## The production trial

### M56 · Original five-minute pilot

[Production notes and replay](PILOT.md) cover the five reels, the camera revision, the verified export and the remaining audience review.

Start after the M55 rehearsal passes. Choose an original cast and story. Reuse at least two locations, feature one sustained dialogue exchange and stage a moving-camera action sequence. Reserve an unseen revision request until the first cut is ready.

1. Approve the script, model sheets, visual rules and voice sources.
2. Review a timed storyboard with temporary dialogue.
3. Produce shots in reels. Check continuity, audio sync and visible contact after each edit.
4. Apply the reserved direction. Verify the affected frames and compare untouched shots.
5. Export the film, captions, separate audio tracks, editable projects, offline player and verification report.

**Technical review.** At a target of 24 fps, a five-minute cut has 7,200 frames. Check the final frame count against the approved cut, including titles and credits. Test a fresh offline open, reverse seeks, an interrupted export and a revision rollback.

**Audience review.** Collect independent first impressions before explaining the intention. Ask what each character wanted, when the relationship changed and which actions were confusing. Record timing issues, visible defects and audience reactions separately from the automated results. Use the evidence to decide which tools need another pass.
