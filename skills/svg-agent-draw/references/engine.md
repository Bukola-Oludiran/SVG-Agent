# Find a system in SVG-Agent

Start with the problem in the drawing or shot. The search reads the current checkout. It prints the operation, source file, guide and a check for the finished result. It never runs the suggested command.

~~~bash
D="$HOME/.codex/skills/svg-agent-draw/draw.sh"
"$D" systems "foreshortening"
"$D" systems "far eye behind the nose"
"$D" systems "feet sliding"
"$D" systems "grip direction"
"$D" systems --role animate --kind workflow --all
"$D" systems --kind method "foreshortening"
"$D" systems --kind example "arm"
"$D" systems --kind schema hand
"$D" systems --kind style
"$D" systems --kind capability ink
"$D" systems --check
~~~

Use a skill's own wrapper for the same search. The wrappers are `draw.sh`, `scripts/rig.sh`, `scripts/animate.sh` and `scripts/film.sh`. Use the drawer from the script skill. Use the role filter for a single department. Omit it for problems that cross departments. Search by the ID in the table to see that workflow first. Use `--json` to read the results in a tool.

Run the printed commands from the checkout. Use `SVG_AGENT_DIR` for another checkout. Replace capitalized file and folder names. Use a fresh destination for each test. An **example** has sample input. A **template** needs your files or parameters. An **editor** opens a local UI. A **guide** describes the workflow. An **external** tool has a separate installation.

For [natural poses across builds](life.md), search `lifepose`, `bodytype`, `limbcheck`, `poseedit`, `lifeshift` or `lifechain`. Run `draw.sh construct life list` to see the 64 actions.

## Start from the symptom

| What you see | Search IDs in working order | Inspect the result |
|---|---|---|
| A form looks short, flat or skewed | study → depth → skew → angle | Draw through the form. Project its ends and cross sections. Keep the pose fixed for a second camera distance. |
| Face looks flat | head → face → eyes → nose → profile → sections | Build the forms in one frame. Turn the head both ways. Inspect the bridge, lid rims, far corner and cheek in the ink. |
| Mouth slides on turns | mouth → teeth → jaw → ear → skull | Turn the oral cylinder and both arches. Keep the hinge in front of the canal and the cranial join separate from the lobe. |
| Head floats or the arm detaches | neck → torso → shoulder → axilla → joint | Use the moving collarbone and shoulder socket. Compare both sleeve edges with the final arm raised. |
| Contact feels wrong | hand → grasp → pads → reach → event | Check individual pads, grip direction and visible contact before the hold, during it and at release. |
| Feet skate | pelvis → legs → feet → plant → weightshift | Trace the loaded pad relative to the support. Transfer weight before release. |
| Pose feels stiff or skewed | action → depth → angle → skew → design | Compare the silhouette with an alternate camera. Preserve intended perspective, body shape and identity. |
| Clothes cling or marks drift | boots → garment → fabric → breeze → wind | Give hems clearance. Bind the visible paint to the moving panel. Inspect the far edge through a bend. |
| Drawing has one line weight | weight → shadow → nib → shade → proof | Compare outer, overlap and interior marks at shot size. Inspect form and cast shadows separately. |
| Acting feels mechanical | beats → trace → overlap → brake → bend | Watch lead, accent, stop and recovery. Check the timing in the actual cut. |
| A gap opens for one frame | coverage → joint → facepatch or jointpatch → retake | Find the first bad frame. Check the rig first. Keep a reversible revision. |
| A cut spoils the reveal | clock → board → stage → continuity → captions | Compare the first readable visual frame with the sound and text on the master clock. |
| The shot changes after export | shot → validate → capture → render → delivery | Compare the same frame and sound cue in source, player and encoded movie. |

## Use the engine in the final artwork

Use [drawing practice](practice.md) from the start. Run `draw.sh study NEW_FOLDER plan.json` for the authored drawing and an inspection of its forms, perspective and foreshortening.

1. Pick the closest study. Read its check and its limits.
2. Save the editable plan. Replace the sample's design, cast, camera and pose with the intended subject.
3. Build the matching plan. Inspect its landmark report, wire or construction view.
4. Carry the projected landmarks and occlusion into the final contours. Reuse the native drawing or its geometry in a custom finish.
5. Compare construction, ink and color at the same angle. Inspect the strongest pose, both sides of a visibility change and the frame at delivery size.
6. Save the plan, editable result and the evidence for the actual subject. Identify any custom drawing or unchecked condition.

Use [head construction](head-construction.md), [the eye helper](working-methods.md), [figure construction](figure-construction.md), [the six lessons](six-lessons.md), [drawing systems](drawing-systems.md) and [action and ink](action-and-ink.md) for numerical controls. Use `draw.sh head NEW_FOLDER [plan.json [actor-id]]` for the full head before a feature study. The eye helper projects globe sections and the nose bridge. Check the full head for additional cheek and hair occlusion.

## Read the support labels

- **Workflow** entries come from the [task index](engine.tsv). A workflow can combine several systems. Its check applies to the exported drawing or shot.
- **Method** entries include the engine's original action, check, correction and book locator. The engine distinguishes a native operation, an approximation, a practice exercise and an artist's judgment. Retain that distinction. Use the example to see what is implemented.
- **Example** and **schema** entries come from the engine's construction library. Change the source plan. For additional specialized schemas, see [drawing systems](drawing-systems.md).
- **Style** and **capability** entries describe the engine's art benchmark. Read the construction and critic questions. Check native, composable and missing features before choosing a technique. A benchmark label covers its own tests. It cannot certify the drawing or the finished film.
- **SkillOpt** has separate training and evaluation records. Read the named policy, baseline and held-out results before reusing a measurement. Search for `trial` to locate the motion evaluation.
- For explicit image-to-rig requests only, search for `sourceart` to find the optional skill. Keep it separate from an original construction workflow.

## Check an OpenToonz handoff

The custom OpenToonz AI Studio bridge has its own checkout. Set `OPENTOONZ_AGENT_DIR` to the directory that contains its `agent/ot.py` and `agent/README.md`. Search for `toonz`. Use the operator guide from that build.

~~~bash
python3 "$OPENTOONZ_AGENT_DIR/agent/ot.py" status
python3 "$OPENTOONZ_AGENT_DIR/agent/ot.py" state
python3 "$OPENTOONZ_AGENT_DIR/agent/ot.py" level.list
python3 "$OPENTOONZ_AGENT_DIR/agent/ot.py" stage.list
~~~

Check the active project, scene path, unsaved changes and frame rate before editing. Keep SVG-Agent source, drawing IDs and a frame map with the scene. Match a zero-based film frame to the correct Xsheet row. Verify holds, camera and alpha in a native render. Check the first frame, a cut, the peak action and the last frame against the intended edit. Inspect the sound separately after muxing.

## Keep the search current

The search reads lessons, examples, item schemas, art registers and capability status from the checkout on each run. Add new production workflows to the task index. Each row has one role, unique ID, title, search terms, route, source, guide and visual check. Use a concrete example or uppercase placeholders. Test new commands in a fresh folder. Run the search with `--check` to verify references, construction exports, stages and inputs. This check reads files. It does not run the examples. Compare skill copies with `draw.sh --version` and check the script skill separately.
