# Optional image intake checks

Use Node 24 or later with the repository dependencies. Run from the checkout.

```sh
node --test test/image-rig/*.test.mjs
```

For the host check, set `IMAGE_RIG_CODEX` to an absolute Codex CLI path with `debug prompt-input` support. Run the same command. Check that zero tests were skipped. The host test renders model input locally. It uses a temporary profile and sends no prompts to a model. Its positive control enables implicit selection only in that disposable copy.

The isolated fixtures copy the five existing skills when available. A checkout without the separate script skill reports this limitation. The four M96 wrappers must always match. The recording stub tests the explicit route and generation contract. It does not evaluate how a live model interprets prose.

The tests use local generated PNG fixtures. Keep private inputs and real episode proofs out of this folder. For a release, separately compare the local production baseline in the Phase 9 plan.
