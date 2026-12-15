# M85.1 · Motion skill evaluation

**Development baseline, 15 December 2026.** The evaluator can bind a take to a frozen skill, check the render and reject a regression. Independent performance ratings are open. No trainer run or skill promotion took place.

## First captures

Four small original studies isolate one editable decision each. Each uses a 480 × 270 Film v1 shot at 24 fps for 32 frames. The local author knew the briefs and made the artwork and edits in the same session. The final captures reran those edits on the frozen build. Do not use the replay times to compare authors.

| Checkout skill | Decision | Verified contact frames | Peak gap in pixels |
| --- | --- | ---: | ---: |
| svg-agent-draw | Draw a sleeping heron, including the planted foot | 32 | 0 |
| svg-agent-rig | Choose an axle for a brass fish under rotation | 32 | 0.000036 or less |
| svg-agent-animate | Jump and land on the second lily at frame 21 | 11 | 0.000022 or less |
| svg-agent-direct | Reveal a sailboat after the beam sweeps | 32 | 0.000025 or less |

All 128 forward frames matched the reverse seek in both PNG bytes and trace data. The 107 protected contacts passed. The four training skills came from the working tree on `d122dcf`, including a local change in the animation instructions. The stored SHA-256 values identify the actual text. The installed copies are never written.

Two negative controls exercise different failures.

- Moving the fish pivot produced an 18.19 px error. The evaluator rejected it.
- The first jump went below the picture even though the foot landed accurately. The motion y axis points up. SVG points and camera y point down. The corrected arc keeps the frog in the picture. The test now rejects a lost subject landmark on frames 13–17 even outside the landing window.

Both decisions restored the frozen bytes. During development the heron also had a duplicate layer name. The parser rejected it before rendering. Chromium initially changed some raster values while seeking the fish backwards. The capture now disables GPU and partial rasterization and keeps the exact comparison.

## Reproduce the local checks

Use the checkout's Node dependencies, Playwright Chromium and Python 3.10 or later. The direct tests do not need SkillOpt or a provider key. Use a new output directory.

```sh
python3 -m unittest skillopt_bench.test_motion
python3 -m skillopt_bench.motion_smoke out/m851-controls
```

Open `out/m851-controls/review/review.html`. The commands use `examples/performance/phase-7/skills/train.json` and `controls.json`. The smoke run has synthetic non-training records solely to test the store. Its scripted answers cannot qualify for selection. The tests also use synthetic ballots. Never include them in a visual evaluation.

## Operate a private evaluation

Use a trusted custodian process. Give an author only its request, an isolated tool checkout and the specified skill resources. Give the viewer only the single HTML file. Keep the private store, answer keys, production library and optimizer apart. File permissions and hashes detect drift in a trusted local workflow. They do not authenticate an agent or enforce isolation against another process with the same account.

1. Prepare three JSON arrays in the format of `train.json`. Use all four roles in each. Assign unique lowercase IDs. Give related drawings, scripts, variants and derivatives the same `family` and `source` lineage. The freeze rejects cross-split lineage and identical scene data. Inspect near duplicates manually. Use new private material for consequential tests. Exclude M95, the M94 rehearsal and all public controls.
2. Freeze the store before any editing. Use the same declared model and budget for every matched pair. Preserve the store and record the author environment separately. Use a fresh store if the code or a skill changes. Supply proposed text with `--skill` instead of editing checkout files.
3. Create a request. Start a fresh author session with the frozen request. Write its answer atomically to `response.json` beside `request.json`. Use `--mode independent` only when the operator actually enforced independent execution. Default mode is assisted. The author ID, session and procedure need independent verification. A ticket prevents accidental reuse of a previous response.
4. Run `capture`. Keep every failed run and use a new request for a repair. A malformed response or failed render cannot produce an eligible decision. Record the reason and prior run ID in the corrections. The response file timestamp measures turnaround from issuance, including waiting. The separate render time excludes authoring.
5. For a matched validation trial, repeat with a candidate. Compare all cases for that role. Keep the same renderer, model, build, time budget and scoring policy. Do not give the optimizer private cases or individual validation outputs.

