# Twelve principles for acting shots

Start with the thought. Write a sentence about what changes for the character. Choose the moment when the viewer should see that change. Set the frame rate, length, sound keys and contact windows. Keep a control with the same camera, design and sound.

Open `scripts/animate.sh twelve guide` from the animate skill or `scripts/film.sh twelve guide` from the direct skill. Add a lesson number to see the selected clauses, review question and a Home example. The examples below run from the SVG Agent checkout.

## Make the shot

1. Choose the keys and silhouettes. Use drawings in plain color to judge the acting.
2. Work through the passes in order. Use the row that fits the current problem on a retake.
3. Keep the last accepted take. Compare the two versions at speed and step through the event on either side. If a later change affects an earlier contact, check the contact again.
4. Draw a new view when a turn changes the overlap. Use a held cel when the acting really holds. Use the same clock for connected parts.
5. Verify the final player, audio, sheet and render. Inspect the frame before contact, contact itself, the load, the release and the cut. Keep the sound cues exact.

| Pass | Drawing decision | Functions under `src/motion/acting` | Check in Home |
| --- | --- | --- | --- |
| 01 Squash and stretch | Put the compression on a soft section. Widen that section around a fixed support. | `loadResponse`, `joint` | 24–30. The fingers take the weight. Pip’s shell stays rigid. |
| 02 Anticipation | Let the eyes lead. Gather against the action. | `anticipate` | 17–24. The glove lifts before the drop. |
| 03 Staging | Leave room between the actors. Give the reply a separate beat. | `separation`, `listen` | 35–54. Pip calls before Oru answers. |
| 04 Straight ahead and pose to pose | Chart the extremes and the turn. Animate small irregular details forward. | `plan`, `inbetween`, `flutter` | 20–33. The wing folds at the wrist. |
| 05 Follow through and overlap | Follow from root to tip. Keep the tip attached as it passes rest. | `drag` | 24–43. The earring and crest settle at different times. |
| 06 Slow in and slow out | Change the spacing at a rest. Carry speed into a collision. | `distanceFraction` | 16–38. Compare landing with recovery. |
| 07 Arcs | Place the pivot. Apply spacing along its orbit. | `swing` | 55–71. Trace the glove and both feet. |
| 08 Secondary action | Give the small gesture an intention. Let the main idea lead. | `gesture` | 46–88. Oru curls the fingers beneath the perch. |
| 09 Timing | Keep accents and contacts on time. Use fewer drawings for a thought. | `performanceClock`, `exposureRows`, `filmRows` | 59–62. She pauses. Pip moves next. |
| 10 Exaggeration | Increase the displacement around a rest. Check the joint limit and the duration. | `push` | 82–104. Save the wide smile for the release. |
| 11 Solid drawing | Project the surfaces at each pose. Recompute depth and visible contours. | `section`, `portraitRig`, `nasalSilhouette`, `lidStop` | 49–81. Check the [far eye and bridge](../../svg-agent-draw/references/head-construction.md) and the plates in the bow. |
| 12 Appeal | Simplify trim at the smallest viewing size. Keep the characteristic shape. | `characterDesign` | 38. The crest, eye, goggles and pendant remain distinct. |

Use the named functions with `learned['01']` through `learned['12']`. The public namespace is `actingMotion`. These rules came from the supplied transcript and a finite SkillOpt search on practice shots. Treat them as starting values. Decide whether the result reads from the drawings.

## Build a common clock

A beat sheet uses zero-based frames. `keys` lists exact cues. Each `fast` pair includes both ends. `waits` gives the drawings to hold when there is space. Each new exposure reads a single source pose. Keep atmospheric cycles and sound on the original clock.

```sh
node --import tsx scripts/twelve.mts plan examples/home/clock.json NEW.json
node --import tsx examples/home/check.mts 12 NEW_FOLDER flat line silhouette
node --import tsx examples/home/home.mts NEW_SHOT
```

`source[f]` is the SVG pose for frame `f`. `rows[f]` is the corresponding OpenToonz source row. Both arrays start at index zero. Resolve a contact from the two projected points on each exposed pose. Use `approach` only through the intended approach, pin and release. Verify the distance in the composed image.

## Hand off to OpenToonz

Use `agent/acting.py guide` in the OpenToonz AI checkout for the same notes in Xsheet rows. Its `plan` command accepts the same beat sheet. Its `retime` command can apply a map once to named columns of an unretimed sheet. Keep linked actors together. A sheet exported from a timed film already contains its holds.

```sh
python3 agent/acting.py plan beats.json NEW_CLOCK.json
python3 agent/acting.py retime source.json NEW_CLOCK.json NEW_SHEET.json Hand Bird
python3 agent/acting.py build NEW_SHEET.json Take/scenes/Take.tnz
python3 agent/acting.py audit NEW_SHEET.json Take/scenes/Take.tnz
```

The operator expects numbered, full-camera PNG drawings with 120 dpi metadata and an optional matching WAV under `Take/inputs`. Each array in `columns` lists one-based drawing numbers. The agent guide `agent/ACTING.md` gives the format. A readback checks the Xsheet. Render the saved scene with `agent/ot.py` and inspect the resulting frames. See `examples/home/README.md` for the source, the twelve passes and the exercise protocol.
