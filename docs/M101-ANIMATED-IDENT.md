# M101 · Hot Signal

The Poorly Supervised TV mascot now has an editable, silent two-second ident. A new optional `bind` command takes a [verified repair](M100-HIDDEN-ARTWORK.md) and an author-supplied plan. It emits a [standard shot](SHOT-HANDOFF.md). The existing Film engine builds, edits and plays the shot without the image skill.

## Build the study

The [binding guide](../optional-skills/svg-agent-image-to-rig/references/bind.md) describes the general format. The [worked plan](../examples/image-rig/ident.mjs) needs the private mascot job. Use a new run name. Keep the plan and results local. For a public checkout use `node --test test/image-rig/*.test.mjs` with the synthetic fixture.

```sh
S=optional-skills/svg-agent-image-to-rig/scripts/image-rig.sh
J=out/image-to-rig/mascot/v1
"$S" doctor
node examples/image-rig/ident.mjs "$J/repairs/m100" > "$J/ident-plan.json"
"$S" bind mascot/v1 --repair m100 --plan "$J/ident-plan.json" --run m101
```

Copy the returned export to a fresh working directory. Copy `examples/image-rig/pickup.mjs` there. In a production profile with the four standard skills, follow the binding guide through the events check. Open `player/film.html`. The received source uses standard SVG, Motion v1, drawing exposures and local contact probes. The case, dials, shadow and camera stay fixed.

## Performance and edit

| Frames at 24 fps | Action |
| --- | --- |
| 0–7 | Hold the side glance. |
| 8–12 | Open the lids and glance up toward the heat. |
| 13–20 | Compress and flare the fire. Delay the rods until frames 15 and 16. |
| 19–25 | Flinch, shut both lids on 21–22, then reopen. |
| 26–37 | Lift one mouth corner and look at the viewer. |
| 38–47 | Hold the smirk while the fire and ember continue. |

The eyes use complete replacements with independent clip IDs. The flame uses successive Bézier contours with a stationary base. A rigid rotation moves the root or preserves the entire tongue shape. Each rod rotates around its own cap. The fire, eyes and mouth have independent exposure layers.

Run the edit from the working directory. The pickup script checks both holds and shifts only the blink in `exposures.json`. It uses plain Node and the saved source. No provider call, trace, repair or binding is required.

```sh
node pickup.mjs source pickup
"$F" shot build pickup revision
"$F" validate revision/film.json
"$F" render revision/film.json later --fresh-svg --verify-all
```

From the checkout, set `WORK` to the absolute working directory. Keep both render directories, the original events report and the asset manifest for these checks.

```sh
node examples/image-rig/check-ident.mjs "$WORK" "$WORK/checks.json"
node examples/image-rig/review-ident.mjs "$J" "$WORK" "$WORK/review.html"
```

## What the comparison shows

The whole trace preserves the rest image but has no independent controls. The comparison holds it still. The M99 column applies rigid tests to the registered parts at five matching beats. The lids expose stray linework. A rigid mouth has no alternate grin. M101 retains the traced cabinet, then uses the restored artwork and custom drawing banks. The avatar preview uses the same rendered frames as the full shot. The comparison is diagnostic. It does not measure total authoring time.

The original and pickup each passed 48 reverse checks. Closure moved to frames 25–26. Only frames 19–29 changed. The camera and every unrelated motion sample matched. No lossless pixel changed outside the eye rectangle. Minimum sampled overlaps were 117 pixels for the left rod, 98 for the right and 169 for the flame. The maximum projected pivot gap was below 0.001 px at 512 px. These checks use this drawing's scale and palette. The study requires artistic review before any series use.
