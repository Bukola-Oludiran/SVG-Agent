# SVG-Agent Phase 9 · From image to performance

**Draft for review · M97–M105 · 16 December 2026**

Can another author take a picture, turn it into a character, direct a performance, and change one beat without redrawing the character or changing how we make Spin Cycle?

**Decision.** Build an optional skill called `svg-agent-image-to-rig`. It owns image intake, tracing, part separation, repair and preparation for animation. It works in a separate project. An approved asset leaves the skill as standard SVG-Agent files. The existing production skills can then work from those files with the new skill absent.

**First animation.** A two-second animated logo for Poorly Supervised TV. The mascot glances up. The flame flares and the antenna tips bounce a beat later. The mascot blinks once, then smirks. The viewer must be able to read the joke with the sound off. Keep this clip separate from every episode.

## 01 / Protect the series

Start the new workflow only with an explicit `$svg-agent-image-to-rig` request. Keep the production route intact. A request to make another episode, revise a prop, change a voice or retime acting continues through the established script, drawing, rigging, animation and direction workflow. No image request, tracing pass or asset substitution belongs in that route by default.

| Request | Expected behavior |
| --- | --- |
| “Make Spin Cycle Episode 11.” | Use the current series assets, cast and production process. Make zero calls to the new workflow. |
| “Fix the fitted sheet” or “Improve Gloria’s arm.” | Edit the native source in a revision. Keep the original and the release master intact. |
| “Here’s a PNG for reference. Make Jo look surprised.” | Treat it as reference. The presence of a PNG does not select tracing. |
| “`$svg-agent-image-to-rig` Turn this mascot PNG into a rig using VTracer.” | Start a separate image project using the supplied file. Skip generation. |
| “`$svg-agent-image-to-rig` Generate a new cartoon lamp and prepare it for animation.” | Use the new workflow in a new project. Save one approved design before cutting it into parts. |
| “`$svg-agent-image-to-rig` Try this process on Cal.” | Create a study from a read-only copy. No replacement, episode rebuild or publishing. |
| “Use the approved lamp in an episode.” | Import the specified asset revision into a new episode draft through standard SVG files. Keep the series library unchanged. |

**Enforce separation in code.** Keep the new package outside the production skill bundle. Install it separately in an isolated skills directory during development. Give it a narrow description that requires a request for image-based vector or rig creation. A broad “make animation” request stays with the existing skills. Make the execution helper require a new workspace and an explicit image job. A mistaken skill selection alone cannot start generation or modify an existing project. Do not grant the generation helper write access to production folders.

- Use a separate output root such as `work/image-to-rig/<job>/<revision>/`. Create each revision exclusively. Resolve parent paths, reject links and path traversal, and refuse writes to source folders, series roots, current releases or any existing revision. Never select a production asset by matching its name.
- Keep generated inputs, caches, credentials, models, trace settings and logs outside Spin Cycle. Never send episode frames, voice recordings or private design sheets to a provider as an implicit reference. Store no credentials in a job.
- Keep all five existing skills, the four-skill release checker, current CLI defaults, engine defaults, palettes, project readers and episode builders unchanged. No global installation hook. No new dependencies on the normal startup path.
- A promotion creates a versioned asset package and a visual comparison. Adoption in a series requires a separate, explicit decision naming the revision and destination. Roll back by choosing the previous asset package. Removing the new skill must leave every accepted project playable and editable.

## 02 / What the prototype proved

The current checkout is on `motion-studio` at `1964766` with local changes. The M96 checker in `scripts/rehearsal/skills.mjs` reports no drift for draw, rig, animate and direct. The script skill matches its installed copy separately. Record the actual file contents before work begins. The commit alone cannot reproduce the local production checkout.

The Poorly Supervised TV test used the **1,254 × 1,254 avatar** as one opaque part. These are existing measurements from the local VTracer run. The simplification settings are examples for this image.

| Minimum region setting | Paths | Path commands | SVG bytes | Mean RGB error out of 255 |
| --- | ---: | ---: | ---: | ---: |
| 6 | 2,507 | 25,666 | 864,508 | 2.03 |
| 64 | 555 | 10,324 | 365,428 | 2.15 |
| 225 | 151 | 5,057 | 185,661 | 2.15 |

