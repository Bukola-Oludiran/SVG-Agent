# SkillOpt × Bench composition

For motion work, use the separate [M85.1 evaluator](../docs/M85-1-SKILLOPT.md). Run `python3 -m skillopt_bench.motion_smoke out/m851-controls` to test the renderer, visibility checks and rollback offline.

Pinned upstream: Microsoft SkillOpt commit `61735e3922efc2b90c6d6cab561e62e98452ca90`
(MIT), installed only in `.venv-skillopt`.

The current adapter is deliberately **replay-only**. It converts frozen independent blind-review
trajectories into SkillOpt `hard` and `soft` rewards and reflection conversations. It is useful for
testing schemas and drafting quarantined skill edits, but replay scores are invariant to candidate
skills and therefore cannot authorize promotion.

The included baseline/repair/repaired files all share one concept lineage. Their directories named
`train`, `val`, and `test` exercise SkillOpt's loader API only; they are not held-out evidence.

Run the provider-free smoke:

```sh
.venv-skillopt/bin/python -m skillopt_bench.smoke
```

The live rollout bridge now:

1. stages a frozen author job against a durable candidate;
2. creates a new anonymous raster evidence ID;
3. obtains a fresh blind-viewer report and separate adjudication;
4. computes reward from the immutable Bench decision;
5. emits quarantined rollout evidence for the optimizer;
6. stages improved Markdown under `candidate/`; never writes canonical skills automatically.

## Live subagent bridge

`npm run bench:skillopt:bridge` implements the file handoff used by the Codex root orchestrator:

```text
create
  → awaiting-author
prepare-evidence
  → awaiting-viewer
record-viewer
  → awaiting-adjudicator
record-adjudication
  → complete
```

Every live review gets a fresh random 128-bit evidence ID. The private linkage binds the candidate
skill, pinned plan, initial/final SVG, final IR, author result, renderer options, exact primary and
thumbnail PNG hashes, viewer prompt, and threshold set. Pixel hashes are revalidated before viewer
and adjudicator submissions are accepted. The final immutable bundle binds the report,
adjudication, deterministic decision, and SkillOpt rollout result.

The first live smoke is under `output/skillopt-subagent-live-smoke-v1/`. It completed with
`hard: 0`, `soft: 0.591`: the blind viewer recovered a coherent weather-vane figure but not the
promised split seed pod or containment. This is a valid negative live trajectory.

The typed-proposal smoke is under `output/skillopt-subagent-proposal-smoke-v2/`. Its one structural
patch passed the independent worker and made the route panel, dial, mast, and ground contact
legible, but the anonymous viewer still read the shell as a bird-like mechanical figure and the
top arrow as detached. The deterministic gate rejected it with 11 findings. This is a second valid
negative training trajectory, not held-out or promotion evidence.

### Authority boundary

The bridge emits only `authority: quarantined-evidence-only`. An upstream SkillOpt
`best_skill.md` remains an optimizer artifact and must never be copied into canonical skills by
this adapter.

## Frozen family protocol

`npm run bench:skillopt:protocol` creates the first lineage-audited family protocol under
`output/skillopt-composition-protocol-v1/`:

- train: Surreal Assemblage, Y2K, Steampunk, Monoline;
- validation: Rubber Hose (positive control), Art Nouveau;
- sealed test: Blueprint (structural control), Baroque Drama.

The optimizer manifest exposes all four training cells but only aggregate hashes and counts for the
held-out partitions. This is a family-transfer study, not decision-grade subject generalization:
all eight cells share the Seed Courier brief lineage. Canonical promotion therefore remains
impossible until an independently authored second-subject protocol passes.

The candidate composition skill is answer-neutral: the protocol rejects benchmark terms such as
the study subject, container, and setting names.

## Untrusted author boundary

`createSkillOptAuthorPacket` gives an author only a candidate skill, pinned plan, durable base IR,
and bounded constraints. The author returns a typed patch proposal. The provider-free
`bench:skillopt:author-worker` then validates canonical hashes, applies the proposal through the
sole patch channel, rechecks semantic commitments, compiles, and rasterizes it.

This is the enforceable broker/worker shape, but a Codex collaboration subagent still shares the
repository filesystem and is **not** an OS security boundary. Its rollouts remain quarantined. For
an authoritative run, invoke the model through a broker that provides only the author packet and
run the worker in a networkless container or host sandbox with only its staged inputs and output
directory mounted. Prompt instructions and `workspace-write` alone do not constitute isolation.

Ed25519 role attestations bind the job, role, model session, prompt, input bundle, output, and nonce.
The private signing key must remain orchestrator-owned and outside the author mount.

## Promotion boundary

`bench:skillopt:promotion-check` is a fail-closed, read-only decision service. Protocol v1 always
returns `eligible: false` and never writes canonical skills. It reports missing held-out
improvement, positive-control non-regression, one-time locked-test success, second-subject
generalization, independent approvals, or contamination. `best_skill.md` is never canonical.

Remaining work before a decision-grade promotion trial:

- author and freeze a second, genuinely different subject lineage;
- run live training and aggregate-only validation through an externally isolated broker/worker;
- integrate the Ed25519 attestation check into every live bridge transition;
- release the locked test exactly once after the candidate is frozen;
- obtain two independent human approvals before adding a promotion-capable protocol version.
