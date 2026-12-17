# M100 · Restore hidden artwork

The optional image workflow can now repair a [registered drawing](M99-SEMANTIC-PARTS.md) and test movement. The author supplies the curves, protected bounds and pose ranges. All new paint remains **inferred** until an artist approves it. This step does not generate another image or install a production skill.

## Reproduce the study

Use the original accepted local job. The [mascot repair plan](../examples/image-rig/mascot-repairs.json) is bound to the SHA-256 of its M99 drawing. Choose a fresh run name.

```sh
S=optional-skills/svg-agent-image-to-rig/scripts/image-rig.sh
"$S" doctor
"$S" repair mascot/v1 --parts m99 --plan examples/image-rig/mascot-repairs.json --run m100 --study sleeve
```

Omit `--study sleeve` for an ordinary repair. See [the repair guide](../optional-skills/svg-agent-image-to-rig/references/repair.md) for fields and units. Without the private artwork, run `node --test test/image-rig/*.test.mjs` for synthetic eye, joint, rollback and CLI tests.

## Inspect the result

Open `review.html` in the returned directory. The page contains the drawings and runs offline. Keep it private if the source is private. Move the slider to each extreme. Show the coverage map. In Hidden layers, compare the first and second samples. In Nia · reach, hold any pose and switch to Extra elbow. Compare the upper sleeve while the shoulder, elbow and wrist stay fixed.

| Files | Purpose |
| --- | --- |
| `coverage.json`, `plan.json` | Sample values, declared limits, input and result hashes, protected comparisons and measured failures. Check `pass` separately from command success. |
| `repaired.svg`, `layers.json` | Editable composite and ordered vector groups. |
| `history.json`, `restored.svg` | Previous group bodies and paint order for each patch, and the original drawing recovered by reverse replay. |
| `poses/`, `maps/` | Each sampled SVG and one union map per movement. Red marks gaps. Mint marks covered areas. |
| `controls/`, `sleeve/` | Hidden surfaces before and after repair, fault samples, original and repaired reach poses, contact maps and patch histories. |

## Measurements

The mascot uses eight vector patches. Each comparison checks changed layers in isolation and the composite at 1254 × 1254. No pixels changed outside the declared bounds. Reverse replay checked both hashes for every edit and recovered the original bytes. To revise an individual repair, edit a copy of the plan and replay it against the same parts run. Earlier runs remain intact.

| Motion | Samples | Tested range |
| --- | ---: | --- |
| Blink | 6 | Open through fully closed |
| Gaze | 6 | 0 to 143 px right and 42.9 px up, with the upper lid following |
| Mouth | 5 | −9 to +10 px vertically |
| Dials | 10 | −38° to +38° each |
| Antennae | 10 | −20° to +20° each |
| Flame and ember | 5 | Full opacity to zero |

All 42 samples passed. The maps count alpha changes of at least 128 behind unobstructed edges. Support needs alpha of at least 248. A specified flat color also checks fully exposed pixels. Each antenna must share at least 20 pixels with the front cap in a 13 × 13 window. The minimum observed counts were 117 and 98. The separate plate check found 389 mismatched shell pixels and 429 screen pixels before repair. All seven sampled regions passed after repair.

The eye globe stays fixed. The white and pupil share an opening. A complete lid drawing covers the underlying paint at closure. Removing the white and pupil groups changed zero closed-eye pixels in both resvg and Chromium. The upward pose retained visible pixels from each pupil. The flame and ember had zero remaining paint at full removal.

The [original sleeve study](../examples/image-rig/tech.mjs) samples 13 poses. Isolated layers must share ink and the front layer must conceal the underlying layer at the contact. Jaw, collar, nose, cuff and hand each require at least 14 of 17 points and all five center points. The shoulder requires all three points. Every sample passed. The visible sleeve edge lay 49–50 px from the upper arm axis. A deliberately bent sleeve with identical pivots measured 97–98 px. All 13 faults exceeded the 65 px limit for this drawing.

These measures cover the declared samples. A different silhouette needs its own checks. Inspect intermediate frames and combined actions again during [M101](PHASE-9.md). The current mouth shift tests the backing. The performance still needs an authored smirk and an animation handoff.
