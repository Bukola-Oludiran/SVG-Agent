# SVG-Agent Phase 7

**Character performance and direction · M84–M95 including M85.1, M89.1, M91.1 and M94.1**
Fourth edition after M87 · 15 December 2026 · branch `motion-studio` · M86 baseline `0fc0faf`

## The goal

Can we tell who has an idea, who carries the weight and when the joke lands, even with the sound off?

In *Waterfront Property*, Junior's eyes have to reach the hawker before his hand goes up. In *Skip Ad*, the fingertip has to drive the switch. One action needs a readable decision. The other needs a convincing transfer of force. Both should survive a new line reading, a closer camera and a late change of timing.

**M84 complete.** The existing reach solver held the fingertip to the moving switch once we gave it an articulated arm and the right contact windows. The same rig still had a visible elbow gap. We needed a drawing correction to close it.

**M85 complete.** The [motion inspector](M85-MOTION-PATHS.md) finds the 68.07 px gap at project frame 478. The repaired reach follows the switch. The measurement covers rigid SVG landmarks. Inspect the elbow and the acting separately.

**M85.1 and M86.** The [skill evaluation](M85-1-SKILLOPT.md) has a development baseline. Independent ratings remain open. The [acting studies](M86-ACTING-BEATS.md) check deliberate holds and releases. Keep the first targeted skill trial after M89 and the full rehearsal at M94.

**M87.** The [reach editor](M87-REACH-PATHS.md) preserves all three switch presses while the path changes. Vee's wrist still looked disconnected with matching pivots. The example now checks the overlap of the painted parts too.

**[Phase 7A](PHASE-7A.md) is in progress.** The [M87.1 inspector](M87-1-COVERAGE.md) now measures painted regions. [M87.2](M87-2-FACE-COVERAGE.md) adds reversible face patches and verifies blinks on two characters. [M87.3](M87-3-JOINT-COVERAGE.md) keeps the jaw, collar, sleeve and hand connected. [M87.4](M87-4-MOTION-INSPECTION.md) combines face, joint and handoff checks. The reviewer accepted the corrected connections and acting. Drawing quality remains open.

**M88.** In [Last ferry](M88-WEIGHT.md), one viewer picked the heavy take before lift-off and cited the lifter's face. The same viewer picked it again with matched expressions and reversed positions. Both couriers can lead the lift.

**Scope.** Keep the economy of the cutout shorts. Extend control over articulated acting, drawn transitions and high-energy effects. A still character can give the best performance in a shot. Preserve the director's choice to hold, snap, smear or move smoothly.

**Numbering.** The Phase 6 draft put an original short at M84. This plan gives that number to the first Phase 7 milestone. *The Sky That Answered* already supplies a 45-second Meridian film. Reuse it as a control. Test the proposed six-frame delay and cuff edit in M93. Carry the moving grip, fold, weather and delivery requirements into M95. The existing film alone does not close those tests.

**M89.** [Revelation](M89-OVERLAP.md) keeps offset keys for the eight arms. The reviewer found the offset and jointed takes visually equivalent during speech. A separate cuff, hair and badge test verifies follow-through after a hard stop. Use these cases for M89.1.

**M89.1.** The [motion skill trial](M89-1-MOTION-TRIAL.md) retained both current skills. All three proposed treatments had mixed results. The separate planted-foot correction fixed the automatic runner stride. Keep the trial cases out of M94.

**M90.** The [dialogue rehearsal](M90-DIALOGUE.md) preserves the hawker's first glance and the 14-frame pause when Junior's call grows by 49 frames. A three-frame blink hides half of an early glance. Nigerian Pidgin phrasing, stress and pronunciation still need fluent review.

**M91.** In [Last Stop](M91-BREAKDOWNS.md), the speaking turn changes drawings at the nose crossing. Three recoil strengths and two exposure rates retain the brake impact at frame 61.

**M91.1.** [Joint studies](M91-1-JOINTS.md) transfers the sleeve binding to a mirrored knee. A wider check caught small gaps in the M84 wedges on six frames. A continuous rim closed the press across all 27 frames. Keep M84 as a control. Use the surface binding for changing contours, folds and stripes.

**M92.** [Shot review](M92-STAGING.md) checks the wave, costume, listing and stare across 18 cuts. The suit changes offscreen at 366 and appears at 380. The sign vanishes at 675. A separate preview holds it through that frame. The night test rejects transparent or covered weather. First-view audience feedback remains open.

**M93.** The [shot inspector](M93-REVISIONS.md) opens a trace sample for editing. A six-frame laugh delay and a local cuff edit leave the score unchanged. Junior's longer call needs 49 extra frames. The sign finding stays at local frame 7. All six revisions matched clean frame evaluations. The three productions use prepared bindings. M94 tests the workflow with fresh authors.

**M94.** [Loose Ends](M94-REHEARSAL.md) passed the independent eight-second rehearsal. The second take moves the pupil keys four frames and changes the cuff stripe. The sealed evaluation failed on camera scale. Keep the existing skills, retire the exposed cases and retain the decision record. No pilot material entered the evaluation.

**M94.1.** The [benchmark corrections](M94-1-RELIABILITY.md) publish the camera limits and check reference paint before issue. The two new studies are public development controls. Keep the M94 decision and current skills.

**M95.** [Exact Change](M95-EXACT-CHANGE.md) runs for 60 seconds. The main cut and the later blink use the same soundtrack. The frame review led to a clearer handoff, a tighter impact cut and a new coin reveal. The report distinguishes technical checks from the viewer’s reading.

### Decisions after the retakes

**Keep the existing solvers.** Try a change to timing or a replacement drawing first. Build a new solver only when a repeatable test shows a constraint that the current tools cannot maintain. Record the counterexample and compare the alternative on the same shot.

**Deliver controls as we go.** From M85, each milestone ships an editable input, a way to preview the change, an export that another session can reopen and a way to restore the accepted take. M93 connects these controls and verifies late revisions across the film. Keep one validation path for the agent and the browser.

