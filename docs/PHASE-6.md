# SVG-Agent Phase 6

**Professional illustration and animation · M73–M84**

Implementation draft · 15 December 2026 · `motion-studio` · M72 baseline `86d3935`

## What we want to prove

Can an agent draw an original portrait as compelling as *Solar Tide*, animate a difficult turn and revise one detail without damaging the performance?

Start with the places where *Nova* lost clarity. In the M71 review, the face read at thumbnail size. Seven other views needed revision. More strands did little to explain which lock crossed the cheek. A strip of bright trim did little to explain the shape of a sleeve. The first decisions are where to put a dark gap, where to lose an edge and which surface faces the light.

**Keep the artist in control.** Use existing character components for blocking, guides and recurring cast assets. Let the artist replace any visible contour, stroke or performance drawing. Prioritize operations that transfer to different subjects. Keep useful hand-authored work in the source.

**Use one recurring production test.** A signal keeper hears a failing beacon, turns into the wind and adjusts a brass dial with a gloved hand. A lock of hair crosses one eye. A striped sleeve folds around the wrist. Snow continues across the cut. This gives the drawing, motion and continuity tools a common test. The story and running time below are proposals.

### Delivery order

| Milestone | Needs | Visible evidence |
| --- | --- | --- |
| M73 · Brush engine | M58, M72 | Three distinct marks from the same gesture |
| M74 · Shape editing | M72, M73 | A cleaner silhouette with fewer manual point edits |
| M75 · Shading and materials | M64, M69, M73–M74 | Skin, brass and cloth read under one light |
| M76 · Perspective guides | M49.1, M52–M53, M74 | A convincing grip from three camera angles |
| M77 · Layers and revisions | M73–M76 | One scoped edit survives save, reopen and undo |
| M78 · Moving surfaces | M70, M72, M75–M77 | A stripe disappears into a fold and returns intact |
| M79 · Drawing exposures | M51, M77–M78 | A hand-drawn blink and turn with deliberate holds |
| M80 · Inbetweens | M39, M51, M78–M79 | A readable turn with no doubled facial features |
| M81 · Visual correction | M42, M57, M71, M77–M80 | A local fix with evidence that the rest stayed intact |
| M82 · Skills and rehearsal | M73–M81 | A fresh agent completes a new brief and a revision |
| M83 · Portrait benchmark | M71, M82 | A new portrait assessed against all eight criteria |
| M84 · Original short | M44, M54–M56, M83 | A finished sequence and a successful late change |

Work in milestone order. M75 and M76 can use the same approved M74 contours. The layer design starts with stable IDs in M73. M77 delivers the full edit workflow. Run a small visual trial after every milestone. Reserve the final portrait brief for M83.

## Engineering and review rules

### Keep one editable source

- **Drawing.** Extend MoonXML and the typed document together in `src/ir/types.ts`, `schema.ts` and `xml.ts`. Validate new fields before expansion. Keep pressure curves, handles, clips and authored IDs in the source. Preserve the current output of documents that omit new fields.
- **Compilation.** Use `src/illustration/design.ts` and `src/compile/resolve.ts`. Resolve the pose, expand the marks, deform them with the reference surface, apply masks and emit SVG. Give each generated element a stable link to its authored owner. Treat generated paths as disposable.
- **Motion.** Keep the illustration timeline for drawing parameters. Store exposure and correction plans beside the drawing. Compile approved changes into existing Studio or Film assets and tracks. Use integer frame numbers in an exposure plan. Convert once at the timeline boundary.
- **Coordinates.** Keep positive Y up in drawing space and positive Y down in the SVG view box. Provide named conversions at the projection and preview boundaries. Test mirrored parents and nonuniform scale.
- **Edits.** Each operation names a source revision, target IDs and optional frame range. Validate, preview, compare, then accept or discard. Reject stale, ambiguous or missing targets before writing. Preserve the last accepted revision on error.
- **Interchange.** Keep VectorCraft optional. Query its capabilities before a scoped round trip. Reuse `src/project/exchange.ts` and `revision.ts` for supported operations. Preserve richer native data in the source. Explain which operation needs a native edit when exchange cannot represent it.

### Evidence for every milestone