The 151-path version removes about 94% of the paths. The overall color error barely changes. The broad turquoise background also makes that score forgiving. A missing pupil could still pass. Test the face, outline, flame and controls individually.

`SvgAgent.vectorize` in `src/engine.ts` accepts named RGBA parts and draw order. Select `engine: 'vtracer'` for the Node backend. `src/vectorize/vtracer.ts` uses the installed `@neplex/vectorizer` 0.1.0. `src/vectorize/vectorize.ts` assigns one group per supplied part and fits curves. The browser example in `web/vectorize.ts` uses the reference tracer. The current trace groups reflect input names. We still need to identify actual parts, restore what they cover and design their movement.

**Critical experiment.** Compare a whole-image trace with a trace of individually masked parts and a third version with hand-authored moving features. Use the same source, camera and test poses. Pick the simplest version that survives editing and motion. Record the time required to repair each version.

## 03 / Skill and file design

Use a new, separately released folder such as `optional-skills/svg-agent-image-to-rig/`. Keep the engine as a dependency of the new tools. The engine and the existing skills must have no dependency on the new package. All command names below are proposed.

| Proposed location | Responsibility |
| --- | --- |
| `SKILL.md` | Short routing rules, required inputs, decision tree, stopping points, artifact locations and handoff. |
| `agents/openai.yaml` | Separate UI entry. Set `policy.allow_implicit_invocation` to `false`. Test explicit invocation and default exclusion. |
| `references/` | Split guidance by intake, tracing, part repair, motion review and release. Load relevant sections only. |
| `scripts/image-rig.sh` | Resolve the selected checkout. Check skill version, compatibility and optional native dependencies. Run local commands in a new workspace. |
| `scripts/image-rig/` in the repository | Node adapters, schema validation, command implementations and tests that import existing public engine functions. |
| `examples/image-rig/` and `test/image-rig/` | Small redistributable test cases, scripted failures and expected reports. Keep production material in local fixtures. |

**Skill description draft.** “Convert an existing or newly generated raster design into editable SVG parts or a character rig when the user requests image-based asset creation. Ordinary drawing, episode production, animation revisions and visual references alone stay in their current workflow.”

**Proposed entry points.** Use `$svg-agent-image-to-rig` with a brief or an existing image. The helper provides `doctor`, `init`, `ingest`, `trace`, `parts`, `repair`, `bind`, `prove` and `export`. Each command accepts a job path, reads versioned inputs and returns a machine-readable report with emitted files, warnings, failure reasons and the next valid action. A failed job can resume from the last successful stage.

**Generation boundary.** The host agent creates images and saves local files. The engine accepts files. The skill does not assume a particular image API, expose the host tool to the web app or require an API key to rebuild a saved job. Record the prompt and reference identifiers when available. Cache the selected pixels. Replaying a prompt cannot guarantee the same picture. If an image is already suitable, skip generation. Keep each generated candidate separate and never use repeated generation to repair a failed rig test.

**Three supported outcomes.** A static background can stop after trace review. A rigid prop can stop after group and pivot checks. A speaking or deforming character must pass hidden-surface, expression and pose checks. For a scene with intricate shading, keep the artwork as reference and redraw selected shapes when tracing would add more work. Never pass a flattened bitmap off as vector artwork.

### Job records and handoff

| Artifact | Minimum contents |
| --- | --- |
| `job.json` | Schema version, project ID, revision, parent, mode, intended use, source hash, engine and skill versions, current stage, allowed output root. |
| `inputs/` | Original PNG, source manifest, selected reference, dimensions, color space, alpha treatment, generation settings if available and local-use restrictions. |
| `parts.json` and `masks/` | Stable part ID, parent, paint order, source rectangle, canvas offset, mask, pivot, permitted movement, protected features, confidence and review state. |
| `traces/` and `repairs/` | Per-part settings, raw output, cleaned curves, explicit fixes, inferred hidden art, dependencies and hashes. Keep original, candidate and approved art distinct. |
| `proof/` | Source comparison, per-part measurements, silhouette, numbered frames, contact and visibility checks, performance, manual corrections, costs and unresolved limits. |
| `export/<asset>/<version>/` | Standard SVG, named controls, pivot map, preview, source hash, asset manifest and revision notes. For a shot, also supply the standard shot folder and verified Film v1 package. |

