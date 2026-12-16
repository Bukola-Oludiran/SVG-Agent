# Phase 8 · Direct fast action

Can a fresh model turn a short brief into readable action, then move one contact without rebuilding the rig or changing a cut?

## M96 · An original parkour shot

The [course workflow](../skills/svg-agent-direct/references/course.md) gives an author a small action vocabulary, a profile rig, camera controls and frame review. The [Afterglow production](M96-COURSE.md) combines them in a 12-second film. A cat pursues a moth across a harbour. A running landing, a climb and a full stop each call for different mechanics.

[Independent tests](M96-SKILL-TRIALS.md) established a narrower result. Two new authors used the four skills to deliver an original cat and a left-moving fox. Both placed a specific contact and revised the timing without coding a gait, contact solver or camera. Two blind viewers still preferred the jump in the hand-built comparison. Their comments led to an extended leading leg and later hind-leg fold. Two other blind reviewers preferred the corrected landing in a matched comparison with the earlier version of the same cat. They did not compare it with the hand-built animation. Both versions remain available in the comparison player.

### What the author decides

1. Name the goal, obstacle, consequence and final reaction. Sketch the sequence as small silhouettes. If the landing edge or goal is missing, change the staging.
2. Place the surfaces and choose a travel direction. Block the action without detailed art. Decide which contacts and cuts are fixed. Decide whether momentum carries into the next beat.
3. Watch the first pass at normal speed. Check the takeoff and landing one drawing at a time. Change the action or camera before decorating.
4. Paint the face, replacements, markings, props and set. Keep the most important motion readable at thumbnail size.
5. Offset the attention, tail, cloth and effects from the main action. Retire each effect before it obscures the next contact. Give the ending a visible change.
6. Render a proof. Inspect the actual pixels, the full-speed film and the shot either side of each cut. Change one event and confirm which cues move with it.

The engine supplies the stride clock, contact schedule, spine motion, limb solve, delayed tail, optional ribbon simulation, camera path, drawing exposures and Film v1 bake. One source holds the performance across cuts. The author can choose a closer angle or lock the camera for a wide reveal. A model can still use the regular SVG-Agent drawing, shot, mask and mesh tools whenever this profile rig does not fit.

## What informed the design