1. Freeze the input, framing, palette, seed, dimensions and timeline before comparing a change. Save an unmodified baseline.
2. Show the same subject before and after. Include a thumbnail, full view, detail crop and, for motion, a normal-speed loop with frame stepping. Record the intended improvement in one sentence.
3. Change one artistic decision after the first render. Save, reopen and render again. Check protected IDs, unrelated pixels and key poses. Use the same renderer for exact pixel comparisons.
4. Record the reviewer, evidence, remaining defect and verdict. Separate model and human judgments. A technical pass with an unresolved visual defect stays open.
5. Package the editable example, tests, comparison and instructions. Use one focused commit for each accepted milestone. Keep unrelated changes separate.

Keep small source fixtures under `examples/illustration/phase-6/` and tests under `test/`. Put generated movies and review bundles in a separate output directory. Record source hashes, renderer versions, warnings, render time, peak memory, SVG size and mark count. Establish budgets from the M72 baseline and the M73 trials before promising interactive performance. If a full-resolution preview exceeds the agreed budget, show a labeled proxy during editing and rerun the final checks at delivery resolution.

### Proposed review record

Store a small versioned manifest alongside each comparison. The following example shows the initial state for M73. The frame range includes the first frame and excludes the end value. Keep the measured values and reviewer notes empty until the trial runs.

```json
{
  "version": 1,
  "milestone": "M73",
  "fixture": "hair-tip",
  "baseline": "86d3935",
  "sourceHashes": {},
  "frameRange": [0, 72],
  "fps": 24,
  "width": 1080,
  "protected": ["lock-lock-0-base"],
  "candidate": null,
  "measurements": {},
  "review": { "type": null, "verdict": "unreviewed", "evidence": [] }
}
```

Compare the protected hair geometry to the same frame of the baseline. The highlight may change the pixels inside that hair. Use a separate exclusion mask for pixel comparisons. At acceptance, require hashes for both inputs, the renderer version, the frames examined, the decision and a link to the editable example. Reuse M71's existing portrait review format for its eight verdicts.

### Verification commands

These existing commands establish the baseline. Use a fresh output directory on each run.

```sh
npm run typecheck
npm test -- --maxWorkers=2 --minWorkers=1
E=examples/illustration
node --import tsx cli.ts illustration animate "$E/lantern.xml" --motion "$E/lantern.json" --format svg --out out/phase6/lantern
node --import tsx cli.ts illustration animate "$E/bound-ink.xml" --motion "$E/bound-ink.json" --time 0.5 --out out/phase6/gust
B="$E/benchmark"
node --import tsx cli.ts illustration benchmark "$B/Solar-Tide.svg" "$B/Nova.svg" --plan "$B/portrait.json" --review "$B/review.json" --out out/phase6/baseline
```

Run focused tests during development. Run the type check and full suite before each commit. For Studio edits, add `npm run studio:build` and `npm run studio:e2e`. Use `npm run e2e` for browser integration. Record unavailable optional backends and skipped checks. File and type names proposed below describe planned work.

## M73 · Brush engine

**Goal.** Draw a tapered strand, a broken reflection on brass and a dry fabric edge with the same centerline. Keep each mark editable.

**Start here.** M72 already supports named profiles, pressure stops, bias, nib aspect, texture and caps. `src/illustration/brush.ts` expands them into filled outlines. M59 already distributes detail marks. Build on those algorithms.

### Implementation

1. Capture the M72 *Lantern* fin and the 14-stroke hair study. Add straight, S-shaped and tight-turn test paths. Record timing, path count and output size for each.
2. Add an optional vector nib with a closed local outline, pivot, angle and orientation mode. Begin with convex nibs. Check winding, finite coordinates, area and complexity. Reject unsupported shapes with a named error.
3. Sample in arc-length order. Place pressure knots exactly. Add adaptive samples for curvature and angle change. Sweep the nib between samples. Keep the current outline path for legacy brushes.
4. Add spacing, dry gaps and seeded size or angle variation. Derive variation from the stroke ID, seed and rest distance. Keep the same marks through a bend and after an unrelated edit. Limit the number of impressions before allocating geometry.
5. Add a brush sheet to the illustration CLI. Show the spine, pressure graph, resulting outline and exported SVG. Include one fully editable example per technique.

**Prove it.** Change only the brush on the same path. Inspect the inside of a tight turn and the tapered tip at 400%. Render a moving lock twice in different seek orders. Reject pinholes, flicker, detached texture and changes to legacy fixtures.

**Deliver.** A brush sheet, moving hair comparison, schema round trips and deterministic replay tests. Defer bitmap brushes and fluid simulation.

## M74 · Shape editing