**Coordinate rule.** Store all masks and anchors in source pixels with origin at the top left. Place cutouts on the same full-size transparent canvas before tracing, or restore their true offsets with a tested transform. The current converter centers each input in a square. Store the transform into the final viewBox and its inverse. Test a tall character, a wide prop and an off-center pupil. Reject a shifted or mirrored landmark before rigging.

**Revision rule.** Cache keys include the source bytes, masks, part relationships, settings and relevant tool versions. A local eye repair invalidates its dependent drawings and proofs. It must preserve the approved shell, antennae and timing. A timing-only change bypasses generation and tracing entirely.

## 04 / Milestones

### M97 · Separate skill and image intake

**Question.** Can we use the new workflow without changing how an episode starts?

1. Capture the current skill hashes, wrapper versions, dependency lock and selected episode checks. Preserve pre-existing local edits. Add a test that compares production entry points with the new skill absent, present and removed.
2. Create the optional skill with a separate version check. Verify that the host excludes it by default. If a host lacks this control, keep the skill in a separate profile. Validate its metadata with the skill creator’s `quick_validate.py`. Exercise the routing table with a recording stub for all provider calls.
3. Implement import of an existing PNG first. For a new design, let the authoring agent call its available image-generation tool and save the result as a local input. The Node CLI must also work in a session without that tool.
4. Record the accepted image, reference crop and palette. Use a plain background or alpha, clear separation between limbs and readable silhouettes. Use the approved image for future passes. Set a generation budget per job. Stop on failure or exhausted budget and preserve partial work.

**Exit test.** Import the existing mascot without a network call. Run one new-design job in isolation when generation is available. An interrupted job resumes from the saved image. An ordinary episode request produces no image job. Attempted writes into the series folder fail before the write. Removing the skill leaves current checks unchanged.

**Deliver.** Skill draft, preflight, versioned job schema, provider stub, local import, isolated generation example, protection tests and baseline report.

### M98 · Tracing and visual comparison

**Depends on M97.** Build a repeatable still-image workflow before introducing moving parts.

1. Reproduce the three mascot traces. Save parameters, raw paths, fitted curves, render time, bytes and image differences. Record the actual backend. If the native module is unavailable, explain the failure and offer an explicitly labeled reference-tracer run.
2. Compare the full image, masked foreground, eye details, narrow antennae, dial lines and flame tip. Inspect transparent edges against light and dark backgrounds. Test holes, thin lines, gradients and tiny disconnected islands.
3. Add a local comparison viewer with wipe, zoom, silhouette and part inspection. Start from the current comparison experiment. Give the author a choice between retaining the original curve, simplifying it or redrawing it.
4. Apply reductions by part. Keep protected details even when their area falls below a global cleanup setting. Preserve color order and negative space. Show what each cleanup removed.

**Exit test.** On the pinned environment, repeated runs produce identical canonical geometry. Report version differences on other systems. The mascot keeps both pupils, the smirk, both dial marks and both antenna tips at 64 and 256 pixels. A deliberately damaged eye fails review even when mean full-image error remains low. Export a usable static SVG.

**Deliver.** Trace command, comparison viewer, static asset export and regression fixtures. This is the first independently useful release.

### M99 · Separate the parts that need to move

**Depends on M98.** Use the intended performance to decide where to divide the drawing.

1. Start with editable vector masks and a part manifest. An editor can initially be a script plus a visual overlay. Accept authored polygons, alpha masks and full-canvas cutouts. Add assisted mask proposals behind the same interface. Keep uncertain assignments visible for correction. Track the time spent fixing them.
2. Separate the TV into background, cast shadow, case, screen, two eye whites, two pupils, two lids, mouth, knobs, antennae, flame and ember. Group detail that only moves together. Assign stable IDs before tracing.
3. Trace each part in registered coordinates. Validate hierarchy, mask coverage, paint order and intended overlaps. Compare the reassembled rest pose with both the original image and the whole-image trace.
4. Test touching parts of the same color and overlapping outlines. Give each shared ink edge one owner. Provide a merge, split and reorder operation that preserves unaffected IDs.

