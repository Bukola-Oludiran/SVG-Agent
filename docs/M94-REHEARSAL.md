# M94 · Loose Ends

**Rehearsal passed. Skill release failed.** Keep the four existing skills.
The animator delivered two editable eight-second takes with the public
commands. Three of four sealed studies rendered. One failed before review.
There was no second attempt. The independent rehearsal and the sealed test
answer different questions.

## Watch the action

A tailor catches a spool, conceals it and tells a customer “Loose ends?
I don't see any loose ends.” The film uses original vector artwork and
a synthetic guide recorded locally with Kokoro v1 int8, stock voice af_bella.
The [example](../examples/performance/phase-7/retakes/) includes the WAV,
phoneme timings, drawing, exposure sheet, probes, first motion and revision.
The sketch comes from a separate artwork session. The animator received a
brief, faulty source, landmark list, one line, timing data and an isolated copy
of the public tools. The animator had no pilot assets or other trial answers.

| Frame | Decision | Evidence |
| --- | --- | --- |
| 23–27 | Repair a floating spool | The hand and spool markers agree at 24. A transform inside the spool placed its winding 43 px too high. Removing that offset seats the rim behind the front fingers. |
| 61–86 | Keep the loss of visibility | The thumb remains above the tape. Removing the spool still changes frame 72. The same operation changes no pixels on 73–87 or the later samples 102, 132, 170 and 191. |
| 102–159 | Preserve the answer | The WAV starts at frame 102. The animator timed vowel changes against the guide. |
| 162–180 | Delay the last glance by four frames | Four pupil channels move together. Departure, arrival, held endpoint and return move from 162, 165, 174, 176 to 166, 169, 178, 180. |

The second take changes the gold stripe to coral and moves 16 keys. The
clean source rebuild matches the revision. All 192 frame pairs were checked.
Outside the cuff region only eye pixels changed, on 163–168 and 177–179.
The closed lids hide part of the timing change. The PCM and AAC streams
match between takes. See [the edit](../examples/performance/phase-7/retakes/edit.json),
[receipt](../examples/performance/phase-7/retakes/record.json),
[visibility samples](../examples/performance/phase-7/retakes/visibility.json)
and [delivery checks](../examples/performance/phase-7/retakes/proof.json).

The incoming continuous-visibility warning was a planted test. Actual
screen-space checks confirm that fingers and tape cover the contact mark.
A zero gap establishes alignment of the sampled markers. Inspect the nested
drawing, the visible rim, the fingertip and both adjacent exposures before
deciding whether a repair is needed.

## Reproduce both takes

Use Node with the project dependencies, Playwright Chromium, FFmpeg and
ffprobe. Run from the checkout with a fresh output directory.

```sh
export SVG_AGENT_DIR="$PWD"
F="$PWD/skills/svg-agent-direct/scripts/film.sh"
A="$PWD/skills/svg-agent-animate/scripts"
D="$PWD/examples/performance/phase-7/retakes"
OUT="$PWD/output/loose-ends"
mkdir -p "$OUT"
"$F" shot build "$D/source" "$OUT/first"
"$F" shot revise "$OUT/first" "$D/edit.json" "$OUT/revised"
"$A/events.sh" "$OUT/revised/project.json" - "$D/source/events.json" "$OUT/probes" 1280
"$F" sound "$OUT/revised/film.json" "$OUT/voiced" "$D/source/sound.json"
"$F" validate "$OUT/voiced/film.project.json"
"$F" capture "$OUT/voiced/film.project.json" "$OUT/preview" --frames 23,24,27,72,73,165,169,178,180 --fresh-svg
"$F" package "$OUT/voiced/film.project.json" "$OUT/player"
"$F" render "$OUT/voiced/film.project.json" "$OUT/movie" --fresh-svg
```

Open `player/film.html` with its sibling files intact. For the first take,
run the sound and delivery commands from `first/film.json` into new folders.
For the stepped version, copy `source` and replace `motion.json` with
`blocking.json`. The recording of the incoming defect also restores
`transform="translate(0 -43)"` on the inner `winding` group. Leave the outer
mark fixed. This is a negative control. The shipped source has the repair.

### Working across the four roles

- **Draw.** Compare the rest pose, contact, deepest compression and crossing.
  Check the thumb side and silhouette at delivery size. Supply separate front
  fingers and an alternate view if the grip changes depth order.
- **Rig.** Keep landmarks on both the visible surface and its parent. Name
  the visibility owner. Check mirrored bends, moving supports and planted
  feet on the evaluated camera. Inspect seams and load guides separately.
- **Animate.** Write the thought and the protected interval. Block with
  outgoing holds. Inspect the path through contact and the reaction before
  adding secondary movement. Find the smallest failed interval, change one
  cause and replay through settling.