**Goal.** Redraw a cheek, carve a negative space between hair masses and adjust a sleeve without rebuilding the surrounding artwork.

**Start here.** Extend `src/illustration/contour.ts`. Reuse `src/geometry/intersect.ts`, `stroke.ts` and `src/compile/booleans.ts`. M72 already moves anchors, links handles and splits matching morph poses.

### Implementation

1. Add stable segment references for saved edits. Resolve command indices only against the expected revision. Return an old-to-new mapping after a split, trim or join.
2. Add trim, extend, join, smooth and simplify. Preserve open ends, corners, winding and holes. Require a tolerance in document units for approximation.
3. Add a local push or pull with a radius, falloff and pinned anchors. Fit cubic segments back to the edited region. Show maximum deviation before acceptance.
4. Extend `illustration edit` with a preview that overlays handles and highlights moved segments. Apply compatible topology changes to paired poses. Require a replacement drawing if a correspondence is ambiguous.

**Prove it.** Compare the cheek with the collar hidden. Inspect both negative spaces at thumbnail size. Test closed seams, reflected groups, shared end poses and undo. On a simplification fixture, keep the sampled edge within half a pixel at the declared review resolution.

**Deliver.** A reusable contour operation set, serialized edit recipes, a before-and-after silhouette sheet and an invalid-edit recovery test.

## M75 · Shading and materials

**Goal.** Make a cheek turn softly into shadow while the brass dial keeps a sharp highlight and the jacket retains a broad, quiet value range.

**Start here.** Reuse gradients, masks, M64 surface mapping and M69 cast shadows. Keep the light direction and the artist's choice of shadow shape independently editable.

### Implementation

1. Add named light, shadow, reflected-light and highlight groups. Support opacity and clipping. Implement multiply and screen first on a declared solid backdrop. For unsupported combinations, retain an editable normal-opacity pass and flag the difference.
2. Prototype a small rectangular gradient mesh with shared corners, color stops and Bézier edges. Validate orientation and continuity. Subdivide neighboring patches together to avoid mismatched edges.
3. Compile to portable SVG using bounded subdivisions and existing gradient primitives. Compare to a high-resolution reference in Chromium and resvg. If the error or output budget fails, offer a simpler editable linear or radial gradient and record the fallback.
4. Add material-space and light-space controls. M78 will move material coordinates with the surface. Reserve light-space highlights for deliberate changes in illumination.

**Prove it.** Use one face, sleeve and dial under three light angles. Inspect color, grayscale and highlight-only plates. Check seams on a curved patch and the eye socket at full size. Ask the reviewer to identify the three materials without labels.

**Deliver.** An editable material study, renderer comparison, bounded mesh compiler and a report of unsupported blend combinations.

## M76 · Perspective guides

**Goal.** Make the glove wrap inward around a dial. Preserve palm volume as the camera moves.

**Start here.** The M49.1 lens in `src/film/projection.ts` already projects world points. `src/spatial/geometry.ts` places cards, props and chains. Extend these tools into the drawing workflow.

### Implementation

1. Generate a removable horizon, one to three vanishing directions, ground grid and projected ellipses from the shot lens. Handle directions at infinity without huge coordinates.
2. Expose snapping to an axis, plane or surface. Keep the authored point and projection separately. Display a hand-width reference tied to the wrist plane and a local inward-facing grip direction.
3. Project palm, knuckles, fingertips and the near and far edges of the dial. Let the artist override overlap order and silhouette. Warn about near-plane crossings, reversed grip direction and inconsistent scale.
4. Bake approved points into ordinary drawing coordinates. Exclude construction guides from final exports. Compare with an optional Blender projection on the same camera.

**Prove it.** Render front, three-quarter and low angles. Measure reprojection error against known guide points to within one pixel at 1080p. Inspect palm size and thumb placement separately. Check that the fingers pass behind the rim where intended.

**Deliver.** A guide overlay, a three-view grip sheet, lens round-trip tests and a native example that runs without Blender.

## M77 · Layers and revisions

**Goal.** Change one cuff stripe, preview the change in motion and restore the previous version without disturbing the hand rig.

**Start here.** Reuse `src/edit/history.ts`, `src/project/store.ts`, `pixel-guard.ts` and the scoped revision workflow. Keep layer state separate from rendered SVG visibility.

### Implementation

