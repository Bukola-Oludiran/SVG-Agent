---
name: svg-agent-image-to-rig
description: Import a PNG or generate a design, trace SVG curves, separate parts, repair hidden artwork and export an editable shot in a separate SVG-Agent job. Use only on explicit request. Episode edits, normal drawing, and reference images alone stay in their existing workflows.
---

# Image intake, tracing and repair

Require an explicit `$svg-agent-image-to-rig` request and a separate asset study. A request for an episode, an acting change, or an approved asset import belongs to the existing production skills. Keep the series, cast, releases and native art untouched. Never infer permission to upload reference material.

Stop after intake for PNG-only work. For a static vector request, continue through trace review. For independent controls, continue to part separation. For movement studies, check the surfaces that the controls uncover. For an editable shot, bind the repaired parts and verify playback with the standard production tools.

For a simple character or mechanical prop, prefer native drawing if the user wants the best animation and has no need for traced source curves. If the user requests tracing, use it for the specified study. Keep the original beside the result. Point out any identity loss before reusing a trace.

## Select the shortest path that supports the edit

Follow [intake](references/intake.md) first. Set `SVG_AGENT_DIR` to the checkout and `S` to this skill’s `scripts/image-rig.sh`. Run `"$S" doctor`. Use `"$S" --help` to list options. Keep one approved source hash. Use fresh output names. The commands below use `lamp/v1` as an example.

1. **Static logo or illustration.** Read [trace review](references/trace.md). Run `"$S" trace lamp/v1 --run first --plan "$PLAN"`. Inspect small features, silhouette and gaps. Stop at the reviewed `static.svg` if no independent movement is required.
2. **Independent controls.** Read [parts](references/parts.md). Run `"$S" parts lamp/v1 --trace first --plan "$PARTS_PLAN" --run study`. Inspect each part in isolation and the restored pose. Resolve pending assignments before handoff.
3. **Motion reveals hidden paint.** Read [repairs](references/repair.md). Run `"$S" repair lamp/v1 --parts study --plan "$REPAIR_PLAN" --run first`. Inspect the coverage maps, extremes and intermediate poses. Keep inferred paint provisional until an artist accepts it.
4. **Angle or overlap changes.** Apply [view checks](references/continuity.md) before adding keys. Draw a replacement silhouette, including newly visible or hidden parts. For a multi-view character handling a prop, follow [performance](references/performance.md). Limit motion to supported views.
5. **Editable shot.** Read [binding](references/bind.md). Run `"$S" bind lamp/v1 --repair first --plan "$BINDING_PLAN" --run shot-v1`. Use the standard production skills on a copy of the returned source. Test playback without the optional skill. Rebuild the requested revision separately and compare protected pixels and control timing.

If a required stage fails, preserve its report. Explain any fallback and which stages it bypassed. Never claim a complete rig from a static trace. Keep the native art and previous releases intact.
