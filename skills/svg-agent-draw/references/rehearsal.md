# Draw · M55.1

Use `draw.sh` for [MoonXML](moonxml.md) or JSON IR. Keep the compiled SVG, thumbnail and silhouette. Review the black shape before detail. For a different character, use `draw.sh model inspect SVG_OR_PROJECT MODEL` and `draw.sh model bake SVG_OR_PROJECT MODEL PLAN OUT`. See `docs/MODEL-SHEETS.md`.

1. List views per shot and axis, including the turn through the cut. Compare eye spacing, head height, neck pivot, jacket hem and palette against the approved reference. Record anatomical sides before turning.
2. For each used hand, list relax, open, grip and release. Supply the near palm, hidden fingers and exposed thumb for each handle orientation. Draw separate talking mouths and eyelids for the visible side. A mirrored comm or glove needs a new drawing.
3. Save a request for each missing target with yaw, parent, pivot, visible landmarks, mouth bank and reference colors. A nearest view is for blocking only. Never fill a missing entry by renaming its neighbor.
4. In `examples/rehearsal`, `inventory.json` lists approved head angles and grip art. `rehearsal plan` compares these to the turn bank. `supply` checks the reserved SVG against the authored profile. Pass the resulting inventory and its profile hash to animation. The sheet is the full-body reference. The acting bank adds intermediate angles.