**Exit test.** Hide each pupil, move one antenna and recolor one knob independently. Only the requested part changes. No duplicate outline or doubled pupil remains. Show masks, exploded view, reconstructed rest pose and the intervention log.

**Deliver.** Mask import and correction tools, manifest, segmented mascot and the rest-pose portion of the three-way comparison. Complete its motion portion in M101. If assisted separation fails, the manual workflow remains usable.

### M100 · Restore hidden artwork

**Depends on M99.** A single image shows only one pose. Mark every reconstructed region as inferred until the artist accepts it.

1. Sweep each moving part through its intended range. Compute the areas revealed behind the lids, mouth, knobs, antenna bases and flame. Save an overlay for each gap.
2. Restore simple surfaces with native fills and Bézier curves. Extend hidden joint surfaces under their neighbors. For complex regions, use a separate masked repair candidate only if the job permits it. Preserve the rest of the accepted design.
3. Rebuild the screen under both eyes. Clip pupils to each eye opening. Use an occluding lid and a closed seam. Keep the eye globe shape stable. Replace the complete drawing when a pose changes which edge is in front.
4. For a second fixture, use an original character with a turning head and a sleeve. Repeat the neck, nose, cuff and hand coverage checks from Phase 7A. Add a visual check for a second elbow even when all pivots match.

**Exit test.** A closed blink exposes zero pupil or eye-white pixels inside the closed-eye test region. The flame can disappear without leaving its painted silhouette. The screen, shell and joint overlaps hold at extremes and intermediate poses. Each repair has a reversible patch and a protected-region comparison.

**Deliver.** Coverage report, reconstructed vector layers, repair history and failure samples. Restrict the allowed pose range if hidden art cannot be inferred reliably.

### M101 · Produce an animation-ready asset

**Depends on M100.** This is the first decision about whether the workflow is useful for production animation.

1. Assemble a stable group hierarchy. Keep the case rigid, give each antenna its own base pivot, clip the eyes and keep the flame root attached to the case. Use native replacement drawings for blinks and the smirk. Use deforming paths only where a rigid control fails the pose test.
2. Generate a control sheet with neutral and extreme poses. Check IDs, missing targets, inherited transforms, shared pivots and paint order. Measure the attachment at the visible artwork as well as the pivot.
3. Export to the existing contract in `docs/SHOT-HANDOFF.md`. Write `brief.md`, `source/shot.json`, `source/art.svg` and `source/motion.json`. Add `source/exposures.json` and `source/events.json` where needed. Keep generator inputs and job metadata outside runtime files.
4. In a clean environment without the new skill, inspect the SVG with the existing rig wrapper. Run `film.sh shot build source original` and `film.sh validate original/film.json`. Render, reopen and revise a single control.

**Exit test.** Produce a **48-frame ident at 24 fps**. Start still, glance up, flare, blink and smirk. Compare the full-size clip and a small circular crop. Move the blink four frames later using only the exposure timing. Compare unrelated movement and camera samples at every frame. No new generation or trace may occur.

**Proposed acting test.** Hold the neutral drawing on frames 0–7. Send the pupils up on 8–12. Let the fire flare on 13–20 and the antennae follow on 15–25. Close both eyes on 21–22 and reopen by 25. Settle into the smirk on 26–37. Hold the expression through 47 while the fire continues. For the edit, shift the full blink from frames 19–25 to 23–29. The other tracks stay fixed.

**Deliver.** Editable mascot v1, two-second MP4, playback page, pose sheet and timing revision. If the performance fails, repair the relevant part before expanding the workflow.

### M102 · Expressions, views and contact poses

**Depends on M101.** Test the skills on a second original character with more demanding anatomy.

1. Freeze a design sheet with palette, proportions and landmarks. Derive front, three-quarter and side views from the same selected design. Keep discrepancies visible for review. Never assume a fresh generation preserves identity.
2. Create gaze, half-closed, closed, speech and reaction drawings. Define which poses can interpolate and which require an authored breakdown or discrete swap. Plan the nose crossing and jaw silhouette explicitly.
3. Add an empty hand, an inward grip and a release around a handled prop. Match visible finger placement to the camera. Check hand size, forearm continuity, sleeve contact and support at pickup and release.
4. Use one performance clock across a wide and close view. Reuse an existing local audio cue or a silent timing chart. Keep recording services outside this skill.