| Proposed share of effort | Focus |
| --- | --- |
| 25% | Inspect motion in the final image and correct local defects |
| 25% | Direct acting, eye movements and facial performance |
| 20% | Control drawn transitions and joint deformation |
| 10% | Refine weight and secondary action |
| 10% | Connect the editing and production workflow |
| 10% | Rehearse the skills and evaluate results |

These are planning priorities. Revisit them after M89 and M91.1 using measured edit time, manual corrections and viewer feedback.

### Delivery order

| Milestone | Depends on | Evidence for the decision |
| --- | --- | --- |
| M84 · Controlled retakes | M83.1 and four short projects | A shot comparison and a list of proven gaps |
| M85 · Motion paths in the final picture | M84 | An overlay that explains where a contact drifts |
| M85.1 · SkillOpt evaluation | M85 | Four frozen skills, fresh task responses, blind review and a tested rollback |
| M86 · Acting beats and deliberate holds | M84–85 | A planned pause passes and a missed release fails |
| M87 · Reach, arcs and impact spacing | M85–86 | Three readable presses with a planted shoulder |
| [Phase 7A · Character drawing and joint continuity](PHASE-7A.md) | M87 | Detect and repair eye, neck and sleeve defects across poses |
| M88 · Weight, balance and grip | M87 and 7A | The same parcel reads as light or heavy |
| M89 · Follow-through and overlap | M85–86 | Eight arms can move as one and then separate |
| M89.1 · Motion skill trial | M85.1, M86–89 | A matched comparison for rigging and animation, including rejected edits |
| M90 · Facial performance and dialogue | M86, M88 | A new voice take preserves the reaction |
| M91 · Drawn transitions and exaggeration | M87–90 | A fast turn survives a change in intensity |
| M91.1 · Deformers and joint construction | M85, M87–88, M91 | A sleeve and knee bend without opening a seam |
| M92 · Staging and continuity | M85–91.1 | The reveal stays hidden until the intended frame |
| M93 · Editing and late revisions | M86–92 | Local edits survive save, reopen and undo |
| M94 · Skills and independent rehearsal | M89.1, M93 | A fresh session directs and revises a new shot |
| M94.1 · Skill reliability and benchmark corrections | M94 | Detect faulty input, check drafts and replay fresh captures |
| M95 · Original pilot | M94.1 | A 60-second film, a second cut and a production report |

Follow the numbers for the default build. M89 can start once M86 is stable. M90 can begin with the face tests while M88 finishes. If an experiment solves a problem with existing controls, close that part with a documented recipe and a regression case. Keep the milestone number and record why its scope changed.

## Evidence and design rules

### What the films tell us

| Evidence from the current work | Risk to test | First response |
| --- | --- | --- |
| *Skip Ad* has eight arms and two mirrored rotation patterns. The earlier audit found 12 same-side pairs. | Every tip reverses together during speech. | Keep the reveal. Try offsets before writing a solver. |
| Both mechanics start nods on an 11-frame rhythm in longer lines. | Speech drives motion without a change of thought. | Reblock the exchange and compare it muted. |
| The project checker flagged stillness around 29.03–30.39 s. The question runs from about 28.92 to 30.25 s. | A warning could remove the punchline. | Read the final mix, the camera and the intended hold together. |
| *Waterfront Property* used separate mouth drawings, timed looks and a costume switch. The first preview hid an eye. | A rig can be valid while a gesture hides the acting. | Check composed eye visibility during the wave and through the glasses. |
| M83.1 fixed the shape of a static grip. The needle moved inside it. | A fixed grip says little about picking up or releasing a prop. | Add approach, pressure, hold, transfer and release tests. |
| The short scripts schedule gestures, camera cuts and sound cues separately. | A new line can leave a gesture or sound behind. | Track dependencies and preview the affected frames before applying a change. |

M84 produced 26 takes across 12 scenes and 1,995 frames. Review the [M84 findings](M84-PERFORMANCE.md) before changing a constraint. Independent performance judgments remain open. The earlier audit recorded 148 passing tests across 16 files. Those results describe the existing checks. They do not establish the quality of new takes. The working checkout also has unrelated local edits. Preserve them. Record the exact revision, working diff and environment used for each baseline.

### One source of timing

1. Keep the current Film project and the M82 editable shot source. Add an optional performance file beside the shot. Store direction, bindings, constraints and approved exceptions there. Use a proposed `version: 1` for this file. Do not put unknown fields into strict Film v1 documents.
2. Author integer frame ranges as `[start, end)`. A frame belongs to exactly one shot. Use `evaluateFilm` for the shot and camera. Convert the film frame to project time through the shot offset and existing timing rules. Map audio samples once at the boundary. Test shots with nonzero offsets, reused projects and unequal film and project clocks.
3. Give each actor, action, source drawing and landmark a stable ID. Qualify it by project and shot instance. Keep one writer per target and property at each frame. Report a conflict with both source IDs. Never depend on array order to pick a winner.
4. Compile a take into existing tracks, exposures and attachments. Resolve story keys and timing locks first. Solve contacts against moving targets. Apply optional secondary motion. Check the final composed result again. A corrective drawing can override a named channel or drawing for a bounded range. Reject a correction that violates a protected contact.
5. Save an input digest, source-to-output map, tool versions, random seeds and the affected frame ranges. Store generated files separately. A saved film must play offline without the authoring extension or a voice service.

### Measure what the engine can see

- **Geometry.** Record authoring space, document space and final screen pixels separately. In the first 1080p fixtures, propose a maximum 2 px visible contact gap and 1 px drift for a planted point relative to its support. Calibrate these values in M84 with deliberate 1, 2 and 4 px offsets. Keep stricter existing tests. Scale tolerances with output height. Preserve exact frame locks.
- **Visibility.** A projected anchor can exist under a mask. Classify it as visible, intentionally hidden, unexpectedly hidden or unmeasured. Unsupported geometry must report its scope. Use an isolated mask or a labeled crop to check the actual contour.
- **Reproducibility.** Seek forward, backward and in shuffled order. Compare lossless frames in a pinned environment. Compare geometry and review crops when the renderer differs. Never compare compressed video bytes as proof of a local edit.
- **Art direction.** Show shuffled A/B clips once at normal speed, first muted and then with sound. Ask a concrete question before explaining the intent. Record the answer, reviewer type and any prior knowledge. Offer “no difference” and “unclear”. Keep human review pending until someone responds. A model assessment is useful evidence and must be labeled.
- **Decision.** A broken required lock blocks delivery. A surprising arc, long pause or asymmetric pose prompts review. Only an explicit, narrow exception can explain an advisory finding. Preserve the raw finding and expire the exception when the relevant input changes.

