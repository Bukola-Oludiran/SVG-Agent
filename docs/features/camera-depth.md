# SVG Agent • Depth through a camera move

**Verified • 30 December 2026 UTC**  
[Results, review and repeat checks](camera-depth-checks.md) · [Drawing rule](../../skills/svg-agent-draw/references/camera-depth.md)  

The owner identified the lock, Pip and the copper hatchling in *The Bird Below*. The key is fine. Leave its shape, pose, grip and timing alone.

**Recommendation**  
Make one decision for each part over the whole shot. Use the simplest drawing that keeps the outline, the visible surfaces and the contacts correct at delivery size. Construct the parts that need depth. Keep the ink, enamel, patterns and deliberate shadows in SVG. The result should still look like *A Song for Six*.

## Original release

![Six original frames from The Bird Below. The lock, the hatchling on its perch, then the two birds in flight.](camera-depth-frames.jpg)

The rows show the original HD release at 30 frames per second. Frame numbers start at 1. The table records the original drawings. The matched comparison uses the same camera and action for each pair.

| Frames | What to watch | What the earlier drawing did |
| --- | --- | --- |
| 777 and 1037 | The brass lock, seen on edge and from the front | [The housing](../../examples/life/below/porthole.mts) combines ribs, gears, rings and stones. [The side view](../../examples/life/below/portrait.mts) puts them and the bird behind the glass through [one flat transform](../../examples/life/below/opal.mts). The front narrows without revealing a casing. |
| 1081 and 1128 | The copper hatchling turns on the perch | [The joints](../../examples/life/below/copper.mts) turn in space. The head, breast and dial are separate flat drawings. The same side stays on top. The eye narrows with the panel. |
| 1301 and 1367 | Pip banks in pursuit | [The dive camera](../../examples/life/below/dive.mts) swings from +1° to −39° and back toward +10°. [Pip](../../examples/life/below/pip.mts) gets position, scale and roll, but his local view stays at −5° horizontally and +1° vertically. [The body drawing](../../examples/life/answer/pip.mts) uses a fixed order for the wings, breast and head. |

The existing [flight checks](../../test/below-flight.test.ts) cover the opening, foot placement, flight path and which bird passes in front. Those checks can pass when a wing never goes behind its own breast. The [station](../../examples/life/below/viaduct.mts) also uses a single drawing for its dome and turrets. Check that case separately from the distant skyline.

## What to change

1. **The animator sets the shot.** Keep the current cuts, camera path, timing and artwork as the comparison. Register each part with its parent, action, drawing options and a simple description of its shape. A few rings, cross sections or points on the real surface can describe the shape.
2. **Construction checks each part.** Test the camera and the part together on every exposure. Record the cheapest safe choice and the frame that requires it. Make one choice for the full shot. Check neighbouring cuts for continuity.
3. **The renderer checks the choice and the drawing.** Use the chosen drawing method in production. Verify the visible edges and contacts in the rendered result. If an angle is unsupported, show the shot, part, frame and reason. Stop that version before export. Keep the previous film available.

![Local workflow for selecting the drawing method for each part](camera-depth.svg)

| Choice | Use it when | Examples |
| --- | --- | --- |
| Flat drawing | One surface or an intentional graphic conveys the whole visible result. Paint must follow its host surface and disappear around its edge. | Dial ticks, engraving, a painted feather pattern, the shadow on the glass |
| Depth layers | The camera makes near and far shapes move at different rates. Each shape keeps its visible face and the layers can reproduce their overlaps. | Distant roofs, clouds and hills |
| 3D construction | Thickness, a new face, a changing outline, local overlap or physical contact requires a volume. Use the same shape for drawing and contact. | Lock casing, hinge, bird head, eye, breast, bill and wing roots |

A shift across the frame or a camera roll alone does not expose a new face. A bird can expose one with the camera still. A fixed angle limit would miss that case. Building every detail in 3D would also work for many shots, but would increase drawing cost and make small ink details harder to direct. Prefer a full solid where simpler drawings cannot preserve the view.

## Drawing the three subjects

- **Lock.** Give the brass housing a front lip, continuous outer wall, inner wall and back edge. Keep the glass at the existing impact plane. Seat the iris and gears at their actual depths. Give the perch and its small latch a pivot and thickness. Check which part of the hatchling is visible through the opening. Let the near rim hide only what is behind it. Keep the tapped rings and fine decoration attached to their surfaces.
- **Pip and the hatchling.** Keep their distinct proportions, colors, expressions and wing rhythms. Construct rounded head and breast sections, inset eyes, a tapered beak, paired wing roots and raised side fittings. Turn each independent pose through the shot camera once. Draw the visible contours again. The near wing must be able to cover the breast and the far wing must be able to disappear. Thin feathers can stay thin. Preserve the perch contacts.
- **Other assets.** Apply the same choice to sets and props. Use the station dome and turrets as a transfer check. Keep the distant skyline and intentional silhouettes economical. A simple surface still needs a correct viewing angle.

