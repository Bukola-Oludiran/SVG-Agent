# M102 · Night Shift

Nia, the booth technician from [M100](M100-HIDDEN-ARTWORK.md), hears a request during a late broadcast. She offers a cup of coffee and waits for the other hand to support it. The study runs for 144 frames at 24 fps. It uses a silent timing chart and an original vector set.

## Art decisions

The selected drawing comes from `reach(0)`. Render it once for intake. The optional workflow binds the accepted PNG and its VTracer reference to a hand-authored plan. The [design module](../examples/image-rig/night-shift/design.mjs) uses the original registered layer boundaries to trace the headset, puff and overalls independently. This example has source cutouts. It does not demonstrate automatic extraction of hidden artwork from a single flat image.

The view library contains three main views and two authored breakdowns with ten expressions each. The control points for the far eye retreat behind the nose. The profile removes that eye, lengthens the nose and replaces the outside jaw contour. The fringe, jaw, lips, lids and pupils needed view-specific drawings. The arm uses two 192 px segments and a continuous sleeve contour. The hand library covers an empty hand, two inward grips and a release. The receiving hand, cup, console and studio are new artwork. The receiver stays off camera from the cuff up.

## Frame chart

| Frames | Beat |
| --- | --- |
| 0–12 | Hold the frontal view, then glance to the right. |
| 13–31 | Cut close. Turn through two breakdowns into profile. |
| 32–50 | Blink, offer coffee and smile. |
| 51–69 | Return wide. Look down, reach and wrap the handle. |
| 70–96 | Lift and extend. Keep the cup level. |
| 97–105 | Both hands support the cup. |
| 106–143 | Let go, withdraw, nod and return to the viewer. |

The late take delays the face turn and ear movement four frames and substitutes the hooked thumb. The head translation, original body timing, cup, receiver, camera and blink stay fixed. Frames 17–26 and 65–105 change. The same x track moves the projected shadow and the cup. The animation checker flags their shared timing. This is intentional. The shadow remains on the desk and fades with lift.

## Rebuild from the repository

Use a fresh job key and scratch directory. The commands assume the repository root, Node with dependencies installed, and a matching standard production profile. Keep the rendered media out of Git.

```sh
P=examples/image-rig/night-shift
S=optional-skills/svg-agent-image-to-rig/scripts/image-rig.sh
WORK=$(mktemp -d)
WORK=$(cd "$WORK" && pwd -P)
node --input-type=module -e 'import {selected} from "./examples/image-rig/night-shift/design.mjs";process.stdout.write(selected())' > "$WORK/nia.png"
"$S" init nia/v1 --mode import --use character
"$S" ingest nia/v1 --file "$WORK/nia.png"
```

Inspect the imported drawing. Use its reviewed SHA-256 for HASH. Inspect the trace before binding.

```sh
"$S" accept nia/v1 --candidate 1 --hash "$HASH"
"$S" trace nia/v1 --run sheet
J=out/image-to-rig/nia/v1
node "$P/plan.mjs" "$J" > "$WORK/plan.json"
"$S" perform nia/v1 --trace sheet --plan "$WORK/plan.json" --run m102
cp -R "$J/performances/m102" "$WORK/take"
T="$WORK/take"
F="$HOME/.codex/skills/svg-agent-direct/scripts/film.sh"
A="$HOME/.codex/skills/svg-agent-animate/scripts"
"$HOME/.codex/skills/svg-agent-rig/scripts/rig.sh" --inspect "$T/source/art.svg"
"$F" shot build "$T/source" "$T/original"
"$F" shot build "$T/pickup" "$T/revised"
"$F" validate "$T/source/film.json"
"$F" validate "$T/pickup/film.json"
"$F" render "$T/source/film.json" "$T/movie" --fresh-svg --verify-all
"$F" render "$T/pickup/film.json" "$T/later" --fresh-svg --verify-all
"$F" package "$T/source/film.json" "$T/player"
"$A/events.sh" "$T/original/project.json" - "$T/source/events.json" "$T/contacts" 384
"$A/events.sh" "$T/revised/project.json" - "$T/pickup/events.json" "$T/changed" 384
node "$P/verify.mjs" "$T" "$T/checks.json"
node "$P/library.mjs" "$T" "$T/library"
```

Open `library/review.html`. Compare frames 21 and 97 between takes. The checker measures the shot clock, grip support, forearm centerline, cuff overlap, projected hand area, visible post coverage and protected pixels. It tests support in local coordinates even after the cup leaves the picture. These limits belong to this design. The sheet needs human review for likeness and anatomy.

An ordinary shot rebuild centers the camera. For a subsequent edit use the standard shot builder and run `node reframe.mjs new-build/film.json cuts.json new-film.json` from the delivered package. Then validate and render the new film. This step needs no image skill, new generation or trace.

The optional [performance guide](../optional-skills/svg-agent-image-to-rig/references/performance.md) covers the plan format. Run `node --test test/image-rig/*.test.mjs` for isolated checks including the reference design, missed support, invalid edits and closed lids.