### Coverage of the twelve principles

| Principle | Practical exercise | Owner |
| --- | --- | --- |
| Squash and stretch | Compress a sleeve while the rigid parcel keeps its shape | M88, M91.1 |
| Anticipation | Look, withdraw, reach, or choose a surprise entrance | M86, M87 |
| Staging | Keep the intended eye and reveal readable at small size | M92 |
| Straight ahead and pose to pose | Hand-draw a short interval between protected poses | M91 |
| Follow-through and overlap | Stop the arm base while the tip continues | M89 |
| Slow in and slow out | Tune the approach and release independently | M85, M87 |
| Arcs | Compare a curved reach with a straight switch press | M85, M87 |
| Secondary action | Link a listener's glance to a speaker's decision | M86, M90 |
| Timing | Move a thought while retaining the line and impact | M86, M93 |
| Exaggeration | Push the recoil while the grip stays fixed | M91 |
| Solid drawing | Check wrist taper, foreshortening, support and seams | M88, M91.1 |
| Appeal | Identify the performer from the silhouette and timing | M90, M94–95 |

## M84 · Controlled retakes

**Question.** How far can a skilled animator get with the current engine? Make the first comparison before building a new editor or solver.

**Start here.** Use `docs/SHOT-HANDOFF.md`, `docs/CONTACTS.md`, `docs/FULL-BODY.md`, `src/motion/principles.ts` and `scripts/film-agent.mts`. The companion inventory identifies four archives, their project hashes and 11 verified shot ranges. It contains proposed tests. It is separate from the runtime schema.

### Recorded result

The full run kept all three switch lows. Peak point separation across 11 declared contacts fell from 68.074 px to less than 0.001 px. The measurement concerns two authored landmarks. It cannot establish whether a sleeve covers the elbow. The correct targets for the later *No Tip* tap are `raeright` and `refusal`. The following protocol remains the reference for future retakes.

### First implementation slice

1. Create `examples/performance/phase-7/switch` and a proposed `scripts/performance/trial.mts`. Accept a path to an extracted project. Verify its digest. Keep full archives and voice data outside the repository. Commit a minimal reproducible drawing, timing and controls with suitable use terms.
2. Load *Skip Ad* `Switch` at [459, 486). Export all 27 original frames. Inspect `reach` and `skipSwitch`. The switch's local y track reaches −14 at 468, 473 and 481. These are authored values. Measure the fingertip and the moving button surface separately in the picture.
3. Keep A unchanged. For B, split the sleeve, forearm, wrist and finger at the authored pivots. Match the original rest silhouette. Anchor the shoulder to the torso. For C, use the current reach solver with a bent approach and a straight press. Keep B and C on the same artwork. Preserve the camera, soundtrack, switch travel and frame count.
4. Mark the fingertip, shoulder and button face on a reference crop. Sample contact onset, each low point and each release. Fail an early button depression, a detached shoulder or a missed required contact. Record corrections and intervals that the current primitives cannot express.
5. Compare A, B and C at 1×, at quarter speed and on a contact sheet. Check *No Tip* `Tap` at [361, 386), especially frame 371, as a simpler control. A snappy mitten tap can remain a single drawing.

### Remaining trial set

| Shot or fixture | One controlled change | What to record |
| --- | --- | --- |
| *Skip Ad* · Revelation [87, 207) | Original, offsets only, then jointed follow | Root slip, order of tip stops and which subject draws the eye |
| Reason [207, 260) and Paywall [415, 459) | Replace periodic nods with one shift of attention per thought | Who understands first, with speech locked |
| Timeout [666, 757) | Label the pause. Make a separate copy with a missed release. | Whether the checker distinguishes the two |
| *Waterfront Property* · Oga, CareerChange and Silence | Restore the eye obstruction, expose the suit early or delay a look in separate copies | The first wrong frame and whether the gag still reads |
| M49 · The Handoff | Use `npm run film -- body demo handoff`. Keep the box and destination. Change the apparent load. | Plants, grip, body preparation and perceived weight |
| *The Sky That Answered* · Ask and Signal | Inspect the compass and the cut at frame 384 | Grip visibility, layer identity and weather continuity |

**Exit test.** Produce a baseline, a retake and a deliberately broken case for each relevant test family. Record manual key edits, redraws, rebuilds and time to a usable preview. Classify each gap as direction, missing artwork, editing friction, missing measurement or missing solver capability. Publish the unresolved cases. M85 starts with the first demonstrated measurement gap.

**Deliver.** A reproducible trial command, a compact fixture set, an offline comparison page, raw reports and a short decision log. Keep reviewer answers separate from render results.

## M85 · Motion paths in the final picture

**Question.** Did the hand slip, did the camera move, or did the target move?

**First release.** Make M84's one-shot measurement reusable. Import named SVG points and expected contact windows. Keep a separate sample for each shot instance, even if two shots share a project. Include the film frame, shot frame and project frame. Show the exact pixel gap, the support-relative vector and the longest failing run. Compare the original and solved reach under the same camera.

**Editor.** Let the artist select a pair, change the frame range and tolerance, inspect a single frame and save the review settings separately. Show equal-time dots, neighboring silhouettes, explicit breaks and an accessible list of findings. A measurement edit must leave the film unchanged. Reopen the settings and verify the same findings.

**Scope.** Certify SVG points only where the player can resolve the entire transform and visibility. Distinguish a point under another shape from a hidden drawing. Use explicit scope warnings for masks, deformed paths, mesh skinning or transitions that cannot be measured reliably. Add independent tests before certifying another backend.