| Production decision | Reference and use |
| --- | --- |
| Block the route before final art | [Blender Studio's animation workflow](https://studio.blender.org/tools/artist-guide/shot-production/animation) separates blocking and refinement. [Animation Mentor's staging guide](https://www.animationmentor.com/blog/staging-the-12-basic-principles-of-animation/) explains attention and screen direction. These informed the rough pass, the moving gap reveal and a visible direction across cuts. |
| Separate the pelvis and shoulders | [Quadruped blocking and reference study](https://www.animationmentor.com/blog/how-to-animate-quadruped-walk-cycles-with-a-jurassic-world-animator/) informed the pose checklist. The example concerns a walk. The run uses distinct gathered and stretched flight poses, informed by [comparative gallop mechanics](https://pmc.ncbi.nlm.nih.gov/articles/PMC2696142/) and [spinal motion in a cheetah gallop](https://pubmed.ncbi.nlm.nih.gov/33953253/). |
| Draw effort before and after flight | [Cat jumping study](https://pubmed.ncbi.nlm.nih.gov/7241037/) distinguishes preparation from propulsive extension. [Landing study](https://pmc.ncbi.nlm.nih.gov/articles/PMC6721424/) describes load absorption across the limbs. The engine separates load, rear push, reach, front catch and rear support. Times, lengths and spring shapes are authored for stylized action. These studies do not validate our specific timings. |
| Keep attention through a cut | [Tim Smith’s work on continuity](https://ualresearchonline.arts.ac.uk/id/eprint/21187/) discusses how attention carries across an edit. In an early cut the cat's head jumped across 40.1% of the screen. The final pan reduced that shift to 6.7%. SVG-Agent now compares head position in each shot's own view. A shift over 25% on one axis prompts inspection. This threshold is a local editing aid. It has no experimental validation. |
| Inspect adjacent poses without moving the camera | [Krita's animation timeline](https://docs.krita.org/en/reference_manual/dockers/animation_timeline.html) informed stepping and onion skin controls. The review page draws adjacent joint guides in the current camera and lets a reviewer check silhouette separately. |
| Keep drawing identity and exposure timing separate | [OpenToonz's movement guide](https://opentoonz.readthedocs.io/en/latest/creating_movements.html), [Xsheet cell operations](https://github.com/opentoonz/opentoonz/blob/017bafd0d859a20a08a66de329881c54287a6586/toonz/sources/toonzlib/txsheet.cpp#L735-L867) and [Blender Grease Pencil key handling](https://github.com/blender/blender/blob/91e1866cf91a54603a5ae8decce693624606633e/source/blender/editors/grease_pencil/intern/grease_pencil_frames.cc#L353-L383) informed held face drawings. SVG-Agent uses its existing `swapWriter` to expose the complete pose. |
| Keep the landing visible during the run | [Godot Camera2D](https://github.com/godotengine/godot/blob/4e91a806c8bd3b28659ab27f64f79a7e8697b58c/scene/2d/camera_2d.cpp#L128-L229) illustrates directional margins. SVG-Agent filters ahead and behind each frame inside a shot, then fits the action to the lens. Precomputed views allow seeking in either direction. |
| Fail a bad plant even when the limb looks connected | [Ozz Animation's two-bone IK](https://github.com/guillaumeblanc/ozz-animation/blob/744eb9d99f606eda849acb0b1204f7a3dc20bca1/src/animation/runtime/ik_two_bone_job.cc#L133-L279) distinguishes reach and bending. The rig uses SVG-Agent's `solveTwoBone` and adds a hind hock. It reports free-target error separately from a missed plant. |

These are design references. The implementation adds no upstream runtime dependency, copied upstream source, trained motion prior or third-party footage. The cat, fox and harbour art are original. The film does not require a call to a model or an external renderer service.

## Next work in order of evidence

These are proposals. Retain M96 as a repeatable exercise and keep new evaluation briefs outside the skills.

| Milestone | Deliverable | Evidence required to advance |
| --- | --- | --- |
| M97 · Pose and silhouette editing | Give an animator alternate leading-leg shapes, editable elbow and hock guides, near/far ordering and replacement drawings over a bounded span. Start with the hidden far paw on frame 54 and the crowded hocks in the climb. Keep contact pins immutable. | Use one frozen design and identical timing for a matched comparison. Review the leading leg before contact and the hind paw across compression. A reviewer must see which leg leads and where weight travels. Reject a prettier still if it introduces a one-frame pop. |
| M98 · Routes in depth | Build projected support edges on the existing perspective tools. Author a turn, a landing towards camera and a change of depth. Require an explicit drawing change for a view the profile cannot represent. | A new subject changes direction for a visible cause. A silent viewer locates the next support before the turn. Projected contacts, handoffs and layer order survive an edit. |
| M99 · Timing and mechanics | Add optional velocity and acceleration plots, a moving foothold, controlled slips, wall rebounds and a choice of drawn versus gravity-guided arcs. Tag intentional exaggerations. | Compare a deliberate skid with an accidental slide. Test a stationary and a moving camera. A retime must preserve the contact in support space and keep linked effects and sound aligned. |
| M100 · Direct action across cuts | Build a route board with shared spatial landmarks, gaze targets and major audio cues. Plan shot size and match the body phase across a cut. Include a hold that changes the story. | One author changes a takeoff. Another edits the cut. The rendered sequence keeps the actor, prop, environment and outcome continuous through both edits. A silent viewer can explain why the actor changed course. |
| M101 · Skill evaluation | Compare the same engine with alternate instructions, then compare engine versions with fixed art. Include non-course requests such as dialogue and a front-facing animal. | Record tool choices, handwritten solver code, failed drafts, time and retake cost. Counterbalance presentation. Use fresh authors and viewers, multiple seeds or model families when available, a held-out brief and real-time playback. Follow the existing skill-release process before claiming general improvement. |
| M102 · Original action short | Give a fresh author a short brief and a fixed production budget. Require an edit after the first delivery. No shot-specific algorithm in the runtime. | Publish source, review, diagnostics and offline playback. Test the story silently and with sound. Require a readable new route, stable anatomy, a successful editorial change and results against a strong manual comparison. |

The immediate priority is M97. Camera coverage and numerical contact checks can both pass while a leg still reads as weak. The [one-frame repair](../examples/performance/phase-8/README.md) shows that local edits already work. The next step is to help an author see the overlap, choose a safe joint change and inspect the result across several frames.