1. Build a source index for authored IDs, groups, generated owners, clips, shared definitions, tracks and rig bindings. Persist named selections against stable source IDs. Expose lock, hide, solo and reorder.
2. Distinguish preview-only states from export changes. When a definition has multiple users, offer a local copy or an explicit shared edit. List affected drawings, frames and shots.
3. Route native operations through one transaction. Snapshot the selected source, compute a dependency list, preview a diff and write a revision on acceptance. Maintain undo and redo across reopen.
4. Expose the same operations through the CLI and a Studio panel. Exercise supported VectorCraft color exchanges. Require an explicit rebind for external edits that invalidate geometry.

**Prove it.** Edit one sleeve with shared trim. Confirm the second sleeve, locked face, contact points and motion tracks stay unchanged. Reject stale revisions, dependency cycles and duplicate IDs. Undo must restore the original source hash and rendered frame.

**Deliver.** Layer panel, named-selection format, transaction log and a replayable local-versus-shared revision trial.

## M78 · Moving surfaces

**Goal.** Keep a painted emblem attached to a sleeve while the fabric folds over itself. Hide the covered part and reveal it cleanly.

**Start here.** M72 follows one closed contour using mean value coordinates. M70 simulates a pinned cloth grid. Preserve the contour method for simple silhouettes. Use the underlying surface for folds.

### Implementation

1. Expose rest and posed vertices, connectivity, local surface coordinates and visible faces from `src/illustration/cloth.ts` and `surface.ts`. Assign stable patch IDs. Invalidate cached bindings when the rest mesh changes.
2. Bind expanded outlines and material coordinates to rest triangles. Split edges at patch boundaries. Store triangle IDs and barycentric weights. Reuse the same sampled points for every seek.
3. Move each point with its triangle. Clip paint fragments to the visible faces. Use authored front and back order where the 2D solver cannot infer depth. Keep shared edges identical across patches.
4. Detect collapsed triangles, inverted patches and ambiguous overlaps. Highlight the affected frame and patch. Allow a local corrective drawing or explicit visibility override. Never silently fling a mark across the surface.
5. Compare current, preceding and following frames at maximum compression. Separate static pigment from traveling light. Repeat the test on a different shape such as a waving pennant.

**Prove it.** Run a four-second, 24 fps wind study. Check all 96 frames. Track seam landmarks within one pixel of their expected positions at 1080p on visible faces. Review both sides of an occlusion. Verify forward, backward and random seeks produce the same frame.

**Deliver.** Surface binding data, an occlusion diagnostic, sleeve and pennant loops, and a comparison with M72 contour following.

## M79 · Drawing exposures

**Goal.** Give the artist frame-level control over a blink, a profile change and a two-frame accent.

**Start here.** Build on `src/characters/eye-drawings.ts`, `variants.ts`, M51 drawing substitutions and the existing Studio frame controls. Keep independent layers for the head, eye opening and foreground hair.

### Implementation

1. Define a versioned exposure sheet with drawing IDs, layer IDs, frame rate and half-open ranges `[start, end)`. Require an explicit hold, blank or fallback at gaps. Reject unintended overlaps on the same layer.
2. Add previous and next drawing overlays with independent tint, opacity and frame offset. Provide local registration to head or wrist anchors and a world-space view for judging arcs.
3. Support duplicate, replace, extend hold, draw on twos and insert correction. Store the correction against the rest drawing and the active pose. Make replacement visibility exclusive.
4. Compile exposure changes to existing drawing swaps. Strip onion skins and guides before export. Keep the source sheet for retiming and reopening.

**Prove it.** Frame-step an open, half-closed and fully closed blink. The closed frame must contain no visible iris or eye white. The original eye must return exactly once. Confirm a two-frame accent stays visible for exactly two frames after save and export.

**Deliver.** Exposure editor, headless sheet compiler, short turn test and frame-boundary tests for holds, cuts and replacements.

## M80 · Inbetweens

**Goal.** Preserve facial identity, wrist contact and the intended acting between key drawings.

**Start here.** Reuse `src/characters/interval.ts`, `inbetweens.ts` and `expressive.ts` for pose timing. Use `src/motion/path-rig.ts` for compatible paths and the M79 sheet for changing visibility.

### Implementation