**Build on** `src/motion/spaces.ts`, `contact-evidence.ts` and `agent-evidence.ts` in the same directory, plus `src/film/core.ts`, `review-browser.ts` and `visual-browser.ts` in `src/film`.

1. Define a landmark by actor, part and local point, attachment or named mesh vertex. Resolve the complete animated parent chain and camera through the real player. Compare a known point against an independently rendered marker. Publish coverage for SVG, paths and meshes separately.
2. Return each frame's local, document, screen and support-relative positions, visibility and reason for missing samples. Compute distance per frame, direction changes and relative gap. Split at cuts, teleports and drawing substitutions. Never smooth across a gap.
3. Add a scrubber with colored frame dots, previous and next contours, a reference-frame toggle and a link from each warning to the matching frame. Distinguish a long hold from missing data.
4. Test a stationary point during a pan, a moving prop under a rotated parent, a mirrored rig, an occluded finger, a project used twice and a mesh with group motion. Start with SVG. If a backend lacks a complete transform, label its result partial and open a follow-up before using it to certify a contact.

**Exit test.** In the pinned SVG reference, overlay centers land within 1 output pixel of independently rendered markers. A deliberate 4 px slip is found at the right frame. The pan produces no false support drift. Random seeking returns the same samples.

**Deliver.** A shared trace API, an overlay in the review player, a JSON sample report and browser fixtures. Retire duplicated private sampling scripts only after parity.

## M85.1 · SkillOpt evaluation

**Question.** Can we tell whether a skill edit changed the work an agent produced?

**Evidence.** The [motion pilot](../skills/MOTION_SKILL_EVALUATION.md) covered a single lineage. A later two-task trial rejected a weaker candidate. Keep those runs and the separate composition replay as history. Replaying a saved take can test a scorer. It cannot show that the agent followed new instructions.

1. Freeze the checkout revision, actual skill text, dependencies, briefs, inputs, frame ranges and evaluation rules. Include local edits in fingerprints. Record a separate baseline for each of `svg-agent-draw`, `svg-agent-rig`, `svg-agent-animate` and `svg-agent-direct`.
2. Split by subject and source lineage before training. Keep variants in the same split. Use training failures for edits. Return only aggregate validation results to the optimizer. Lock the final candidate before a custodian opens the sealed test. Retire exposed cases. Exclude the rehearsal and all M95 material.
3. Give each author the task and the exact skill under test. Capture the model, decisions, corrections, time, source and render hashes for every attempt. A changed skill needs a new response and a new render. Keep scripted controls, human-assisted runs and independent runs separate.
4. Use the real player and M85 for contact, visibility and timing evidence. Require valid source, complete frame coverage, deterministic seeking and intact protected contacts. Missing evidence blocks acceptance. Never average away a technical failure.
5. Shuffle anonymous clips for independent review. Ask what happened before disclosing intent. Score acting and emotional clarity at 25%, timing and spacing at 20%, drawing and character consistency at 20%, physical credibility at 15%, staging and continuity at 10% and workflow efficiency at 10%. Keep raw answers and uncertainty. Check efficiency against the work log. These weights differ from the effort budget.
6. Use the artist's previous corrections as development checks. Look for a wide palm, visible eye remnants, a broken torso and disappearing snow. Do not infer these from point distances. Keep the protected examples out of the unseen set.
7. Compare matched runs with the same model, budget and renderer. Reject technical failures, ties and regressions. Restore the accepted version on failure. Keep candidates isolated from installed skills. Require explicit review before any release.

**Exit test.** Bind four baseline runs to the actual skill inputs. Demonstrate a broken contact, a stale response, split leakage, a rejected candidate and a successful restore. Report any outstanding independent ratings or missing runs. An infrastructure pass alone makes no quality claim.

**Deliver.** A versioned benchmark, author requests, rendered evidence, blind scoring forms, a decision log and a reproducible rollback test.

## M86 · Acting beats and deliberate holds

**Question.** Why does this character move now, and what ends the pause?

**Revised priority.** Track who knows what, where each person looks and what changes their mind. Store a short acting reference per character with preferred holds, posture and tempo. Compare the same word stress with two different listener responses. Show a hold as a named interval that ends at an observable event. Verify the last jaw release in *Timeout* without changing the pause.

**Build on** `src/characters/performance.ts`, `expressive.ts`, `src/motion/principles.ts`, `src/film/audio.ts` and `review.ts`. Keep the existing raw analyzer available for individual projects.

1. Add an optional beat sheet with actor, objective, trigger, target of attention, start, accent, release and affected channels. Let a supporting beat refer to a primary beat. Allow an omitted preparation for surprise. Reject cycles and missing anchors.
2. Bind a beat to a named word, sound cue, visible event or fixed film frame. Store the offset and permitted movement. Preview stepped story poses before interpolation. Keep author-set limits for tempo, preferred poses and deliberate stillness.
3. Describe a hold by actor, channels, interval, reason and release event. Combine raw warnings with shot boundaries, speaker, camera and audio context. Show when voice or camera data is absent. Do not suppress an entire actor because one hand is still.
4. Use *Timeout* as the positive example. Its last line occupies approximately [694, 726). For a negative control, author a visible reply or jaw release in a test copy, then remove that release. Keep the original ending intact. A listener can stay still throughout another speaker's line.

**Exit test.** A valid scoped hold is explained. Missing release, wrong actor and late release fixtures stay visible. A camera move cannot mask a frozen jaw. The original analyzer still returns its original findings.

**Deliver.** Beat schema, validator, film-level report, stepped preview and the revised Reason and Paywall pair.

## M87 · Reach, arcs and impact spacing

**Question.** Can we change the path into contact without changing the press?

**Revised priority.** Use the M84 wrist solve as the control. Expose the shoulder, elbow guide, wrist offset, finger curl and impact handles. Show the movement of the surface between the lows. A contact should start when the button begins to travel. Inspect visible joint gaps in Phase 7A even when both landmarks agree. Reserve general deformation for M91.1.

