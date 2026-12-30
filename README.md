# SVG Agent

SVG Agent gives AI agents tools to draw, inspect and revise editable vector artwork. It started with logos. Use the construction engine to draw characters, Motion Studio to animate them and the film tools to assemble shots.

[![Oru turns her head as construction lines give way to colour. Pip catches a letter and brings it back to her.](docs/showcase/moonpost.webp)](docs/showcase/from-ink-to-sky.mp4?raw=true)

**[Download *From Ink to Sky* with sound](docs/showcase/from-ink-to-sky.mp4?raw=true)** · MP4 · 21 seconds · 6.5 MB

[Explore the films](#three-animated-shorts) · [See the series](#40-episodes-across-three-series) · [Try the animation demo](#try-the-pickup-demo) · [Draw a character](#draw-a-character)

## Three animated shorts

### Moonpost · 64 seconds · 17 shots

A gust of wind tears the Sun’s last letter from Oru’s plane. Pip, a clockwork kingfisher, dives after it.

Watch the blue and gold lines at **00:12** in the reel. One tracks Pip’s beak. The other tracks the loop on the envelope. They meet at **00:14.83**, frame 804 in the film. The two paths let us check the catch even when the feathers, clouds and light hide the point of contact.

We built **Moonpost Studio** to compare the drawing with the finished shot. For the second take at the end of the reel, we changed Oru’s costume and gave her a wink without rebuilding the scene.

| A Song for Six · 52.5 seconds · 12 shots | The Understudy · 3 minutes · 30 shots |
| --- | --- |
| ![Oru holds Pip in front of a clock tower at dusk.](docs/showcase/song-for-six.jpg) | ![Mira and her shadow spin in opposite directions under a spotlight.](docs/showcase/turn.webp) |
| The city clock has stopped at 5:59. Oru whistles three notes to wake Pip. We timed his first movement to the whistle and kept the cast, camera and sound on separate tracks in OpenToonz. | Mira freezes on stage. Her shadow keeps dancing. In the first version, Mira’s shoulders turned while her legs faced forward. We rebuilt six turns so her hips, knees and feet follow the spin. |

**Inspect a turn.** Open [frame 2061 as a layered SVG](docs/showcase/mira-2061.svg) in a vector editor. Hide the `layer-Mira` group to isolate the shadow and stage. In the [measurements for all six turns](docs/showcase/turn-checks.json), find `Counterpoint`. Mira rotates 360° and the shadow rotates −360°. Each dancer pivots on the ball of one foot.

## 40 episodes across three series

| Spin Cycle · 20 episodes | Weekend Dad · 10 episodes | Minor Gods · 10 episodes |
| --- | --- | --- |
| ![Cal holds up his bare hand beside a yellow sock at the laundromat.](docs/showcase/spin-cycle.jpg) | ![Frank glances at a pigeon perched on his shoulder.](docs/showcase/weekend-dad.jpg) | ![Two gods lean over Dan as he tries to sleep.](docs/showcase/minor-gods.jpg) |
| In *The Other Half*, Cal takes off a sock puppet. His bare hand keeps talking. The fingers have to carry the joke after the sock comes off. | In *The Pickup*, Frank has to pick his son out of a flock of pigeons. The hair, moustache and tie give him away. | In *Still Works*, a whisper ruins Dan’s sleep. We revised the mouth shapes so Vesper and Gus close their lips in time with the recorded dialogue. |

## What you can run here

The repository includes the drawing engine, Motion Studio, the film player, a [project CLI and MCP server](docs/VECTORCRAFT.md), [five agent skills](skills/) and [editable examples](examples/). The demos below run locally without a model or an API key.

The films also used custom production scripts and a separate [OpenToonz AI Studio build](https://github.com/Bukola-Oludiran/opentoonz/tree/master/agent). People directed the stories, selected takes and reviewed motion. The [showcase](docs/showcase/) includes previews, a layered SVG and the turn measurements. The full film projects and Moonpost Studio are separate.

## Try the pickup demo

Use Node.js 22.19 or later and npm. Run these commands from the repository root.

```sh
npm ci
npm run demo:pickup -- pickup-demo
npm run film -- package pickup-demo/after.film.json pickup-player
```

Open `pickup-player/film.html` in a browser to watch the two-shot film offline. To edit the reach, run `npm run studio` and load `pickup-demo/rest.project.json`. Try baking [the pickup action](examples/pickup/action.json) into keyframes. For an optional VectorCraft paint edit, set `VECTORCRAFT_CLI` before generating the demo.

## Draw a character

After setup, render a running pose and inspect the construction behind it.

```sh
node --import tsx cli.ts construct draw run --out out/run
node --import tsx cli.ts construct inspect out/run/plan.json
```

Open `out/run/out.svg` to see the drawing. The same folder contains the editable plan, MoonXML source, PNG previews and a measurement report. The [drawing guide](docs/DRAWING-SYSTEMS.md) explains how to change the pose and camera. The [method index](docs/DRAWING-METHODS.md) links drawing problems to worked examples.

## Inspect a camera move

Open [The Bird Below](examples/life/below/README.md#check-depth-through-a-camera-move) to compare the lock, Pip and the hatchling. After setup, turn the camera to see the edge of the lock.

```sh
node --import tsx cli.ts construct below depth --azimuth 90 --elevation 0 --out out/edge
```

Open the three SVG drawings in `out/edge`. The [camera depth guide](docs/features/camera-depth.md) explains how the engine selects flat artwork, layers or solid construction for each part of a shot.

<details>
<summary>More motion demos and production guides</summary>

### Edit motion and check contacts

[Edit a reach or plant a foot](docs/CONTACTS.md) in Motion Studio. Drag targets, preview the solution, correct a missed pickup and bake ordinary keyframes. The moving leg example checks a planted foot under a mirrored, moving parent. The capture helper measures contact from the rendered SVG.

### Direct a change of mind

[The Bird Below](examples/life/below/README.md) changes one reply across three shots. Try `node --import tsx cli.ts construct below film --frame 796 --answer-delay 6 --out FirstTap`. The `glass` camera holds the cut points. One `storage retake` command adjusts the hand, key, ripples, response, sound and captions. Both performances stay in one compact project.

[The Shadow Line](examples/life/umbra/README.md) follows a lantern across Sena’s face. Run `node --import tsx cli.ts construct umbra film --frame 623 --pass color --out Visor`. Use the same recipe with `--pass lines` and `--pass flat` to compare the exposed parts of a stroke. The compact camera is `shadow`.

[Two Lights for Goodbye](examples/life/farewell/README.md) puts Oru and Ama on the observation deck. Run `node --import tsx cli.ts construct farewell silent --frame 99 --direction doubt --out Pause`. Change `doubt` to `concern` and draw into another folder. Compare the look, breath and fingertips. The [compact film](docs/COMPACT-TAKES.md#direct-the-offer) keeps both spoken readings and the reply.

### Catch a hanging load

[The Weight of a Star](examples/life/lantern/README.md) follows Oru and Ama onto a moving deck. Draw the recovery with `node --import tsx cli.ts construct lantern film --frame 548 --out Deck`. Check the same action in two cameras. Change the load on a compact study with [storage retake](docs/COMPACT-TAKES.md#render-the-lantern).

### Animate the station captain

[The Last Passenger](examples/life/station/README.md) brings Sena into the cast. Draw a planted turn, pass the clock key from Oru to Sena and land Pip on the moving glove. Try `node --import tsx cli.ts construct station film --frame 669 --out Perch`. Use `storage produce --scene station` for a compact take with 12 editable levels.

### Keep an editable film compact

Use [compact takes](docs/COMPACT-TAKES.md) for long renders and retakes. Run `node --import tsx cli.ts storage help`. You can publish each movie once, rebuild selected drawings, restore an OpenToonz project and save hand-painted changes in a new revision.

### Animate a rooftop chase

Run `npm run film -- course init route` and `npm run film -- course build route first-take`. Open `first-take/review.html` to step through the paws, arc and landing. The [course guide](skills/svg-agent-direct/references/course.md) covers custom drawings and timing changes. Build [Afterglow](docs/M96-COURSE.md) for the full short with sound. The [Phase 8 notes](docs/PHASE-8.md) explain the research and independent tests.

### Reuse an action

Run `npm run demo:repertoire -- repertoire-demo` to transfer the pickup from a robot to a fox. [The performance guide](docs/REPERTOIRE.md) covers character profiles, shot-specific holds, cut checks and portable export.

### Export interactive greeting cards

Run `npm run variants -- examples/repertoire/tea.json examples/repertoire/greetings.json tea-cards` with Playwright Chromium and Arial installed. Open `tea-cards/index.html` offline. Choose a greeting and select **Wave**. [The batch guide](docs/VARIANTS.md) explains the approved slots, reduced motion, cancellation and failure report.

### Reproduce the production trial

Run `npm run trial -- local-trial` in a new directory with Playwright Chromium installed. Set `VECTORCRAFT_CLI` for the integrated lane. Install FFmpeg and ffprobe for video delivery. Open `local-trial/results.json` to see failed and skipped checks. [The production trial](docs/TRIAL.md) covers the ten briefs, reference results, recovery steps and limits of this comparison.

### Compare experimental vector bends

Run `npm run demo:paths -- bend-lab` with Playwright Chromium installed. Open `bend-lab/index.html` offline. Compare the same motion on cubic paths and a textured mesh at 1× and 4×. [The path rig guide](docs/PATH-RIG.md) covers the opt-in player, diagnostics and animated SVG export. The Lottie preview still has measured differences at 1×.

### Import 2D motion references

Run `npm run demo:reference -- reference-demo` to compare hand-keyed and imported arm motion on the robot and fox. [The reference guide](docs/REFERENCE.md) shows how to review gaps, trim a grip and save a corrected recipe in Motion Studio. The demo uses synthetic landmarks.

Use the [paired motion trial](docs/REFERENCE-TRIAL.md) to measure cleanup time and total labor separately. It creates an offline blind comparison and checks rendered grips in Chromium. Synthetic clips can test the workflow but cannot establish time savings on independent footage.

### Browse recorded arm motion

Run `npm run kit:library -- examples/kit/sample.json kit-demo`. Open `kit-demo/index.html` offline to preview three recorded motions on the robot or fox and save reusable recipes. [The KIT guide](docs/KIT.md) explains how to build all 120 clips from CC0 landmarks, check the rendered contacts and run a blind comparison. Playback assumes 30 fps.

To try the wrist editor, run `npm run kit:library -- examples/kit/gap.json gap-demo` and open `gap-demo/index.html`. Select **Review gaps** to place a pin, compare with the original and save the edits. [The repair instructions](docs/KIT.md#repair-a-gap) include a repeatable reconstruction test.

</details>

## Render an SVG without an API key

After setup, render the included brass field station.

```sh
npm run cli -- render output/bench-art-composition-canary-v1/candidates/steampunk/ir.json --out station.svg
```

Open `station.svg` in a browser. Compare it with the [reference SVG](output/bench-art-composition-canary-v1/candidates/steampunk/logo.svg). To try an edit, change the `brass` colour in a copy of the [source document](output/bench-art-composition-canary-v1/candidates/steampunk/ir.json) and render the copy.

## Generate a new design

Copy [`.env.example`](.env.example) to `.env.local` and set `ANTHROPIC_API_KEY`. For a PI backend, use `LLM_BACKEND=pi` and the provider settings in the example file. Choose a model that supports tool calls and images for visual review.

```sh
npm run cli -- agent "brass expedition compass" --mode illustration --art-register steampunk --asset-role hero-object --out dist-compass
```

The agent can draw, render and revise its own work. Check `dist-compass/run.json` for the run summary. A completed illustration includes `logo.svg`, `ir.json`, `design.xml` and `art-style.json`. The [style catalogue](docs/BENCH_ART_FAMILIES_V1.md) describes 32 styles across eight families.

For the original logo workflow, run the following command. It saves the critique log and light, dark, monochrome and favicon variants.

```sh
npm run cli -- generate "Lunar Brew, a crescent moon and a coffee bean" --rounds 3 --out dist
```

To use the web app, run `npm run web` and open [localhost:5174](http://localhost:5174).

## How the engine works

The model describes objects and their relationships in a structured document. For example, it can specify one blade and ask the compiler to repeat it around a centre. The compiler calculates the angles and positions. Changing the blade updates every copy.

| Stage | What happens |
| --- | --- |
| [Author](src/agent/run.ts) | The agent writes [MoonXML](src/ir/xml.ts). The [schema](src/ir/schema.ts) checks the document before rendering. |
| [Compile](src/compile/resolve.ts) | The engine maps coordinates to pixels, expands symmetry and [writes SVG](src/compile/svg.ts). |
| [Inspect and revise](src/pipeline/generate.ts) | The logo workflow renders a PNG with [construction guides](src/raster/overlay.ts). A vision model reviews it and proposes [edits](src/ir/patch.ts). The workflow keeps the best version. |
| [Export](src/finalize/) | The engine optimizes the SVG and produces logo variants. The source document stays editable. |

For an application integration, start with [`SvgAgent`](src/engine.ts) and the [web API example](web/vite.config.ts). The compiler, rasterizer and variant tools run locally without a model.

<details>
<summary>Model settings, image inputs and integration details</summary>

- **Provider settings.** The [model client](src/llm/client.ts) reads the Anthropic key by default. For NVIDIA through PI, set `LLM_BACKEND=pi`, `NVIDIA_API_KEY` and `PI_MODEL`. Set `PI_VISION=0` to omit images for text-only models. This disables visual feedback.
- **Tool schemas.** Some providers reject recursive tool definitions. For those providers the client can send a depth-limited schema. The engine still validates the result against the full document schema.
- **Reference sketches.** Add `--image sketch.png` to the `generate` command. It also accepts JPEG, WebP and GIF files.
- **Collage assets.** Supply approved PNGs through `runAgent({ rasterAssets })`. Use `createGovernedRasterAsset` to record the dimensions, content hash and licence information. The model selects an approved asset by ID.
- **Logo API.** Call `SvgAgent.generate(brief, opts)` to get the SVG, source document, variants and critique log. The web app exposes this workflow at `/api/generate`.

</details>

## Tests and evaluation

```sh
npm test
npm run typecheck
npm run bench:art-audit
```

The [SkillOpt experiments](skillopt_bench/README.md) use blind reviews to evaluate composition and propose changes to drawing instructions. Candidate changes stay separate until review.
