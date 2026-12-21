# SVG Agent

SVG Agent gives AI agents tools to draw, inspect and revise editable vector artwork. It started with logos. We now use it to build characters, stage shots and make animated films.

[![Oru turns her head as construction lines give way to colour. Pip catches a letter and brings it back to her.](docs/showcase/moonpost.webp)](docs/showcase/from-ink-to-sky.mp4?raw=true)

**[Download *From Ink to Sky* with sound](docs/showcase/from-ink-to-sky.mp4?raw=true)** · MP4 · 21 seconds · 6.5 MB

[Explore the films](#three-animated-shorts) · [See the series](#40-episodes-across-three-series) · [Render an SVG without an API key](#render-an-svg-without-an-api-key)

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

This repository contains the **SVG engine**, the design agent, a web app and evaluation tools. You can generate logos and illustrations, edit their source documents and render them again.

The films show how we used that engine with additional drawing and animation tools, custom scripts and a local build of OpenToonz. People directed the stories, selected takes and reviewed motion. The [showcase files](docs/showcase/) include previews, one editable frame and the measurements for six turns. The full production tools, film projects and Moonpost Studio are separate.

## Render an SVG without an API key

Use Node.js 22.19 or later and npm. From the repository root, install the dependencies and render the included brass field station.

```sh
npm ci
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