**Build on** `src/characters/interval.ts`, `expressive.ts`, `src/motion/ik.ts`, `rig.ts` and M85. Use the current solve and bake path first.

1. Add editable approach and exit handles for the wrist, elbow guide and prop tip. Support a straight segment, a curved segment and a hand-drawn path. Keep the artist's bend direction through a mirrored pose. Flag a singular or unreachable target.
2. Separate path shape from progress along that path. Let each side of impact have its own spacing. Keep the authored impact, moving support and release fixed. Apply spacing only inside the unlocked interval.
3. Resolve a fingertip offset on a rotating hand. Constrain the shoulder to its parent and the fingertip to the moving switch during contact. Expose a useful correction such as adjusting the elbow guide or moving the torso when reach runs out.
4. Display the before and after path, contact window and speed dots together. Let the artist replace only the failed segment. Preserve the original action for undo.

**Exit test.** All three switch lows stay on 468, 473 and 481. The button cannot travel before the fingertip arrives. Test the opposite arm and a different camera. An impossible reach reports the first miss and leaves the last good take intact.

**Deliver.** A path control in the editor, an editable reach recipe, before and after renders and a test with a moving parent.

## M88 · Weight, balance and grip

**Question.** Can a viewer tell which box is heavy before it leaves the floor?

**Build on** `src/characters/body.ts`, `body-actions.ts`, `src/illustration/hand.ts`, `grip-study.ts`, `scripts/body` and the M49 handoff. M83.1's wrist ratio belongs to the Meridian drawing. Do not turn it into an anatomy rule for every character.

1. Separate planted, rolling, airborne and released supports. Display a support span, an artist-placed load point and a simple body-mass guide. Treat the guide as an aid for a 2D pose. Allow a deliberate lean, fall or impossible cartoon pose.
2. Block the empty and heavy lifts with the same actor, prop, camera, start, destination and total duration. Change stance, hip drop, shoulder delay, load travel and recovery. Transfer the action to the smaller mirrored actor. Preserve authored limb lengths and intentional foreshortening.
3. Draw the hand open, wrap the fingers around the near edge, hide the far thumb correctly, transfer ownership and release. Track the wrist taper, contact shadow, knuckle spacing and hand size in the closest view. Use depth order and view-specific replacement drawings where necessary.
4. Mark the box rigid, the sleeve flexible and depth changes projected. Compare contours at compression, lift and release. Check seams and sliding feet separately from volume. Add a turn or a step under load to expose a waist seam or a knee flip.

**Exit test.** A contact remains valid through the shared hold and transfer. No unsupported frame or double owner appears outside the declared handoff. Seed a sliding foot, stretched box and wide wrist in separate copies. Record which take looks heavy and why. If people cannot tell, revise the poses before adding physics.

**Deliver.** Two matched takes, a second-body transfer, support and grip overlays and a moving version of the Meridian grip study.

## M89 · Follow-through and overlap

**Question.** Can several limbs share a reveal and then finish at different times?

**Revised priority.** Keep this milestone small. M84 separated all eight reversals with key offsets alone. Ship a timing recipe, editable phase offsets and an attachment check. Use the existing follow spring for the second version. Promote additional controls below only after an artist identifies a specific failure in the simple version.

**Build on** `src/motion/secondary.ts`, `src/motion/dynamics`, `strip-player.ts` and the existing follow controls. Use the least complex method that survives the test.

1. Establish the same symmetrical reveal in all takes. Compare the original eight arms with offset keys, then with jointed motion. Trace base, middle and tip relative to the head. Keep the central eye and speech readable.
2. Allow linked, mirrored and independent intervals per group. Give the artist control over delay, stiffness, damping, maximum travel and stop time. Keep a hand-keyed tip when supplied. A declared symmetry can explain a twin warning for that interval only.
3. Use the existing deterministic simulation or bake a finite run from a known rest state. Include pre-roll in the source digest and affected frame range. Recompute until the declared settle boundary after an edit. Avoid a pop when moving from linked motion to independent motion.
4. Repeat with a cuff stripe, a lock of hair and a swinging badge. Test a sudden reversal, an intentional hard stop and a static hold. Verify attachment at both large and small camera scales.

**Exit test.** The base remains attached, the tip finishes after the base where requested, and the last pose settles within the authored envelope. A cycle between drivers is rejected. The same seek gives the same result from either direction. Prefer the offset take if it reads equally well.

**Deliver.** Three synchronized takes, a reusable group control or recipe, an attachment report and a record of the simplest successful method.

## M89.1 · Motion skill trial

**Question.** Do better rigging and animation instructions reduce repeated corrections on new characters?

1. Freeze M86–89 tools. Rerun the unchanged skills on this build to separate engine gains from instruction gains.
2. Use pickup, light and heavy carries, walk and stop, reach and press, delayed secondary action and contact under a moving camera. Change the proportions, support motion and camera in separate families. Include an intentional hold.
3. Give SkillOpt only training trajectories. Request small edits with a stated failure and expected change. Reject task answers, private helpers and weakened checks. Compare rig alone, animate alone and both together under the same author budget.
4. Require new author sessions and independent blind review. Measure missed contacts, protected holds, time, repairs and visible regressions. Repeat across seeds. Report per-family outcomes and uncertainty. A mixed result keeps the incumbent and records the failure for M94.

**Exit test.** Reproduce the decision from frozen artifacts. A reverted candidate leaves the accepted skills byte-identical. Reserve the sealed test for M94. Prepare new independent cases if validation influenced an edit.

**Deliver.** Matched clips, score differences, accepted or rejected patches and a list of failures that need an engine change.

## M90 · Facial performance and dialogue

**Question.** Can we change the delivery of a line without rebuilding the listener's performance by hand?

**Revised priority.** Author a silent listening take first. Separate thought, eye lead, eyelid, jaw and speech cues. Audition three timings of a glance over the same audio. In *Silence*, moving a look six frames changed only three visible frames. Show the visible difference and the reason for the hidden keys before applying a change.

