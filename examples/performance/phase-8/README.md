# Two independent action studies

These are the original two-file sources from the [M96 skill trial](../../../docs/M96-SKILL-TRIALS.md). Use them to study how a model can direct a profile run without writing a gait or a camera solver. Draw a new character and place for a new brief. These examples are public and unsuitable as unseen tests.

## Rebuild and retime

From the checkout root, choose a fresh directory for each output. `course proof` uses Playwright Chromium. For a quick silent preview, replace `proof` with `build`.

```sh
export SVG_AGENT_DIR="$PWD"
film="$PWD/skills/svg-agent-direct/scripts/film.sh"
base="examples/performance/phase-8"
"$film" course proof "$base/saffron" saffron-take
"$film" course retime "$base/saffron" cross 52 saffron-later
"$film" course proof saffron-later saffron-retake
"$film" course proof "$base/first-snow" snow-take
"$film" course retime "$base/first-snow" scramble 47 snow-later
"$film" course proof snow-later snow-retake
```

Open the four `review.html` files. The first front contact moves from 48 to 52 in Saffron. The last exposure remains at 95. The catch moves from 44 to 47 in First Snow. The cut stays at 42 and the last exposure stays at 119. Check `report.json` and the contact dots. The original sources predate a change to the leg solver. The current rebuild differs from the submitted pictures.

## Repair a single overlap

1. Copy the original `saffron` folder to a new directory called `paw-edit`.
2. Open `paw-edit/course.json`.
3. Append this object to `accents`.

```json
{"beat":"cross","at":"land","offset":6,"radius":1,"farFore":[9,7]}
```

4. Run `"$film" course proof paw-edit paw-take`.
5. Step through frames 53–55 with the contact dots off. The dark forepaw should pass below the near leg at 54. It should clear the roof.
6. Compare the plant spans and camera samples with `saffron-take`. The paw is free at 54. This accent changes one drawing. If you change the landing or recovery length, check that it still targets a free paw.

Run `npx vitest run test/course-examples.test.ts` to check the two retimes, the paw edit and the nine-shot [Afterglow](../../../docs/M96-COURSE.md) plan.