1. Match authored landmarks by ID and role. Check contour winding, segment correspondence, view and visibility. Let the artist confirm uncertain matches on an overlay.
2. Interpolate compatible parts along guided arcs. Pin contacts and protected silhouettes. Let the artist place breakdowns and choose separate spacing for the head, eyes, hair and hand.
3. For a profile crossing, hide the far eye at the specified exposure and switch drawings. Block automatic interpolation across incompatible topology. Return the affected interval and a request for the missing drawing.
4. Add a strip showing key, breakdown, midpoint and neighboring frames. Flag contour crossings, duplicate features, torso seams and volume changes. Recompute only the affected intervals after an edit.
5. Retain approved keys exactly. Retime a breakdown by six frames and compare both takes at normal speed. Keep contact and visibility events pinned unless the edit explicitly moves them.

**Prove it.** Render a three-second turn with a blink and a gloved hand resting on the dial. Review all 72 frames for extra eyes, collapsing jaw, torso jumps and grip drift. Verify exact key geometry and the expected visibility schedule. Include a deliberately incompatible pair that produces a useful diagnostic.

**Deliver.** Correspondence editor, interval diagnostics, two timing variants and a corrective-drawing example.

## M81 · Visual correction

**Goal.** Find a defect, revise only its cause and show that the correction survives the next frame and the next shot.

**Start here.** Combine M57 proof plates, M71 paired crops, `src/film/visual-review.ts`, `repair.ts` and incremental preview. Reuse existing film continuity checks.

### Implementation

1. Define review targets by source ID, camera, crop and frame interval. Include protected regions and declared exceptions such as a deliberate cut to clear weather.
2. Generate thumbnail, silhouette, grayscale, highlight and motion comparisons. Detect empty clips, exposed eye pixels, lost contact, jumps in named landmarks and absent atmosphere layers. Report what each detector can observe.
3. Seed a fault library with a doubled eyelid, a shrinking palm, a torso seam, a sliding highlight and a missing snow layer. Pair each fault with a clean control and an intentional change.
4. Produce a scoped edit proposal with its evidence and expected effect. Apply it to a copy. Rerender the affected interval, adjacent frames and any dependent shots. Reject new violations or changes outside the declared dependency set.
5. Limit automatic proposals to two attempts per finding in the trial. Escalate unresolved art decisions to review. Preserve the source, failed attempts and accepted change separately.

**Prove it.** Detect every seeded fixture, leave its clean control unchanged and show a before-and-after crop for each repair. Remove snow from a later night shot. Restore its emitter and depth order while preserving the approved exposure and dialogue timing.

**Deliver.** Fault fixtures, a comparison report, a reversible repair recipe and a count of false alarms. Passing the fixture suite establishes coverage of those cases only.

## M82 · Skills and rehearsal

**Goal.** A fresh agent can discover and use the tools to finish unfamiliar artwork, explain the artistic decisions and make a small revision.

**Start here.** Update all four repository skills together. Use the same brief, file names and handoff conventions across the skills. Verify each example from a clean working directory.

### Implementation

1. **`svg-agent-draw`.** Start with silhouette, focal point and value masses. Choose the fewest strokes that describe the form. Teach nib selection, shape editing, material passes and visual review before detail.
2. **`svg-agent-rig`.** Mark protected features, pivots, surfaces and likely occlusions. Explain when to use a rigid group, a contour, a mesh or a replacement drawing. Test extreme poses before adding polish.
3. **`svg-agent-animate`.** Block key poses, set exposures, establish contact and place breakdowns. Inspect difficult intervals frame by frame. Include a method for fixing a blink without scaling the eye.
4. **`svg-agent-direct`.** Track composition, camera, weather, lighting, sound and cross-shot dependencies. Require an editable delivery and one late revision.
5. Run a clean rehearsal on a different subject, such as a glassblower raising a blue vessel. Provide the brief and installed skills only. Log missing instructions, manual workarounds, failed commands and revision time. Correct the skills and repeat the failing steps.

**Prove it.** Produce a five-second shot and change the vessel color and hand timing without refreshing the rest of the scene. Compare the result before and after the skill update using the same brief and model settings. Verify all documented commands and output paths.

**Deliver.** Four revised skills, worked examples, a rehearsal log and an explicit list of gaps to resolve before the portrait trial.

## M83 · Portrait benchmark

**Goal.** Test whether the workflow transfers to a polished new character with the visual quality of *Solar Tide*.

**Start here.** Freeze the original M71 SVGs, review file and questions under `examples/illustration/benchmark/`. The historical Nova verdict is a model judgment. Record any independent human review separately.

### Implementation

