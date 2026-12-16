# M96 · Afterglow

A calico cat pursues a moth across a harbour at sunset. A single spark on the cat's nose gives way to a sky full of lights. The film lasts 12 seconds. It uses 288 frames at 24 fps, nine shots, a 1920 × 1080 canvas and original stereo sound.

The purpose of this production is to test the same [course tools](../skills/svg-agent-direct/references/course.md) that a new author gets. The [independent tests](M96-SKILL-TRIALS.md) measure what other authors did without the production notes. The [Phase 8 plan](PHASE-8.md) explains the research and open questions.

## Rebuild

Work at the checkout root. Install the project dependencies with `npm ci`. Proof and rendering use Playwright Chromium. Install it with `npx playwright install chromium` if needed. Rendering uses `ffmpeg` and `ffprobe`. For the original score use Python 3 with NumPy and SciPy. Use fresh output directories for each run.

```sh
export SVG_AGENT_DIR="$PWD"
film="$PWD/skills/svg-agent-direct/scripts/film.sh"
mkdir afterglow
node --import tsx scripts/afterglow/build.mts afterglow/source
"$film" course check afterglow/source
"$film" course art afterglow/source
"$film" course proof afterglow/source afterglow/take
python3 scripts/afterglow/sound.py afterglow/take afterglow/music
"$film" sound afterglow/take/film.json afterglow/sound afterglow/music/recipe.json
"$film" validate afterglow/sound/film.project.json
"$film" package afterglow/sound/film.project.json afterglow/offline
"$film" render afterglow/sound/film.project.json afterglow/render --fresh-svg --verify-all
```

Open `afterglow/offline/film.html` to play the film. Keep its neighbouring files in place. For delivery use `afterglow/render/afterglow.mp4`. Open `afterglow/take/review.html` for silent review. Turn on the contact marks. Step through frames 82–91, 128–145 and 191–207. Switch on the silhouette to inspect the two sides of the body. Use **Real time** to judge the cut and **Every drawing** to inspect each pose on a slower computer.

For a first rough pass, `course build` takes the same two paths as `course proof` and skips the browser checks. No Python or sound work is necessary to make or edit a silent take.

## Direction

Frames start at zero. Changes of shot preserve the same route, character pose, scarf and depth layers.

| Shot | Start | What to look for |
| --- | ---: | --- |
| glimmer | 0 | The eyes pick up the moth before the body moves. |
| tiles | 26 | A low run crosses the roof. The scarf drags behind the first acceleration. |
| crossing | 64 | A wide view shows both edges before the push at 67. The front paw lands at 85. The cat runs through the landing. |
| shutters | 89 | The next landing target enters view at 107. |
| kick | 114 | The cat pushes at 119 and hooks the ledge at 131. The back legs press against the wall. |
| rush | 147 | The second run rebuilds speed. |
| flight | 172 | The far roof appears at 172, before the jump starts at 174. The front leg catches at 194 and the back legs come under the body to stop. |
| catch | 198 | The lens moves closer. The moth follows point `[28, -1]` on the tilted head from 222 through 236. |
| lights | 249 | The camera pulls back from the face to the lanterns. |

### What changed after silent review

A fresh Codex viewer inspected all 288 drawings of the preceding cut, without a brief, captions or audio. They saw a cat pursuing a glowing butterfly, three different crossings, the nose touch and the lights. The design called for a moth. The viewer read the ending as a decision to let it go. They located the first landings at 85, 131–132 and 194. They singled out the stillness at 220–238 and found the wall catch the weakest moment.

| Review finding | Change in the delivered film |
| --- | --- |
| The viewer lost the cat between frames 88 and 89. | A pan and less lead on the incoming run reduced horizontal head displacement from 40.1% of the screen to 6.7%. In the review player, turn on **Contacts** and select the incoming shot. A dashed line joins the two head positions. |
| The folded back legs merged. The feet on the wall looked human. The face showed little effort. | Stagger the rear paws as the hips swing. End the light markings closer to the toes. Switch to an alarmed drawing at 128 and a strained drawing at 133. Inspect 128–138. The paws can still overlap in profile. |
| The last jump looked like flight without a destination. | Show both edges. The target enters 22 frames before landing. The earlier cut gave it six frames. |
| The wings clipped the top edge at 247–248. | Leave more room above the moth in the close shot. |

This is feedback on the preceding cut. The revised frames received a production check. The viewer did not rate them a second time.

## Edit the source

- [Score](../scripts/afterglow/score.ts) sets the route, speed, effort, lens and attention. [Cast](../scripts/afterglow/cast.ts) supplies nine head drawings, coat, paws, tail and scarf. [Port](../scripts/afterglow/port.ts), [air](../scripts/afterglow/air.ts) and [light](../scripts/afterglow/light.ts) supply scenery, particles and the moth. [Build](../scripts/afterglow/build.mts) writes the two authoring files. You can also edit `course.json` and `art.svg` directly. Regenerating them in another directory will not include those manual edits.
- The course compiler computes the stride, spine, joint positions, paw plants, scarf motion, camera path and Film v1 drawing exposures. It does not know the title, story or timing of this film. `poses.json` records the sampled poses and cameras. `report.json` records the planned contacts. `proof.json` measures the browser output.
- [Sound](../scripts/afterglow/sound.py) synthesizes 13 sources for 85 cues. The script uses the plant report to time steps and the camera samples to pan them. After a retime, rebuild the proof and recipe. Check absolute keys for the moth, music, camera and final reaction by hand. A change to a landing does not automatically redirect the story or edit an existing soundtrack.

## What passed

The final proof found 607 visible hits at 607 planted pad samples. The maximum difference between the solved and rendered pad positions was 0.003 screen pixels when rounded. Removing the first arriving pad changed 120, 117 and 118 pixels respectively in three 11 × 11 samples. The proof matched 56 selected frames on reverse seek. The independent full render then checked all 288 PNGs in reverse. Every hash matched. Both encoded streams last 12 seconds. The mix has 576,000 stereo sample frames at 48 kHz and zero clipped samples.

In a local offline Chromium run, **Every drawing** showed all 288 frames. **Real time** showed 287. The SVG player with audio also sampled 287 distinct frame times. The MP4 contains all 288 frames. Use the MP4 for delivery and step the review for inspection.

An earlier draft had ten hidden far-pad samples. An initial leg correction changed 71 pose records, 11 camera samples and 99 rendered drawings before the silent review. The later direction changes above preserved the three landing times. The tests measure contact, visibility at a sample point, and repeatable playback. They do not score anatomy, suspense or acting.

Run these checks from the root. The short sweep is the default if you omit `--extended`.

```sh
npx vitest run test/course.test.ts test/course-examples.test.ts
npx playwright test e2e/course.spec.ts
node --import tsx scripts/course/stress.mts --extended
node scripts/rehearsal/verify-bundle.mjs
```

The extended sweep passed 47,628 combinations. It crosses three direction and scale pairs, seven launch margins, fourteen load times, nine flight times and eighteen recovery settings across running, braking and climbing. It uses a wide lens and checks geometry. It does not render 47,628 films. The profile rig assumes one travel direction and fixed horizontal supports. Use the regular shot tools for a turn, a moving surface or a view from the front.