## Implementation boundary

The [approved architecture](../architecture.md) applies. The scene owns the camera and staging. Construction owns shape, paint and visibility. Film keeps its current timing, storage and recovery contracts. All work stays local.

| Interface or existing owner | Responsibility |
| --- | --- |
| `src/construction/camera-depth.ts`, `planDepth` | Read shot range, output dimensions, cameras and part descriptions. Return a stable choice per part with the first decisive frame, reason and worst screen error. Validate unique IDs, available views, parent links and finite geometry. |
| [`src/construction/clockwork`](../../src/construction/clockwork), shared lock and bird drawing functions | Use the existing [projection](../../src/construction/travel/course.ts) and [visibility tools](../../src/construction/visibility.ts) for solid forms and paint. Return SVG and identifiable visible parts for review. Preserve the original artwork for comparison. |
| [`examples/life/below`](../../examples/life/below), shot plan and drawing integration | Supply the real camera, pose and contact samples. Route the chosen drawing into the existing picture levels. Recompute when camera, pose, output size or take changes. A requested single frame uses the same plan as a continuous render. |
| `skills/svg-agent-draw` and `skills/svg-agent-direct` | Record the decision rule, examples that failed, examples that should stay flat and how to review a moving shot. The engine enforces the rule for registered parts. Other scenes can adopt it without changing archived drawings. |

### How the check works

1. Project named points on the actual shape and the candidate drawing into the same camera. Compare matching points at the requested delivery size. For example, a flat ring puts the front and back edge together. A solid ring keeps them apart in a side view.
2. Reject a candidate if it hides a required face, exposes the wrong side, breaks contact or gets an overlap wrong. For the remaining points use a limit of one output pixel. Check both sides of that limit. A lost face or contact fails even below the limit. Use the most demanding planned output for a shared HD and 4K drawing.
3. Try a flat drawing, then depth layers where available, then construction. Keep the strongest requirement for the shot. A single frame that reveals the inner wall determines the choice for the whole move. A missing shape or drawing option must produce a review finding. A label alone cannot certify a drawing.
4. Check the actual visible ink using separate part masks and a silhouette pass at difficult frames. Compare with expected edges, using the unlit drawing before adding shadows and glare. Review the full move at normal speed. Keep measurement and visual judgement separate.

Use a table by part ID and stream the exposures. With a fixed number of drawing choices, planning time grows with frames times the total number of points and declared overlap pairs. Keep one frame of samples and one result per part. Draw and discard review masks in small batches. Store the source and decisions needed to reproduce a shot. Do not save extra frame trees.

## Six approved test cases

| Case and interface | Required evidence |
| --- | --- |
| 1. Choose a method • `planDepth` | A surface mark stays flat. A distant layered scene shows relative motion. An orbit, a fixed camera with a turning object and a one-frame reveal select construction when necessary. Roll alone does not. Check the pixel limit, two output sizes, reversed motion, cuts and random frame access. |
| 2. Draw the lock • chapter drawing | Hold the lock still. Compare front, three-quarter and edge views. The wall replaces the narrowing face. The glass, gear edges, aperture and latch keep the right depth. Verify bill taps at 581 and 606 and unchanged key contacts at 796 and 821 in the released take. Check iris clearance and partial cover during passage. |
| 3. Draw both birds • chapter drawing | Hold each pose and orbit the camera to a reverse view. Check the eye, bill, belly, near and far wings and side fittings. Inspect the perch, drop and dive in motion. Check both feet through frame 1134 and the existing flight and spacing checks. |
| 4. Transfer the rule • plan and renderer | Reserve a station angle and an unrelated prop for review after tuning. Verify that a newly exposed side gets real depth, marks follow it and a deliberately flat shadow still reads correctly. Changing an asset name must not change the choice. |
| 5. Detect a bad drawing • plan and renderer | Supply a missing view, invalid shape and a fixed side drawing under a moving camera. Reject them with a useful reason. Check that a false “3D” label, a glint or a layer change cannot hide the failure. Keep the previous version unchanged. |
| 6. Show the difference • local playback and recovery | Deliver synchronized original and revised excerpts in detailed color, plus fixed-pose angle studies without effects. Match camera, action, cuts and sound in the excerpts. Decode to the last frame. Restore selected frames from compact source and compare them. Check scratch use and the existing disk reserve. |

**Limits.** Simple points cannot prove every curve is correct. A human review must still check the silhouettes, styling and movement. The rule applies to described parts. It cannot infer a hidden back from an arbitrary picture. This is a reusable drawing rule with examples and checks. It does not train model weights. The earlier release stays intact. This edition uses the same story.

**Decision.** On 30 December the owner agreed to the recommendations in response to the request for approval of this design and its six cases. Keep the existing architecture. The implementation started with the flat surface case at `planDepth`. The [verification record](camera-depth-checks.md) covers shot drawing, local playback and recovery. No change to the key or the released project.