**Exit test.** Deliver a six-second acting study with a glance, turn, blink and handoff. Retime the turn and substitute a grip. The face remains recognizable and the prop stays attached. Review adjacent frames at every swap and the full shot at normal speed.

**Deliver.** View and expression library, editable shot, grip proof and list of features that required redraws.

### M103 · Consistency, revisions and regression testing

**Depends on M101–M102.** Turn the tests started in M97 into a repeatable release check.

1. Give each approved version a content hash, stable landmark map, pose limits and asset dependencies. Reuse it in three shots with different framing and light. Check the neutral drawing independently of lighting.
2. Run four edits from the same version. Change one color, delay one blink, replace one hand, then revise a hidden surface. Record which inputs were read and which outputs changed. Test rollback from each revision.
3. Measure full-frame error, protected-region differences, silhouette drift, gaps, duplicate ink, jitter and isolated one-frame changes. Compare forward playback with reverse seeks. Report player startup, dropped frames, file size, peak memory and render time separately.
4. Compare the optional skill absent, installed in its isolated test profile, and removed. Run the Spin Cycle protection matrix below. Save diagnostics for mismatches. Do not refresh a reference image automatically.

**Exit test.** All declared revisions are local and reversible. Unchanged assets, episode files and production skills retain their original hashes. No new or unexplained failures. A faulty build that attempts a production write, erases an eye or changes a cut must fail its corresponding test.

**Deliver.** Regression runner, version comparison and signed-off exception list. A failed isolation check blocks distribution of the new skill.

### M104 · Test and refine the separate skill

**Depends on M103.** The skill begins in M97. This milestone tests whether another model can use it without the development conversation.

1. Keep the top-level skill short. Move trace tuning, masked repairs and performance examples into linked references. Document when to stop at a static asset, redraw a part or continue into the native animation tools.
2. Prepare matched tasks with the same reference, duration, target poses and revision. Compare native drawing, whole-image tracing and the proposed workflow. Freeze the assessment criteria before showing the results.
3. Use independent authors and blind reviewers if authorized for the trial. Keep the mascot as development material. Reserve an unseen character and a prop for transfer tests. Give authors only the installed instructions, brief and approved input. Include an ordinary Spin Cycle request in a sandbox with read-only fixtures.
4. Report completion, identity, natural movement, edit accuracy, author time, manual redraws, retries, generator calls and measured cost. Include unsuccessful attempts. Separate model authorship, tracing quality and viewer preference in the report.

**Exit test.** Two fresh authors can export a standard asset and complete a local revision without coaching. Every ordinary production request stays on the original route. For each asset class, recommend the optional skill only where it improves visual quality at a comparable effort or reduces effort at comparable quality. If results are mixed, keep the recommendation narrow. Report missing trials as pending.

**Proposed scoring.** Use a five-point scale. A 1 means the design or action breaks, a 3 means understandable with visible corrections needed, and a 5 means ready for the intended style. Require at least 4 for identity, motion readability and edit accuracy, with no critical defect. For a time-saving claim, target a 20% reduction in median active author time against the native workflow with no lower median quality. For a quality claim, target a one-point improvement with time within 10%. Set these targets before testing. Show individual results, including blocked runs, and treat small trials as evidence for the tested subjects only.

**Deliver.** Standalone skill release candidate, usage examples, behavioral test report and a compatibility table. No edits to the existing production skill descriptions.

### M105 · Prove it in an original short

**Depends on M104.** Produce a separate Poorly Supervised TV short, **20–30 seconds at 24 fps**, with an original cast and setting. Keep the ident available as a separate render.

