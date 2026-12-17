# M103 · Night Shift continuity

Start with the [M102 booth design](M102-NIGHT-SHIFT.md). The original acting study remains reproducible. In this revision, Nia has a new front head and a new first breakdown. The head turn changes the relative size, visibility and order of the ear pads. The original side cup and puff now appear only in the three side views. Every head exposure owns the entire silhouette. The neutral head check runs before the three camera crops and light washes.

## Rebuild

Run the M102 intake steps through the reviewed `sheet` trace. Reuse a matching accepted job if available. Run these commands from the checkout with a fresh run name and a new scratch directory. Use the same Node, dependencies, fonts and Chromium for pixel comparisons. The local reference run used Node 26.3.0 and Chromium 149.0.7827.55 on macOS.

```sh
set -eu
P=examples/image-rig/continuity
S=optional-skills/svg-agent-image-to-rig/scripts/image-rig.sh
J=out/image-to-rig/nia/v1
WORK=$(mktemp -d)
WORK=$(cd "$WORK" && pwd -P)
T="$WORK/take"
export SVG_AGENT_DIR="$PWD"
F=skills/svg-agent-direct/scripts/film.sh
A=skills/svg-agent-animate/scripts/events.sh
node "$P/plan.mjs" "$J" > "$WORK/plan.json"
"$S" perform nia/v1 --trace sheet --plan "$WORK/plan.json" --run m103
cp -R "$J/performances/m103" "$T"
"$F" shot build "$T/source" "$T/original"
"$F" validate "$T/source/film.json"
"$F" package "$T/source/film.json" "$T/player"
"$F" render "$T/source/film.json" "$T/movie" --fresh-svg --verify-all
"$A" "$T/original/project.json" - "$T/source/events.json" "$T/contacts" 384
node "$P/check.mjs" "$WORK/plan.json" "$T" "$WORK/checks"
```

The [reference](../examples/image-rig/continuity/reference.json) pins the candidate plan, cuts, and ordered 1000 px PNG digests. It records the permitted angles and head roll. The checker never updates it. A mismatch requires review of the preserved output and reproduction in the pinned environment. A new reference requires an explicit review decision. Do not use an artistic approval from a different version.

## Interpret the report

- Check all 144 forward frames against reverse seeks. The 500 px browser pass compares all 144 frames for each independent branch. The report lists only nonzero differences. Mean error includes all RGBA channels and the entire frame. Bounds use an exclusive right and bottom edge.
- Protect all pixels outside the cuff, the eye region in the close shot, or the two grip bounds. Round the stroke bounds out to full pixels. The replacement grip runs from frame 65 through 105. The two-frame blink delay leaves the original mouth change at 32. Extending the nape behind the skull must produce zero visible changes.
- Check each isolated head for silhouette drift, interior holes, missing eyes and duplicate eye shapes. Check the live exposure count for the face, grip and light. A repeated frame surrounding a different frame or a head pivot jumping more than three screen pixels and snapping back triggers review. These checks cannot judge all line tangencies or anatomy. Scrub both ways through frames 13–23 and 129–143.
- Compare each inverse patch and rebuilt film with its parent. The four edits use separate copies of the same plan. Keep the original source and changed frame reports together.
- Player startup is the elapsed time to a visible SVG. Dropped frames are missing timeline positions sampled on browser animation callbacks. This is a local playback estimate. Host peak memory covers the render process. The render duration is the sum of the recorded stages.

## Release checks

Use the [host test instructions](../test/image-rig/README.md) to run all image-rig tests. The negative controls write only inside a temporary fixture. The recovery test rebuilds an animated project at all three installation states. Keep the optional skill isolated.

For the private production check, supply the archive root that contains the original `outputs` and `work/pilot` directories. The runner reads the local snapshot, checks protected bytes before and after, loads the saved projects into memory, compares the audio samples and decoded video timing, and rerenders both sides of every cut plus selected actions. Keep the resulting report and mismatch images private.

```sh
node "$P/episodes.mjs" "$ARCHIVE" "$WORK/episodes"
```

An absent archive leaves this check pending. Compare the production skill bundle, installed script, wrappers and protected checkout with the local M97 inventory before and after the run. Never refresh a reference to fix a mismatch.

## Exception record

There are no new accepted exceptions. The prior Episode 10 reverse-seek difference at frame 24 remains in its original record, one of 170 checks. This run checks the forward image at that frame. It does not replace the historical reverse check. Preserve the original report and record any new failure separately with version, frame, cause, reviewer and decision. Hold distribution for unresolved failures. Visual approval of the new head remains with the artist.