**Build on** `src/characters/face.ts`, `eyelids.ts`, `eye-drawings.ts`, `performance.ts`, `src/film/voice.ts`, `dialogue.ts` and the M48 replacement workflow. Keep current speech import and undo support.

1. Link eyes, brows, lids, head, jaw, mouth drawing and listening posture to separate cues. Use an actor's preferred pose and timing range as suggestions. Make a fixed stare or a late reaction possible. Show a missing drawing instead of substituting an unrelated expression.
2. Use a look target with bounds for each eye and view. Test the glasses, the raised hand and a full lid closure. During a blink, exclude the original globe and pupil where the closed drawing covers them. Check the rendered pixels at close scale.
3. Accept a local recorded take or a licensed synthetic take with transcript, speaker, language, timing source and usage notes. Keep model-specific phonemes outside the core. Map them to the cast's actual mouth drawings. Permit manual accents, closures and holds. Preserve readable mouth corners through a head turn.
4. Import a short and longer line from a dialogue fixture. Preview shifts to caption, breath, mouth, listener, camera, effects and cut. Show protected conflicts before applying. Keep dialogue reflections with the voice or regenerate them. Export a clean music and effects track.
5. Rehearse Junior's call and the hawker's answer. Record an English and Nigerian Pidgin test where suitable voices are available. Use a fluent reviewer for phrasing, stress and pronunciation. Leave this assessment open if unavailable. Make the animation test work with an ordinary WAV and hand-entered cues.

**Exit test.** Replacing and undoing a take restores the original edit. One visible mouth drawing owns each visible speaking frame in a discrete bank. No old voice leaks into the clean track. A full blink hides the iris. The listener's deliberate silence survives a new speaker take.

**Deliver.** A cue and reaction editor, a two-take dialogue scene, caption and stem exports and an explicit list of any manual phoneme corrections.

## M91 · Drawn transitions and exaggeration

**Question.** Can the artist push a fast turn farther without melting the face or breaking a grip?

**Revised priority.** Give artists a way to draw a replacement inside an interval, change the emphasis of one body part and compare that revision on the held contact frame. Test a head turn with crossed features, a sleeve with a changing silhouette and an interrupted gesture. Keep the last approved drawing during rebuild and undo.

**Build on** `src/characters/turn.ts`, `exposures.ts`, `inbetweens.ts`, `drawing-interval.ts`, `expressive.ts` and `src/illustration/surface.ts`.

1. Classify each interval as held, interpolated, articulated, replacement drawing or a short run of freely drawn frames. Protect the extremes, contact and first settled pose. Identify the last frame that can use the outgoing view and the first frame that needs the incoming view.
2. Test a three-quarter head turn during a spoken phrase. Replace the nose, far eye, cheek and mouth as occlusion order changes. Interpolate only matched contours. Request a breakdown drawing for incompatible shapes. Keep one stable neck connection and inspect the torso seam on every frame.
3. Let the artist audition restrained, intended and pushed versions of one recoil. Scale the shoulder, head and sleeve separately within that beat. Preserve gaze, grip, contact time, rigid edges and protected drawings. Make a smear a specific exposure with an explicit end frame.
4. Attach the stripe to the sleeve surface. Hide it in the fold and restore the same material coordinates when it reappears. Retime a neighboring action. Confirm the authored replacement frames survive regeneration.

**Exit test.** No double iris, extra mouth, broken neck, exposed seam or missing stripe at the critical frames. A mismatched silhouette stops automatic interpolation. The same study reads on ones and on twos, with exact impact frames preserved.

**Deliver.** A turn sheet, editable interval decisions, three intensity auditions, a close-up comparison and a regression for the earlier torso glitch.

## M91.1 · Deformers and joint construction

**Question.** Can a sleeve stay closed during a deep bend without building a separate fan of overlapping shapes for every arm?

**Build on** the press in M84, the interval tools from M91, `src/illustration/surface.ts`, `src/illustration/surface-mesh.ts` and the existing path rig. Keep the static drawing and its original IDs. Bind the deformation to the joint in local rest coordinates.

1. Mark the pivot, inner and outer edges, protected cuff and flexible influence region. Start with a two-segment elbow. Mirror it and transfer the construction to a knee with different proportions. Keep the rest contour exactly recoverable.
2. Expose inner compression, outer stretch, falloff and a volume guide. Use the artist's reference cross sections. Distinguish a perspective change from an unintended volume loss. Test a muscle or skin contour and a rigid guard on the same joint.
3. Drive one fold from the bend angle. Carry the stripe with the surface. Provide an occlusion order so the fold can hide and reveal part of the stripe. Check the outline, negative space, attachment edges and texture at speed.
4. Allow an artist to draw a corrective pose at a chosen angle. Blend it only in its authored range. Preserve explicit frame overrides when retiming. If topology changes, switch to a replacement drawing instead of forcing a blend.
5. Compare the original gap, the M84 wedge repair and the reusable construction. Keep the same contact chart and camera. Sweep both bend directions and test the deepest pose, near-straight pose, reversal and return to rest. Check the elbow at 464 and contact at 478.

**Exit test.** No background leaks through the declared joint region. The rigid cuff and contact points stay within their existing limits. No reversed contour, flipped triangle or orphaned stripe survives the bend. Seed a gap and a broken binding to verify failure detection. Compare setup time and manual corrections on the second limb. Keep the wedge recipe if the deformer gives no practical advantage.

**Deliver.** An editable joint binding, local corrective drawings, a pose sweep, before and after crops, a mirrored knee transfer and a documented comparison with M84. Keep the operations general enough for an original cast.

## M92 · Staging and continuity

**Question.** Does the viewer see the right thing at the right moment?

**Build on** `src/film/camera.ts`, `depth.ts`, `projection.ts`, `visual-review.ts`, `continuity` and `correction.ts`.

