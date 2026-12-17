# M104 · Can a new author animate a traced asset?

**Recommendation.** Use the native drawing skills for new characters and simple mechanical props. Keep [image-to-rig](../optional-skills/svg-agent-image-to-rig/SKILL.md) available by explicit request for editing a supplied PNG. Both independent authors exported the requested controls with that workflow. Neither trial showed an advantage over native drawing. Keep existing episode production on its current route.

## Trial design

Six fresh Codex authors each received one PNG, a brief and an isolated copy of the applicable tools. Nobody received the drawing source or other attempts. The authors worked with M104.1. The earlier mascot and Nia studies stayed out of the trial. An independent reviewer for each subject scored anonymous rest images and contact sheets. The reviewers did not see the method, author, timing log or test results. They compared ten frames per take. The automated comparison covered every frame.

The [frozen protocol](../examples/image-rig/transfer/protocol.json) sets the actions, protected areas and thresholds. Each author delivered two 320 × 320 shots, 36 frames at 24 fps. The second delays the same action by four frames. A passing result needs at least 4 of 5 on each visual measure, no critical defect, a working export, and a local timing edit. A speed claim requires at least 20% less active time with no lower quality. A quality claim requires at least one additional point with time within 10%. One author per cell cannot establish general productivity.

| Subject | Method | Identity | Motion | Edit | Estimated seconds | Outcome |
|---|---|---:|---:|---:|---:|---|
| Meter | Native | 5 | 5 | 5 | 171 | Preferred |
| Meter | Whole trace | 2 | 5 | 5 | 197 | Critical outline breaks |
| Meter | Optional | 4 | 5 | 5 | 267 | Passed, uneven marks |
| Owl | Native | 5 | 5 | 5 | 242 | Preferred |
| Owl | Whole trace | 4 | 3 | 5 | 230 | Weak reopening |
| Owl | Optional | 5 | 4 | 5 | 288 | Passed, partial lid needs work |

Active seconds are author estimates including local commands and review. The native meter, whole meter and whole owl runs resumed after an interruption. Authors excluded about 147, 123 and 141 seconds respectively. There were zero generator calls and zero generation charges. Model compute costs were unavailable. The [trial record](../examples/image-rig/transfer/results.json) retains the individual ratings and preferences.

## What happened

- **Native.** The meter author drew the mechanism and retried two inspections after a cache permission failure. The owl author made two contour correction passes and used static proofs when a configuration file was missing in the isolated checkout. All final films were rebuilt with a complete standard checkout.
- **Whole trace.** Authors could rearrange, clip and transform traced curves without painting new shapes. The meter author split the hub and shaft with clips. An invalid named preset and a cache error required retries. The owl author reused painted shapes as lids. A help probe and the first inspection failed. The blink appeared open at frame 16 even though pixels still changed. Both traces met the timing test. Neither passed visual review.
- **Optional meter.** The first parts run needed review. The author corrected the case, hub and needle. A support check rejected the front cap as backing. The second repair passed. Minor distortions remained in the ticks and lights.
- **Optional owl.** Two part plans failed local pupil checks. A repair attempt on the failed result was rejected. A tighter mask, inspection and approval cleared the check. The author redrew both eye interiors in the copied exposure bank after binding to restore highlights and the fully open pose. Partial closure still needs a clearer lower lid. Both optional authors used a local palette fallback when a PNG library was missing.
- **Production control.** A separate author used normal Film validation and inspection on read-only copies of Episode 4. Frames 37–77 stayed in OneSock. Both reference hashes were unchanged and no optional job appeared. The standard host visibility tests also cover ordinary episode, acting and reference requests.

The coordinator rebuilt all 12 projects without the optional package. The 432 forward images passed reverse-seek checks. All six revisions retained the same artwork and matched the original pixels four frames earlier with the first frame held at the start. Protected pixel changes were zero. Pixel tests alone missed the visual defects above.

## Compatibility and usage

| Request | Recommended route | Evidence or limit |
|---|---|---|
| Draw a new character or dial | Native drawing and animation | Preferred for both subjects |
| Convert a PNG into static SVG | Explicit optional intake and trace | Review corners, glints and tiny marks first |
| Animate a supplied part | Optional parts, repair, bind and native edits | Both authors succeeded with manual work |
| Change angle or reveal a hidden surface | Redraw affected shapes and inspect poses | These two trials cover front views only |
| Continue Spin Cycle | Existing production skills | No optional job in the control |
| Generate a new reference | Explicit host reservation | No live generation tested here |

For a static example, request “Use `$svg-agent-image-to-rig` to trace this badge PNG. Stop after reviewing the static SVG.” For a moving example, request “Use `$svg-agent-image-to-rig` to isolate the needle of this supplied gauge. Keep its hub fixed. Deliver an editable shot and a delayed take.”

M104.2 adds command discovery, named trace selectors, local failure details, and guidance on support order and partial eyelids. Replaying both successful plans reproduced their bound source files byte for byte. The final owl used a separate native polish pass. Fresh authors have not evaluated the revised instructions. The skill needs the matching SVG-Agent checkout and dependencies. Install it only in a separate profile. Keep implicit invocation disabled.

## Repeat the checks

Use a new directory. Run the [isolation tests](../test/image-rig/README.md) with the host CLI enabled. The coordinator creates references and withholds the source, results and scoring key.

```sh
export SVG_AGENT_DIR="$PWD"
P=examples/image-rig/transfer
WORK=$(mktemp -d)
mkdir "$WORK/results"
node "$P/references.mjs" "$WORK/inputs"
```

Give each author only the matching PNG as `reference.png`, the assigned method, action and timing, and installed instructions. Require standard `source/` and `revised/` folders. Preserve failed runs. Each method uses its own fresh author. For each completed case set SUBJECT to meter or owl, METHOD to native, whole or optional and TRIAL to that author's folder.

```sh
node "$P/measure.mjs" "$SUBJECT" "$TRIAL" "$WORK/results/$SUBJECT-$METHOD"
```

After all runs, create a new blind packet. Send only the relevant subject folder to each reviewer. Report missing or failed runs separately. Keep the key private until scoring is complete.

```sh
node "$P/blind.mjs" "$WORK/results" "$WORK/inputs" "$WORK/panel"
```
