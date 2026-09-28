# Motion skills: pilot status and evidence protocol

`svg-agent-animate` and `svg-agent-direct` completed a small subagent-powered Microsoft SkillOpt pilot on 2026-09-27. Accepted instruction updates are provisionally installed: local visual scores improved .45 → .50 and .40 → .50 respectively, with no design/acting regression. Both remain below the stronger convincing-quality threshold. `svg-agent-rig` remains an authored seed with local smoke evidence.

The pilot used one training and one selection-validation task per skill, all Homesteader. An exploratory reward-calibration follow-up explicitly reused original baseline/training artifacts; candidate validation used fresh authors. Some reviews were identity-aware and all visual timing reviews used sampled images. These results establish neither statistical improvement nor unseen-character generalization. Optional video-render failures are recorded separately from passing primary captures.

[Full pilot evidence and limitations](/Users/bukolaoludiran/Downloads/MyNewPortfolio/motion-demos/skillopt-motion-pilot/README.md). [Animation research](../docs/animation-research/animation-research.md) and [cutout artwork research](../docs/animation-research/cutout-research.md) informed the production assessment. The composition adapter under `skillopt_bench/` is a separate study; its replay scores and subject families do not validate these motion skills.

Microsoft's [Skill Document guide](https://microsoft.github.io/SkillOpt/docs/guide/skill-document.html) describes trajectory-derived additions, modifications, and deletions with validation-gated candidate acceptance. The local composition notes pin upstream commit `61735e3922efc2b90c6d6cab561e62e98452ca90`; the referenced upstream checkout and Python environment were absent when these seeds were created. The pilot subsequently installed that pin and ran the actual trainer through a filesystem bridge served by subagents. Its code, dependency lock and model requests/responses are preserved with the pilot artifacts.

## Development checks

Use source assets independent of the Homesteader migration for skill smoke checks:

1. A hinged flag or antenna on a rotated/scaled parent: discover IDs, author jointed motion, inspect travel and attachment.
2. An intentional detached joint: excessive joint drift must fail the helper; deleting the check is not a repair.
3. A flexible ribbon: build a short chain, exercise positive/negative angles, preserve weights and save/reload.
4. A non-square existing Scopper bundle: retain bone IDs and coordinate scale; do not infer a new skeleton unnecessarily.
5. Unknown targets or malformed input: fail with a useful machine-readable error and no claim of visual success.

These are development smoke cases, not held-out benchmarks. Inspect contact sheets and onion skins; store observations outside canonical skill folders. Hash input files, rendered frames, and the candidate skill when recording a trajectory. Distinguish a helper regression test from an agent successfully using the instructions.

## Future optimization

Freeze separate subject lineages for training and validation before running an optimizer. Keep validation outcomes aggregate-only for proposed edits. Retain negative trajectories and make bounded candidate edits addressing observed reusable failures. Score structural validity/determinism separately from an independent visual judgment of action and attachment. Compare candidates against the same frozen baseline and controls; reject edits that merely encode asset names or benchmark answers.

The capture helper deliberately emits `authority: local-smoke-evidence-only` and `visualReview: pending`. It neither computes a perceptual reward nor promotes skill text. Do not reuse these smoke cases as sealed-test evidence. Any later SkillOpt adapter must follow its applicable authority rules; the existing composition promotion restrictions remain unchanged.

## Reproducible tools

- Validate skill metadata: the skill-creator `quick_validate.py` against each skill directory.
- Unit checks: `npx vitest run test/motion-evidence.test.ts`.
- Capture: `skills/svg-agent-animate/scripts/animate.sh source.svg motion.json <new-outDir>`.
- Rig: `skills/svg-agent-rig/scripts/rig.sh source.svg rig.json <new-outDir> --motion probe.json`.

The repository skill directories are the maintained source. Installed Codex/Claude copies should match those files; do not train in place on the installed copies.

## Subsequent vocabulary update

Transition planning vocabulary was added to the director skill and pose-transition terminology to the animator at the user’s request after the pilot. This is a manually authored documentation update, not another SkillOpt-tested candidate. The recorded pilot scores and hashes describe the preserved candidate snapshots. Film v1 still uses immediate shot cuts; timed transition effects have not been implemented by this update.

## Subsequent animator-first quality pass

The next two-task pass retained a .650 baseline and rejected the .625 candidate. Letter drawing consistency regressed; courier mechanics remained limited. The .80 target was not reached. No candidate instruction update was installed. A tested exact-time SVG event helper and descriptive references were installed separately. [Full results, previews, role limitations and fixed criteria](/Users/bukolaoludiran/Downloads/MyNewPortfolio/motion-demos/animator-quality-pass/README.md). This task set differs from the earlier one-task pilot; scores are not directly comparable.

## Provisional acting workflow

Following user review of the courier reference and the supplied Alan Becker animation-principles transcript, the animator now routes acting and interaction tasks to a pose-blocking workflow: keys, extremes, breakdowns, timed stepped animatics, then spacing and overlap. Simple idle presets remain lightweight. This is a manually authored update, not a SkillOpt-selected candidate or a new quality-score claim. [Study, artifacts, and update hashes](/Users/bukolaoludiran/Downloads/MyNewPortfolio/motion-demos/courier-heavy-study/README.md). The earlier rejected candidate remains rejected.
