# Read the evidence

The helper uses a temporary loopback Vite server and headless Playwright Chromium, then closes both. No API key or model call is required. The checkout needs its npm dependencies and an installed Playwright Chromium; set `MOTION_BROWSER_CHANNEL=chrome` to use installed Chrome instead. It does not install browsers automatically.

The source, motion, and optional rig/joint inputs are hashed. A capture directory containing `report.json` is not overwritten. Reports are `local-smoke-evidence-only`, not SkillOpt training, independent review, held-out validation, or promotion evidence.

- `rest.png`: authored pose before animation.
- `frame-*.png` and `frames.png`: fixed-time poses and labeled contact sheet.
- `onion.png`: translucent composition of the sampled poses. Use it to spot drifting attachments or unexpected arcs.
- `travel[].maxDisplacementPx`: maximum sampled landmark distance from rest, not total path length. SVG measurements use fixed local bounding-box landmarks transformed to screen space. Mesh measurements currently cover skinned vertices before part/group transform tracks; the report explicitly labels that limit.
- `joints[]`: rest gap, maximum gap, and excess gap over rest. An excess below one pixel is the smoke gate, not proof that an already-separated rest joint is correct. Inspect `restGapPx` too.
- `deterministic`: last-frame landmarks agree after seeking backward and forward again. This does not prove a seamless loop; inspect the intended loop seam separately.
- `diagnostics`/`browserErrors`: any entry fails the smoke gate. A static WebGL fallback is not valid motion evidence.
- `paths[]`: for each part that moved more than 2 px, `chordPx` (distance between its two furthest sampled positions) and `arcRatio` (how far its path bows from that straight line, as a fraction of it). Near 0 is a straight path: correct for a bob or a designed mechanical slide, mechanical-looking for an organic swing, reach or head turn.
- `principles`: computed from the compiled motion, not the browser. `volume[]` lists scaled parts: `preserved` (squash with constant area), `single-axis` or `both-axes`, with `maxAreaChange`. `twinning[]` lists parts on different pivots whose displacement channels move identically. `holds[]` lists stretches of at least one second in which no keyed track or sequence travels visibly (2 px, 2°, 2% scale, or any visibility swap), each marked `opening`, `middle` or `ending`. Presets and follow-through are ambient, so they don't count, and a clip made only of presets reports none. Motion outside the frame still counts, so check that the opening action is actually on screen. `warnings` restates these findings in words; an ending hold is only mentioned when it passes two seconds, because a held button is often deliberate. They are warnings, never failures: breathing legitimately changes volume, and two parts can deliberately move as one.
- `exaggerate`: present when the capture used `--exaggerate <factor>`, which scales every displacement from rest (presets, keys and sequence values; timing unchanged; opacity clamped). Compare factors in separate directories, then write the chosen amplitudes back into the motion file; the flag never edits your input.
- `visualReview:"pending"`: the helper never grants itself perceptual approval. Inspect images and state your judgment separately.

Automatic SVG checks cover inferred `joint` pivots and shared box pivots. Add explicit anchors when the relationship is not encoded in the motion:

```json
[{"id":"arm-shoulder","part":"arm","anchor":"torso","partPoint":[0,0],"anchorPoint":[0.2,0.1]}]
```

Pass `--joints joints.json`. Points are in each element's **authored local SVG coordinates**, not screen pixels. For meshes, parent-tip/child-pivot gaps are measured automatically; a rest gap may be intentional in imported rigs, so interpret it with the source.

A technically valid but visually weak result needs an authoring correction, not a loosened test. Reuse only the general lesson in a skill revision. Preserve failed evidence alongside successful captures rather than replacing it.

For native SVG contact, held-prop, or planted-support measurements at exact times, use [event probes](event-probes.md). These diagnostics include full screen transforms. Repeated point agreement verifies sampled geometry, not pixel-identical rendering or artistic quality. Mesh screen probes are not supported by this helper.