1. Plan a visual joke with three to five shots, a wide setup, close reaction, occlusion, prop contact and a clear payoff. Block the timing before spending time on full artwork.
2. Use the new skill for the character and a prop. Record which parts came from traces, which were repaired, and which were drawn natively. Reuse approved assets across shots. Use the existing directing and animation tools for the performance.
3. Export a 1080p MP4, editable Film v1 package, source art, shot proofs and a production log. Make a late note that moves the payoff four frames and changes one prop color. Keep all other approved beats intact.
4. Test offline with the image tool unavailable. Watch without sound. Have an independent viewer describe the action and joke when authorized. Compare time and intervention counts against the matched M104 tasks.

**Exit test.** The character keeps its identity across cuts. The contact, reaction and payoff read clearly. The late edit requires no regeneration. Playback and all production protection checks pass. Publish an internal recommendation by asset type. Any future use in Spin Cycle remains a separate decision.

## 05 / Production protection matrix

Collect the baseline before changing any files. Use copies in a new scratch directory for rerenders. Preserve the recorded originals. A missing local production fixture is an untested check. Public CI uses small original stand-ins and never downloads private episode files.

| Control | What to compare | Failure condition |
| --- | --- | --- |
| Existing skills | M96 bundle hash, script skill files and executable bits, both checkout and installed copies | Any unplanned change, version requirement or new workflow call |
| Ordinary work | Old and new launch environments with image tools unavailable and provider calls recorded | New dependency, network call, trace, changed skill route or file outside the job |
| E01 · Missing Persons | 720 frames, Cal and Len, puppet reveal, dialogue timing, audio and captions | A changed cue, drawing, cut or voice source |
| E03 · Fitted, revised | 720 frames, 127 drape drawings, both grips, tuck and frame 471 spring | New fabric gap, detached corner, changed drawing count or spring time |
| E04 · The Count, revised | 720 frames, Gloria's resting arm and lifted poses | Changed reach, cuff height at frames 37–77, sleeve continuity at 355–396 or fingers at 475–478 |
| E10 · Three | 1,296 frames, Beverly's return, office layers, puppet reveal, audio and captions | New seek discrepancy, changed timing, duplicated eye or altered reveal |
| Released work | Hash all existing Spin Cycle exports, season compilation and selected source files before and after | Any write to a protected location, even if playback still succeeds |
| Recovery | Remove the optional package and rebuild a standard exported shot | An unavailable control, missing artwork, provider dependency or changed motion |

**Comparison method.** First compare protected bytes in place. Then rerender selected scenes under the same browser, fonts and engine. Compare canonical project data, decoded frame timing, reference PNGs and audio samples. Across different environments, document raster differences and reproduce in a pinned environment before declaring a regression. Never rely on a single global similarity score.

**Local evidence.** The accompanying planning snapshot, `SVG-Agent-Phase-9-Baseline.json`, records hashes for 151 files plus the installed skill checks. It is a local review aid. Do not commit it to the public repository. At M97, inventory new files separately and explain any difference since planning before using a new baseline. Record the current engine tree, local changes, tool versions and lockfile as well.

**Known baseline.** Episode 10 recorded one reverse-seek raster difference at frame 24 out of 170 checks. Its forward image and visible SVG geometry were verified. Preserve that exact record. A different frame, a new drawing or a changed discrepancy requires investigation. The other three selected episodes recorded no reverse-seek exceptions. These are prior production results. This draft does not claim a new rerender.

## 06 / Execution order and decision points

| Release | Scope | Decision |
| --- | --- | --- |
| M97–M98 | Isolated intake and stills | Stop here for backgrounds, logos and reference art if motion adds no value. |
| M99–M101 | Editable parts and the mascot ident | Continue to acting only if the existing tools can reopen and revise it independently. |
| M102–M104 | Character performance and independent trials | Limit distribution to the kinds of work that pass the comparison. |
| M105 | Standalone short | Decide whether the workflow merits wider use. Retain the original production path. |

**Start with M97.** Save a fresh baseline, prove the negative routing cases, then import the existing avatar without spending generation credits. Make the first commit about isolation and intake. Keep each later milestone reviewable with its own evidence, remaining limitations and rollback instructions. Keep local footage, account data, generated caches and trial answers out of the repository.

**What stays out of scope.** No automatic conversion of previous episodes. No retracing every frame. No requirement for new voice services. No replacement of the production renderer or the existing project format. A full automatic character decomposition system remains an experiment until it outperforms the assisted workflow.
