# Exact-time SVG interaction evidence

Implemented in `SVG-Agent/scripts/motion-events.mts`, with repository skill wrapper `skills/svg-agent-animate/scripts/events.sh`. It uses the existing real Vite/Playwright `motionCapture` API; no wall-clock animation advancement and no changes to motion semantics. Available equally to baseline and candidate authors.

```sh
bash <skill-directory>/scripts/events.sh \
  /absolute/path/source.svg /absolute/path/motion.json \
  /absolute/path/events.json /absolute/path/NEW-output-directory 512
```

For a native-SVG Studio project, use `project.json -` instead of `source.svg motion.json`. MoonXML input also follows the existing capture loader. Mesh projects fail explicitly: local SVG coordinates cannot measure the fully rendered skinned surface. Optional final argument is square viewport size, default 512; 128–2048 supported. Set `SVG_AGENT_DIR` for another installed checkout. Browser captures may require permission to launch Chromium and bind localhost.

Events format:

```json
{
  "version": 1,
  "points": {
    "tool-tip": {"target": "mallet", "local": [12, 8]},
    "contact": {"target": "workpiece", "local": [30, 40]},
    "planted-foot": {"target": "boot", "local": [5, 11]}
  },
  "events": [
    {"id": "impact", "time": 1.35,
     "pairs": [["tool-tip", "contact"]],
     "supports": [{"point": "planted-foot", "referenceTime": 0.8}]}
  ]
}
```

Points are coordinates in the named SVG element's own authored local coordinate system, before its own and ancestor transforms. Use exact IDs in the loaded SVG, including any authored prefixes. Times are seconds, finite and nonnegative, at most 3600. Event IDs are unique alphanumeric/underscore/hyphen filenames. At least one point and 1–256 events required. Unknown properties, bad point references, missing/ambiguous/non-rendered targets and malformed times fail. Output directory must not exist.

Outputs:
- `<event-id>.png`: actual stage at exact event time, transparent background.
- `events.png`: labeled contact sheet on cream background.
- `report.json`: hashes, original point definitions, event times, screen positions, pair gaps and fixed-reference support drift, viewport, browser diagnostics, and ascending/backward/repeated-seek point agreement within 1e-7 pixels.

Screen positions include the full browser screen CTM, including nested rotation, unequal scale, root fit and translation. At device scale 1, units are capture pixels. Interpret distances at the reported viewport. Point agreement tests geometry, not screenshot equality. Pair gaps are absolute distances, not rest-gap-subtracted distances. Support drift compares the same point to its explicit reference time; it does not infer ground contact or integrate speed. `ok` means deterministic geometry and no renderer/browser diagnostics; a large gap does **not** automatically fail or pass artistic review. Wrong landmark selection can invalidate a contact interpretation. Review event images and actual playback separately; point contact cannot establish convincing weight, clear acting, silhouette, or timing between samples.