```sh
python3 -m skillopt_bench.motion freeze "$STORE" "$TRAIN" "$VALIDATION" "$SEALED" --model "$MODEL" --budget 1800
A=$(python3 -m skillopt_bench.motion request "$STORE" validation animate --mode independent)
# Deliver each request and collect fresh responses before capture.
python3 -m skillopt_bench.motion capture "$A"
B=$(python3 -m skillopt_bench.motion request "$STORE" validation animate --skill "$PROPOSAL" --mode independent)
# Deliver each new request to a different session.
python3 -m skillopt_bench.motion capture "$B"
python3 -m skillopt_bench.motion blind "$STORE/comparison" "$A" "$B"
# Save the independent viewer's export to "$STORE/comparison/ballot.json".
python3 -m skillopt_bench.motion decide "$STORE/comparison" "$A" "$B"
```

The renderer takes structured JSON. The only editable field is a list of filled paths, a rigid pivot, a set of motion keys or camera keys. It never executes author code. The frozen task owns the landmark coordinates, timing and tolerance. Inspect `film.json`, `trace.json`, the PNG sequence and `receipt.json` together. A valid point does not guarantee a good silhouette. These shots require continuous visibility of the subject mark. Use different checks for planned occlusion, deformers, mesh animation or complex acting.

### Blind review and rollback

The anonymous page shuffles clips and omits skill text, run IDs, briefs and file names. Play once at normal speed. Record an unaided reading. Then inspect individual frames. Rate each category from 0 to 5. The weighted sum divided by 500 gives a score in [0,1]. Acting carries 25%, timing 20%, drawing 20%, physical credibility 15%, staging 10% and efficiency 10%. Mark uncertainty when the clip or work record cannot support a rating. A ballot with uncertainty cannot select a candidate. Include the artist's hand shape, eyelid, torso and weather corrections in future production reviews.

A missed contact, lost mark or seek mismatch rejects the trial regardless of a score. A missing ballot on otherwise valid work leaves the comparison pending. A weaker dimension on any case, a tie, a reused session, an unchanged film or an unmatched trial cannot win. The local `selection.md` returns to the incumbent on rejection. `decision.json` records the reason and hashes. Even a positive decision authorizes only a rehearsal. It does not install a skill. Confirm a rejected selection with `cmp "$STORE/animate.md" "$STORE/comparison/selection.md"`.

### SkillOpt interface

Use the existing Microsoft SkillOpt pin `61735e3922efc2b90c6d6cab561e62e98452ca90`. Pass `MotionAdapter(store, role)` from `skillopt_bench.motion_adapter` to the trainer. Keep `eval_test=False` and `test_env_num=0`. The adapter uses the same filesystem protocol above. A separate trusted operator or service must supply fresh responses and independent ballots. Publish them by atomic rename. The adapter waits up to 1,800 seconds by default and never substitutes saved answers.

Training yields per-case evidence and conversations. The trainer receives only a single aggregate row for `valid_seen`. `valid_unseen` fails closed. Keep the trainer's output directory separate from the store. Review proposed changes for encoded answers or weakened checks. The training score cannot replace the paired decision. The composition replay adapter retains its original restrictions.

Before the M94 sealed evaluation, an independent custodian must approve and lock four skill files in draw, rig, animate, direct order. Use `python3 -m skillopt_bench.motion lock "$STORE" "$DRAW" "$RIG" "$ANIMATE" "$DIRECT"`. Each role permits one independent `request` with the `sealed` split and the matching file. Retire exposed material. Do not feed sealed outputs into optimization.

## Next checkpoint

M86 adds acting beats and intentional holds. M89.1 should retest unchanged skills on that newer engine before running the first targeted optimization. The small studies here verify the evaluation workflow. They cannot establish performance on unfamiliar characters or a complete short.