1. Freeze a new brief, output size, model settings, review questions and a revision budget before drawing. Require an original pose, silhouette, clothing design, hand action and hard reflective object. Keep reference geometry out of the candidate source.
2. Produce a control with the M72 toolset and a second version with Phase 6. Use the same brief and budget. Keep the M72 checkout and Phase 6 checkout separate. Record elapsed time, edits, hand-written geometry and failed attempts. Keep both versions, including an unfavorable outcome.
3. Compare the two new versions in randomized order before revealing the workflow. Then run the M71 comparison against *Solar Tide*. Keep the reference boxes and questions fixed. Adjust candidate boxes only to locate the same subjects. Verify crops first.
4. Review first glance at 112 px, facial structure, expression, hair flow, clothing, line weight, light and material, and gesture. Require visible evidence for every verdict. Save source hashes, review type and revision notes. Invalidate stale verdicts after a source change.
5. Revise at most twice within the agreed budget. Route any persistent defect to the responsible milestone. Animate a short blink, turn and cloth movement on the accepted portrait to expose hidden construction problems.

**Prove it.** All eight final views must receive `meets` or `exceeds` in the recorded review. Report ties and tradeoffs against the M72 control. Keep any missing human assessment explicit. If the portrait passes but the motion fails, fix the animation before M84.

**Deliver.** Two editable candidates, a paired offline viewer, completed rubric, motion proof and a concise account of where effort went.

## M84 · Original short

**Goal.** Finish *Signal in the Snow*, a proposed 45-second short at 1920 × 1080 and 24 fps. Demonstrate that the artwork survives acting, camera changes, weather and a late edit.

### Shot plan

| Frames, end excluded | Time | Story beat and acceptance check |
| --- | --- | --- |
| [0, 144) | 6 s | Establish the beacon in snow. Set the camera, wind direction and depth layers. |
| [144, 312) | 7 s | The signal breaks up. The keeper hears it, blinks and turns. Preserve the facial silhouette. |
| [312, 504) | 8 s | Reach for the brass dial. Keep hand size, inward grip and wrist contact credible. |
| [504, 672) | 7 s | A gust lifts the sleeve and hair. The stripe disappears into a fold and reappears. |
| [672, 912) | 10 s | The beacon responds. Move the key light across the face and dial. Carry the snow across the cut. |
| [912, 1080) | 7 s | Return to the wide shot. Let the keeper relax while the beacon and weather continue. |

### Implementation

1. Lock a storyboard and sound animatic. Use original or licensed wind, cloth, radio and mechanical sounds. Record the source and use terms for every external asset.
2. Reuse the M54 cast and location workflow. Pin the approved model sheet, palette, surface bindings, lens and weather state. Define intentional changes at shot boundaries.
3. Finish the turn, grip and gust as short tests first. Review them at normal speed and frame by frame before completing the wide shots.
4. Render with the existing Film delivery pipeline. Verify all 1,080 frames, audio duration, missing dependencies, frame order, rendering warnings and cross-shot continuity. Compare selected playback frames with a fresh render.
5. Move the reaction six frames later and change the cuff stripe. Rebuild affected shots. Confirm unrelated shots remain identical. Reopen the package offline and restore the prior revision.

**Prove it.** Deliver the full 45 seconds without an unexplained disappearance, duplicate feature, broken grip or surface slip. Review the result with sound and once with sound muted. Record unresolved observations, even if the film renders successfully.

**Deliver.** MP4, poster frame, editable drawings and motion, shot manifest, sound credits, offline player, review sheets and before-and-after revision report.

## Delivery decisions

| Checkpoint | Evidence required | If the result is weak |
| --- | --- | --- |
| After M74 | A new silhouette and varied marks at two scales | Improve contour or brush control before adding shading. |
| After M77 | Three readable materials, three grip views and one reversible edit | Fix coordinate or ownership errors before surface binding. |
| After M81 | The turn, fold, blink and snow fault pass in motion | Isolate the failing interval and add a corrective drawing or solver test. |
| After M82 | A fresh agent completes the glassblower rehearsal | Revise the failing skill or tool and replay the same step. |
| After M83 | Eight recorded verdicts and a successful motion proof | Return to the weakest criterion before producing M84. |
| After M84 | A complete film, offline reopen and successful late revision | Retain the last accepted cut and publish the remaining defect list. |

**First implementation task.** Open M73 with a controlled comparison of three nibs on one S-curve. Bind the winning mark to the existing hair study. Check the moving tip before adding texture. This small test will reveal whether the new brush geometry survives the rest of the pipeline.