1. Declare a primary subject, allowed overlap, an optional secondary action, a reveal frame and protected landmarks. Review the final view at full resolution, 320 px wide and as a silhouette. Flag competing movement, unreadable text and occlusion as review prompts.
2. Use *Waterfront Property*. Check the wave at [237, 294), the change of costume at [359, 431), the listing at [668, 751) and the final stare at [947, 974). Detect an early reveal only when the offending art is visible. Switching a hidden drawing offscreen can be correct.
3. Compare the last frames before the cut with the first frames after it. Track gaze direction, prop ownership, screen direction, costume, light, wind and weather phase by scene. Mark intended reversals and time jumps. Allow different layer IDs when views share the same weather state.
4. Replay the snow disappearance from the earlier night sequence. Add a case where the snow layer exists but its opacity is zero. Distinguish an intentional sheltered view. Test a moving camera and foreground occluder before approving an automated repair.

**Exit test.** Catch the seeded hand-over-eye, pupil-behind-glasses, premature costume and missing-weather cases. Keep an intentional blink, covered view and offscreen costume change clear. A first-view question records when the audience understood the reveal.

**Deliver.** A shot strip with clickable findings, paired cut frames, visibility crops and a record of accepted exceptions.

## M93 · Editing and late revisions

**Question.** Can we revise a performance without reauthoring the entire film?

**Revised priority.** Audit the controls delivered from M85 onward. Preserve their saved inputs and link a trace sample to the corresponding drawing, timing key or constraint. Measure the time to diagnose, preview, repair and undo the same M84 defect. Report authoring time separately from render time.

**Build on** `scripts/shot-handoff.mts`, `src/film/revisions.ts`, `correction.ts`, `preview.ts` and `delivery`. Extend one existing browser workflow. Keep the same operations callable from the CLI for an agent.

1. Combine the shot strip, beat lanes, exposure sheet, voice waveform, motion paths and contact findings in one selected-shot view. Start with select, scrub, change, compare, apply and undo. Use the same validation for the CLI and browser.
2. Maintain a dependency map from source cue or drawing to generated keys, attachments, secondary motion, camera, soundtrack and rendered frames. Expand the recompute range to include adjacent cuts, pre-roll and settling. A shared drawing edit must list every affected shot. Offer a local copy when the artist wants one instance.
3. Run the deferred Phase 6 test. Delay an identified reaction in *The Sky That Answered* by six frames. Change a cuff stripe independently. If the shot has no editable stripe, create and lock a labeled control layer before both runs. Preserve the compass, snow and score. Report any drawing preparation separately.
4. Replace a spoken line in *Waterfront Property*. Compare a locked-cut take with a ripple edit that deliberately moves following shots. Refuse an impossible locked edit with the first conflicting cue. Check captions, room sound and the final horn.
5. Save each change with a parent digest, old and new ranges and reason. Simulate a stale edit, interrupted write and invalid binding. Restore the previous accepted version without losing the working draft. Reject stale review approvals.

**Exit test.** A fresh full rebuild matches the incremental result. Unaffected frames and audio regions match their controls. For a ripple edit, compare by shot identity and local frame. Undo restores the previous project content. Measure cold build, warm preview, rebuilt frames, manual actions and package size against M84.

**Deliver.** A combined shot inspector, command equivalents, two revision receipts, a verified offline reopen and a timing comparison on the same machine.

## M94 · Skills and independent rehearsal

**Question.** Can a fresh session produce the intended acting from a brief and the public tools?

**Revised priority.** Teach a repeatable review loop. State the intent, block the extremes, inspect the final image, identify the smallest failing interval, repair one cause and replay the surrounding frames. Give the session an incorrect automatic warning and a visible defect with perfect numerical contact. Require an explanation for each decision and evidence of the corrected image.

### Final SkillOpt pass

Refresh the benchmark for facial motion, deformation, staging and revisions. Freeze the M93 engine. Run each skill alone against its unchanged control, then compare the four-skill workflow with the previous bundle. Record where a drawing or rig change transfers work to another skill. Use new families for validation. Lock the selected bundle and the decision rules before a single independent sealed evaluation. If the bundle fails, restore the incumbent and retire the exposed cases. Do not tune against the pilot or its assets.

### Independent rehearsal

1. Update `svg-agent-draw` for pose sheets, missing views, contour checks, grip construction and high-speed replacement art.
2. Update `svg-agent-rig` for stable landmark IDs, pivots, moving supports, mirrored limbs, load guides and visibility ownership.
3. Update `svg-agent-animate` for thought beats, stepped blocking, path spacing, reaction holds, secondary motion, protected intervals and frame-level diagnosis.
4. Update `svg-agent-direct` for voice replacement, attention, cut reviews, late edits, blind comparisons and delivery. Version the four skills together. Verify the wrappers against the checkout and the installed copies in an isolated test setup.
5. Give a fresh session a new eight-second brief. A tailor catches a falling spool, hides it behind a measuring tape and answers a customer. Supply the artwork and one line. Withhold the implementation notes and pilot assets. Request a second take that delays the glance by four frames and changes one sleeve detail.

**Exit test.** The session can discover the commands, deliver editable source, show a stepped preview, repair one planted defect and reopen the film offline. Record time, failed commands, private scripts and manual workarounds. Rehearse again if an undocumented tool is essential. Keep subject-specific drawing choices out of the general skills.

**Deliver.** Four aligned skills, example inputs, a version check, a rehearsal recording and a list of residual friction. Complete this before the pilot.

## M94.1 · Skill reliability and benchmark corrections

**Question.** Can an author see the same limits that the renderer enforces? Can a custodian detect a bad landmark before releasing a case?

1. Publish one versioned contract for single-role and ensemble work. Check camera range, channel order, frame bounds, layer IDs and landmark ownership.
2. Reject defective supplied paint before issuing a ticket. Check replacement drawings after authoring. Preserve the final measured contact tolerance and reverse seek.
3. Allow a read-only draft check. Bind the first sealed submission even when it fails. Keep the published M94 outcome reproducible.
4. Require a visible gain. Ignore a speed-only advantage and reject identical frames. Give fresh directing and ensemble scenes to separate authors and inspect the anonymous sequences independently.

**Exit test.** Bad fixtures leave no open ticket. The checker diagnoses an invalid zoom and an exposed landmark. The fresh cases replay with all required contacts and consistent frames in both directions. Record limits of the visual reading. Retire both public cases from future selection.

