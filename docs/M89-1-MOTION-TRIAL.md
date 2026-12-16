# M89.1 · Motion skill trial

**Keep both current skills.** The rig addition, animation addition and combined candidate all lost points on some cases. Neither single change reduced reported corrections. The combined edit tied the current visual score and won a tenth of a point on the time-weighted score. That small change did not meet the no-regression rule.

## Trial record

The build started at M89 `8f048b9` and included the existing local animation instructions. The rig and animation file hashes matched M85.1 and the installed copies. A replay of the M85.1 controls retained all 107 protected contacts. The deliberately shifted pivot missed by 18.19 px. The other control lost the subject on frames 13–17 even though it landed correctly.

Microsoft SkillOpt revision `61735e3922efc2b90c6d6cab561e62e98452ca90` supplied the failure minibatch, edit budget and patch application. A separate Codex author answered the two analyst prompts through a local file bridge. Each prompt contained one public M85.1 training failure. Each proposed one append. The rig edit emphasized the marked joint and the animation edit emphasized camera clearance. The trial used no live optimizer service or automated training loop. No validation work went to the analyst. The sealed M94 material stayed outside this trial.

Eight fresh Codex sessions received the same author instructions and 300-second budget. Each received exactly one skill pair and one set of seven tasks. The authors could calculate but could not preview the render or inspect each other's answers. They supplied pivot and motion keys in a constrained format. The harness supplied the art, automatic legs, camera and supports. The two seeds select proportions, drawing offsets and support travel. They are fixture seeds. Model sampling was not seeded. Both sessions and reviewers used separate contexts on a shared host. This was a development comparison with limited statistical power.

| Skill text | Visual / 100 | Weighted / 100 | Seconds for seed 17 / 53 | Self-reported revisions |
| --- | ---: | ---: | ---: | ---: |
| Current | 69.17 | 69.94 | 63 / 75 | 0 |
| Rig addition | 68.89 | 69.56 | 76 / 71 | 1 |
| Animation addition | 69.17 | 69.64 | 71 / 86 | 1 |
| Both additions | 69.17 | 70.03 | 55 / 78 | 0 |

Two fresh Codex reviewers scored the four anonymous variants in randomized order. Each judged twelve frames per two-second clip. They did not watch continuous playback. At least one reviewer marked six of fourteen comparisons uncertain. They covered walking, overlap and moving-camera shots. Each ballot records an unaided reading, five ratings and observations. Visual scores use acting, timing, drawing, physical credibility and staging in the M85.1 proportions. The weighted score assigns 10% to remaining time as a fraction of the budget. Elapsed time includes dispatch latency. It is a noisy measure of efficiency. The trial allowed one submission. Revision counts come from author notes. They cannot establish how many client retakes a full production would require.

### Visual score change from the current skills

Each cell lists seed 17 then seed 53 in points. The seed spread and reviewer uncertainty are more informative here than a narrow confidence interval from repeated frames.

| Family | Rig | Animation | Both |
| --- | ---: | ---: | ---: |
| Pickup | +3.3 / −2.8 | +3.3 / −10.0 | −1.7 / +1.7 |
| Light carry | −0.6 / +2.2 | −2.8 / +5.0 | 0 / +4.4 |
| Heavy carry | +0.6 / +6.7 | −4.4 / 0 | −8.3 / −3.9 |
| Walk and stop | −2.2 / +6.7 | −5.6 / +27.8 | +10.6 / +13.9 |
| Reach and press | 0 / +2.8 | 0 / 0 | −5.6 / +2.8 |
| Delayed flag | −1.7 / −1.1 | −6.7 / −5.6 | +5.0 / −1.1 |
| Moving camera | −12.8 / −5.0 | −8.9 / +7.8 | −12.8 / −5.0 |

The weighted decision rejects unresolved reviews, any weaker dimension on a matched case, technical failures or unchanged films. The trial writes sandbox selections only. All four rollback files matched their original bytes. All 56 films passed the defined pivot, grip, framing, motion and hold checks. The 1,288 protected contact frames had no misses. Reverse seeks reproduced the measured poses. An independent replay of the same submissions reproduced every captured PNG and measurement.

### What the checks missed

Both reviewers saw a glide in the automatic walk. The trial checked the rivet, grip and final hold. It did not check foot plants. A separate audit found 182 consecutive grounded foot intervals with more than half a pixel of horizontal travel, across all eight walks. The worst interval moved 15.81 pixels. The fixture moved its legs with the body and superimposed a sine wave. The authors did not control that channel.

The separate walker correction anchors each stance in scene coordinates. Each telescoping leg follows its hip and ankle. On the same eight author submissions the correction had zero sliding intervals above 0.5 pixels and no unsupported frames. This is a fixture-specific correction for a mechanical leg. It does not replace the M88 body solver. The original clips and ballots remain unchanged. For M94, add planted-foot and visible hand-contact checks, allow a controlled repair round and use fresh families. Examine grip occlusion, stiff forks and differences between empty and loaded posture. The current developer cases are public and retired from future validation.

## Reproduce the decision

The [development record](../examples/performance/phase-7/motion-trial/) holds the proposals, application reports, anonymous order, technical receipts, two ratings, decision and post-trial measurements. Recompute the score without a provider, SkillOpt or Chromium.

```sh
python3 -m skillopt_bench.motion_pairs rescore examples/performance/phase-7/motion-trial
python3 -m unittest skillopt_bench.test_motion skillopt_bench.test_motion_pairs
```

## Run a new development trial

Run from the checkout root with Node dependencies, Python, Playwright Chromium and FFmpeg. Use new output directories and the pinned SkillOpt sources on PYTHONPATH. Keep each author's folder separate. The custodian verifies the skill, task and renderer hashes, author session identity and actual launch times. The filesystem protocol assumes a trusted operator. The text filter is a preliminary check. Inspect each proposed edit for hidden answers and weaker rules.

1. Run `python3 -m skillopt_bench.motion_smoke controls` to build the public control store.
2. Run `python3 -m skillopt_bench.motion_patch controls proposals`. Send only the two request files to the training author. Place the corresponding rig and animate answer JSON files in proposals. Run the command again to apply the reviewed edits to isolated text copies.
3. Run `python3 -m skillopt_bench.motion_trial freeze cohort proposals`.
4. Run `python3 -m skillopt_bench.motion_trial issue cohort 17 base lilac` as the first author begins. Give that fresh author only `cohort/lilac/request.json`. Collect `answer.json` in the same directory. Use a new session and alphanumeric directory name for each combination of 17 or 53 with base, rig, animate or both. These are public practice cases only.
5. Run `node --import tsx scripts/performance/motion-trial.mts cohort/lilac` for each directory. The renderer also accepts multiple directories.
6. Run `python3 -m skillopt_bench.motion_pairs blind cohort`. Give reviewers only the blind directory. Each row in a sheet corresponds to a quadrant of the movie in reading order. Use the ballot format in the development record. Keep individual readings and rating files separate.
7. Run `python3 -m skillopt_bench.motion_pairs decide cohort verdict coral.json slate.json`. Keep the original store for hash checks. Use the archived rescore command when timestamps have changed.
8. Run `node --import tsx scripts/performance/motion-slide.mts cohort corrections` for the separate walk diagnostic. Keep its results out of the scored files.