- **Direct.** Review the result muted first. Compare anonymous cuts and
  check both sides of the edit with sound. Use [M90](M90-DIALOGUE.md)
  for new voice timings and [M93](M93-REVISIONS.md) for bound revision
  examples. For general one-shot work, revise the silent parent before
  adding sound. Preserve caption, room and final cue positions or record
  their ripple offsets. Check offline playback after reopening.

### Timing and friction

The first MP4 arrived about 219 seconds after dispatch. The revised MP4
arrived at 314 seconds. The written review arrived at 481 seconds. These
wall times include authoring, author-side waiting and rendering. The art and
voice were prepared separately. No human animator was timed.

The initial inspection needed Vite cache write access. The film help flag
printed usage and returned a failure status. A generator paired exposure
starts with themselves. The builder rejected the zero-length intervals.
The animator corrected the ranges and checked the public audio schema.
A long shell expression failed during playback inspection. The animator read
the button label with Python instead. The animator used local code to
write JSON, draw extra mouth and eyelid shapes, stage negative controls and
compare frames. Public wrappers built, revised, captured and packaged the
films. No unpublished engine command was needed. Three offline players
reached eight seconds. The animator inspected sampled images and listened
to the line. A continuous human performance review is still open.

## Skill evaluation

Freeze the control before evaluating alternatives. This run used engine
`1a87f7b` plus the working copy's pre-existing Kit guidance. All four installed
folders matched. [The version record](../examples/performance/phase-7/retakes/versions.json)
covers every file and executable bit. Another checkout can have a different
bundle digest. The M94 version identifies the verifier. The incumbent texts
stay at their prior revision. Do not install a candidate from this experiment.

```sh
node scripts/rehearsal/verify-bundle.mjs
python3 -m unittest skillopt_bench.test_motion skillopt_bench.test_motion_pairs skillopt_bench.test_skill_release
python3 -m skillopt_bench.skill_release replay
node_modules/.bin/vitest run test/loose-ends.test.ts test/shot-handoff.test.ts
```

The verifier copies an installation into a temporary home, checks its
contents, invokes all four wrappers from both locations and injects drift
only in the temporary copy. The public Phase 6 handoff also ran through
capture, revision, packaging and MP4 output using copied wrappers.

The [four proposals](../examples/performance/phase-7/retakes/patches.json)
come from earlier production failures. With the pinned Microsoft SkillOpt
checkout from [M85.1](M85-1-SKILLOPT.md) on `PYTHONPATH`, run
`python3 -m skillopt_bench.skill_release propose skills output/candidate`
to materialize a separate complete bundle. The run used the offline patch
selector and applicator with one authored proposal per role. No online
trainer ran. Training, rehearsal and sealed inputs stay separate.

### Validation

Ten fresh Codex author contexts produced eight individual and two ensemble
submissions. Each received its task and the assigned skill text. Ensemble
authors received all four texts and could change four fields together.
An independent reviewer rated twelve ordered frames per clip under anonymous
labels. The same reviewer assessed both sides. Scores include an efficiency
bucket based on time from issuance. Dispatch delays affect that bucket.
The [rules](../examples/performance/phase-7/retakes/rules.txt) reject ties,
technical failures, weaker dimensions and unresolved reviews. The complete
bundle required all five wins.

| Scope | Existing / 100 | Proposal / 100 | Decision |
| --- | ---: | ---: | --- |
| Drawing | 84 | 88 | Eligible on this case |
| Rig | 74 | 72 | Both authors produced the same film |
| Animation | 82 | 88 | Eligible on this case |
| Directing | 65 | 67 | Unresolved review and invalid support placement |
| Ensemble | 58 | 67 | Both lost the tracked point on five frames |

The directing fixture placed a support mark outside its painted shape.
The wall covered the reference in both takes. The scores cannot establish
a directing improvement. In the ensemble, the drawing determined whether
the collar point remained painted, the pivot determined its arc and the
camera changed the visible crop. Neither take kept the mark verifiable.
A visible target on the contour can fail a hit test between pixel centers.
The rig comparison also illustrates why speed points cannot select an
unchanged film. One case per role and one reviewer give limited evidence.

### Sealed result

An independent custodian created new cases and locked the four restored
files and rule digest before release. One fresh author session received one
request per role, with 480 seconds for the set. A different blind reviewer
judged the three rendered studies. Drawing, rig and animation passed 52
required contact samples in total and each visual dimension reached at least
three of five. The directing submission used a scale of 3.8. The capture
schema allows at most 3. The request omitted the bound. No film or rating
was fabricated. The failed submission was retained without a retry.

The [decision record](../examples/performance/phase-7/retakes/decision.json)
supports offline replay. It excludes held prompts and answers. All exposed
families are retired. Keep the existing skills and reserve new families
for any future evaluation. The limited cases do not certify general-purpose
facial acting, continuous deformation or performance on a complete episode.
The pilot supplied no assets or optimization feedback.