## M95 · Original pilot

**Working title — Exact Change.** A Lagos conductor gets an interdimensional passenger who insists on exact change. The conductor feeds a tiny coin into a fare machine. It drops a parcel so heavy that the whole danfo tilts. Inside is the same coin, neatly wrapped. The conductor looks up. “You get smaller one?”

Use original designs. Keep the dialogue economical. Let a physical gag carry the middle of the film. This tests restrained cutout acting and more complex articulated animation in the same production. The story, cast and duration are proposals.

### Proposed animatic

| Frames at 24 fps | Duration | Action and proof |
| --- | --- | --- |
| [0, 144) | 6 s | Establish the danfo at a rainy stop. Set the street axis, rain and interior light. |
| [144, 336) | 8 s | The passenger unfolds. Keep the reveal symmetrical, then stagger each arm's settle. |
| [336, 504) | 7 s | A coin changes hands. Show the thumb, the inward grip and a clean ownership transfer. |
| [504, 696) | 8 s | The conductor turns at a beep, presses a switch and braces. Keep the face readable. |
| [696, 936) | 10 s | The parcel drops. The conductor catches it, shifts weight and recovers. The sleeve folds and the vehicle reacts. |
| [936, 1128) | 8 s | A closer view reveals the original coin. Preserve rain, prop scale and eyelines across the cut. |
| [1128, 1320) | 8 s | Hold the stare. Deliver the last line. Let the passenger react late. |
| [1320, 1440) | 5 s | The bus settles. Hold for the laugh and play the end sting. |

### Production order

1. Lock the premise, rough dialogue and shot sizes. Build a timed board with scratch audio. Test the gag muted. Rewrite it if viewers need the explanation.
2. Approve three short proofs before final rendering. Use the handoff, the loaded catch and the speaking turn. Inspect the closest crop and the widest silhouette. Lock the model sheet, rain state, light direction and route markings.
3. Complete the character blocking, spacing and drawn breakdowns. Add secondary action after the main action reads. Record or import approved voices. Keep clean stems, captions, attribution and a silent picture master.
4. Render 1,440 frames at 1920 × 1080 and 24 fps. Verify a 60-second stereo mix at 48 kHz, or 2,880,000 samples per channel before encoding. Check frame order, seek parity, audio sync, captions, offline playback and missing dependencies.
5. Request a later reaction and a new sleeve stripe after picture lock. Apply both through M93. Compare the new cut, restore the approved version and log the cost. Rate the performance separately from the render.

**Exit test.** A viewer can follow the exchange, the unexpected weight and the delayed reaction. Record what confused them. No unexplained contact loss, duplicate feature, disappearing weather or voice leak remains. Keep the artistic verdict open if independent review is missing.

**Deliver.** An MP4 with optional captions, poster, editable shots and film, clean audio stems, offline player, source and use notes, comparison cut, revision report and unresolved issues. Keep large renders outside the repository.

## Verification and release

### Proposed checkpoints

| Checkpoint | Decision | If the evidence is weak |
| --- | --- | --- |
| M84 | Which failures repeat under controlled retakes? | Correct direction or missing art first. Drop unnecessary engine work. |
| M85.1 | Can we trace each take to its skill and reproduce rejection? | Block promotion and repair the evidence. |
| M86 | Can the report explain movement and intentional stillness? | Repair clock conversion and landmark ownership before adding path controls. |
| M89 | Do contact, weight and overlap survive a second rig? | Keep the proven recipe. Isolate the failing interval and simplify the solver. |
| M89.1 | Do the revised skills help on unfamiliar motion? | Restore the previous pair and log regressions. |
| M91.1 | Does the joint stay closed on two different limbs? | Keep the approved manual repair and isolate the failing bend. |
| M92 | Can an audience read the performance in the final image? | Revise the staging or draw a missing view before adding motion. |
| M94 | Can an independent session perform the edit? | Fix the workflow and replay the rehearsal before starting the film. |
| M94.1 | Can we distinguish a bad fixture from an invalid submission? | Correct the contract and use fresh cases. Keep the published M94 result. |
| M95 | Did the new controls improve the film and reduce rework? | Keep the accepted cut. Report the failed comparison and cost. |

### Test and commit routine

Use one reviewable commit per accepted milestone. Keep the existing working changes out of those commits. Include the problem fixture, public entry point, docs, tests, evidence summary and known limitations. A no-code result can ship as a tested recipe. No milestone requires a global schema migration.

Run the relevant existing suites first. These are checkout commands. Use new tests as each milestone lands.

```sh
npm run typecheck
npm test -- test/trace.test.ts
npx playwright test e2e/trace.spec.ts
npm test -- test/motion-principles.test.ts test/motion-evidence.test.ts test/film-review.test.ts
npm test -- test/body.test.ts test/acting.test.ts test/dynamics.test.ts test/grip-study.test.ts
npm test -- test/dialogue.test.ts test/eye-drawings.test.ts test/turn.test.ts test/inbetweens.test.ts
npm test -- test/continuity.test.ts test/correction.test.ts test/visual-review.test.ts test/shot-handoff.test.ts
```

At each checkpoint, add a regression for the newly observed failure and a legitimate exception. Run the relevant browser tests against the real player. Run the full unit suite and production delivery checks before the pilot. Log skipped checks and the reason. Check for a clean restore after undo.

### What to keep out of scope

- A new renderer, a general physics engine, a full 3D character system or a hosted voice service.
- More fixed face and hair presets as a substitute for drawing control.
- Mandatory motion on every beat, automatic “appeal” scores or a rule that every path must curve.
- A full episode before the short passes the edit and performance trials.

### Working material

Use [the M84 report](M84-PERFORMANCE.md) and [trial inventory](../examples/performance/phase-7/inventory.json) to reproduce the fixtures. The earlier animation audit used [Alan Becker’s twelve principles](https://youtu.be/uDqjIdI4bF4) to organize the exercises. The four Studio archives are external production inputs. The compact fixture and parcel study run locally without them.
