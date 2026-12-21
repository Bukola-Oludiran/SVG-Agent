# svg-agent

SVG-Agent creates editable SVG artwork and animates it in Motion Studio. A model can revise named parts through the project CLI or MCP server. The optional VectorCraft integration checks a single solid fill change against a saved artwork master. The original SVG retains the motion hierarchy.

## Try the pickup demo

```sh
npm ci
npm run demo:pickup -- pickup-demo
npm run film -- package pickup-demo/after.film.json pickup-player
```

Open `pickup-player/film.html` to watch the two-shot film offline. To use VectorCraft, set `VECTORCRAFT_CLI` to its executable before generating the demo. Run `npm run studio` to load `pickup-demo/rest.project.json` and bake `examples/pickup/action.json`. See [the editing and animation guide](docs/VECTORCRAFT.md) for the CLI, MCP server, tests and limits.

## Edit motion and check contacts

[Edit a reach or plant a foot](docs/CONTACTS.md) in Motion Studio. Drag targets, preview the solution, correct a missed pickup and bake ordinary keyframes. The moving leg example checks a planted foot under a mirrored, moving parent. The capture helper measures contact from the rendered SVG.

## Animate a rooftop chase

Run `npm run film -- course init route` and `npm run film -- course build route first-take`. Open `first-take/review.html` to step through the paws, arc and landing. The [course guide](skills/svg-agent-direct/references/course.md) covers custom drawings and timing changes. Build [Afterglow](docs/M96-COURSE.md) for the full short with sound. The [Phase 8 notes](docs/PHASE-8.md) explain the research and independent tests.

## Reuse an action

Run `npm run demo:repertoire -- repertoire-demo` to transfer the pickup from a robot to a fox. [The performance guide](docs/REPERTOIRE.md) covers character profiles, shot-specific holds, cut checks and portable export.

## Export interactive greeting cards

Run `npm run variants -- examples/repertoire/tea.json examples/repertoire/greetings.json tea-cards` with Playwright Chromium and Arial installed. Open `tea-cards/index.html` offline. Choose a greeting and select **Wave**. [The batch guide](docs/VARIANTS.md) explains the approved slots, reduced motion, cancellation and failure report.

## Reproduce the production trial

Run `npm run trial -- local-trial` in a new directory with Playwright Chromium installed. Set `VECTORCRAFT_CLI` for the integrated lane. Install FFmpeg and ffprobe for video delivery. Open `local-trial/results.json` to see failed and skipped checks. [The production trial](docs/TRIAL.md) covers the ten briefs, reference results, recovery steps and limits of this comparison.

## Compare experimental vector bends

Run `npm run demo:paths -- bend-lab` with Playwright Chromium installed. Open `bend-lab/index.html` offline. Compare the same motion on cubic paths and a textured mesh at 1× and 4×. [The path rig guide](docs/PATH-RIG.md) covers the opt-in player, diagnostics and animated SVG export. The Lottie preview still has measured differences at 1×.

## Import 2D motion references

Run `npm run demo:reference -- reference-demo` to compare hand-keyed and imported arm motion on the robot and fox. [The reference guide](docs/REFERENCE.md) shows how to review gaps, trim a grip and save a corrected recipe in Motion Studio. The demo uses synthetic landmarks.

Use the [paired motion trial](docs/REFERENCE-TRIAL.md) to measure cleanup time and total labor separately. It creates an offline blind comparison and checks rendered grips in Chromium. Synthetic clips can test the workflow but cannot establish time savings on independent footage.

## Browse recorded arm motion

Run `npm run kit:library -- examples/kit/sample.json kit-demo`. Open `kit-demo/index.html` offline to preview three recorded motions on the robot or fox and save reusable recipes. [The KIT guide](docs/KIT.md) explains how to build all 120 clips from CC0 landmarks, check the rendered contacts and run a blind comparison. Playback assumes 30 fps.

To try the wrist editor, run `npm run kit:library -- examples/kit/gap.json gap-demo` and open `gap-demo/index.html`. Select **Review gaps** to place a pin, compare with the original and save the edits. [The repair instructions](docs/KIT.md#repair-a-gap) include a repeatable reconstruction test.

## Logo generation

```
brief
  │ PLAN     Claude → DesignSpec (concept, palette, icon idea, symmetry plan)
  ▼
DesignSpec
  │ COMPOSE  Claude (forced tool-call) → SceneIR  (typed scene graph, validated)
  ▼
SceneIR ── canonical, editable artifact: normalized coords + declarative symmetry ──┐
  │ RESOLVE  deterministic: expand symmetry, resolve constraints, normalized→pixel   │
  ▼                                                                                  │
SVG → RASTERIZE (+ construction guides) → PNG                                         │
  │ CRITIQUE Claude (vision) scores against the guides → {score, issues, edits}       │
  ▼ REVISE   apply typed IR patch (edits, not regenerate) ─────────────────────────── ┘  loop
  │
  ▼ FINALIZE  svgo + variations (light / dark / mono / favicon)
  { svg, ir, variations, critiqueLog }
```

## The core idea: don't make the LLM do pixel math

LLMs are bad at coordinate arithmetic, so "centered / symmetric / aligned" come out wonky.
Two design decisions move that work **off** the model:

1. **IR-first.** The model emits a *typed scene graph of parametric primitives*
   ([`src/ir/types.ts`](src/ir/types.ts)); a deterministic compiler renders the SVG. No raw
   `d` strings, no pixel coordinates, always well-formed output.
2. **A coordinate & symmetry system.** The model authors in a **normalized, center-origin,
   y-up** space — so "centered" is literally `(0,0)` — and expresses symmetry **declaratively**
   (`mirror` / `radial` / `repeat` / `array`). The compiler ([`src/compile/resolve.ts`](src/compile/resolve.ts))
   instantiates exact copies. **Symmetry is correct by construction**, not by the model's arithmetic.

The vision critic sees the render with **construction guides overlaid** (grid, center cross,
diagonals, golden rings — [`src/raster/overlay.ts`](src/raster/overlay.ts)), so it judges symmetry
and centering against *visible* references — and can promote a wonky pair into a real mirror via
an `addSymmetry` edit.

## Run

```bash
npm install
cp .env.example .env.local        # add ANTHROPIC_API_KEY (only the LLM stages need it)

npm run web                       # http://localhost:5174 — brief → live SVG + variants + critique log
npx tsx cli.ts generate "minimalist logo for 'Lunar Brew' coffee shop, crescent moon + coffee bean" --rounds 3 --out dist
npx tsx cli.ts agent "brass expedition compass" --mode illustration --art-register steampunk --asset-role hero-object --out dist-compass
npx tsx cli.ts render dist/ir.json --out out.svg   # deterministic; no key

npm test          # deterministic core + mocked pipeline + PI backend
npm run typecheck
npm run bench:art-audit # provider-free register readiness + positive-control evidence
```

Illustration runs resolve one governed Bench art commitment before authoring and write it to
`art-style.json` beside the SVG and MoonXML IR. The canonical eight-family, 32-register catalog and
rollout gates are documented in [`docs/BENCH_ART_FAMILIES_V1.md`](docs/BENCH_ART_FAMILIES_V1.md).

Collage registers accept caller-approved PNG slots through `runAgent({ rasterAssets })`. Build each
slot with `createGovernedRasterAsset(...)`; it derives dimensions and SHA-256 from the bytes and
requires explicit license provenance. The model receives only approved ids and descriptions. It
cannot introduce URLs, inline payloads, or its own license claims.

### LLM backends (Anthropic or PI / NVIDIA)

`src/llm/client.ts` has two interchangeable backends behind one forced-tool-call API:

- **Anthropic** (default) — `ANTHROPIC_API_KEY`, model `claude-opus-4-8`.
- **PI SDK** (`@earendil-works/pi-ai`) — any provider it supports. To test on a **free NVIDIA
  model**, set in `.env.local`: `LLM_BACKEND=pi`, `NVIDIA_API_KEY=nvapi-...`,
  `PI_MODEL=meta/llama-3.2-90b-vision-instruct` (vision + tool-calling capable;
  `PI_BASE_URL` defaults to `https://integrate.api.nvidia.com/v1`). The critic sends the rendered
  PNG, so use a vision model (or `PI_VISION=0` for text-only). See `.env.example`.

For OpenAI-compatible backends the client unwraps the tool schema's root `$ref`, backs off on 429
and transient stream drops, and `compose` swaps the recursive IR for a **depth-capped, non-recursive
`DocumentFlatSchema`** (`preferFlatSchema()` selects it; `$refStrategy:'seen'` dedups repeated
sub-schemas into non-recursive `$defs`, ~7KB). Two model quirks this handles: some models won't tool-call
a *self-referential* schema, and others (e.g. Kimi) drop the stream on a *large inlined* one. The full
recursive schema still validates the result. **Live-verified** end-to-end on `minimaxai/minimax-m3`
(weak geometry — a "black blob") and `moonshotai/kimi-k2.6` (a recognizable crescent-moon + coffee-bean
mark, 72/100). Design quality tracks model strength — the IR + vision-critic exist precisely to expose it.

## Layout

| Path | Role |
|------|------|
| `src/coords/` | normalized↔pixel space + 2×3 affine matrices (the symmetry engine) |
| `src/ir/` | `types` (authoring IR), `schema` (zod + JSON Schema for the model), `patch` (critic edits) |
| `src/compile/` | `resolve` (symmetry expansion + coord map) → `svg` (serialize); `path` (commands→`d`) |
| `src/raster/` | `rasterize` (SVG→PNG via resvg) + `overlay` (construction guides) |
| `src/finalize/` | `optimize` (svgo) + `variations` (light/dark/mono/favicon) |
| `src/llm/` | `client` (forced tool-call + retry), `plan` / `compose` / `critic`, `ir_guide` |
| `src/pipeline/generate.ts` | the loop: plan→compose→[critique→revise]*→finalize, keeps best IR |
| `src/engine.ts` | `SvgAgent` facade — the agent-callable surface |

## Agent-tool seam

`SvgAgent.generate(brief, opts) → { svg, ir, variations, critiqueLog }` is shaped to wrap as
`tool:svg:generate` behind a `POST /v1/nodes/:id/call` M-Ingress endpoint (the Vite dev server's
`/api/generate` middleware is the prototype). The deterministic helpers (`compile`, `rasterize`,
`variations`) need no key, so a client can render IR offline.

## Verified

- `npm test` — includes **symmetry exactness** (mirror = exact reflection, radial =
  exact N-fold steps), coord mapping, compile validity, real resvg PNG render, and a **mocked
  full-pipeline** test (plan→compose→critique→**revise**→best-IR→finalize: confirms an `addSymmetry`
  critic edit actually promotes an asymmetric node into a mirror).
- CLI `render` and the web server boot and run with **no API key**; the LLM path fails loudly when
  the key is absent (never fakes output).
- **Pending an API key:** the live model end-to-end (real plan/compose/vision quality) and the
  vision-critic discrimination test on a real render.

## Known gaps / next

- **Illustration mode** (Picasso): skeuomorphic vector-realism — reuses the gradient/shadow IR
  defs + layer-stack/lighting rules. A second `Mode`, same pipeline.
- `align` and `distribute` measure geometric bounds of siblings in one group. Cross-group placement needs a common coordinate system.
- text→outline conversion for font-independent wordmarks (resvg uses system fonts today).
- **raster → vector INGEST** (vectorize/reproduce an *existing* PNG logo): a `trace → re-author`
  path via `vtracer` (polygon mode) or vendored `imagetracerjs`. The tracer captures ground-truth
  geometry a text brief can't (it reproduces what's actually there); then re-author into clean named
  IR + real `<text>`. Verified in-session — see `RESEARCH_IMPROVEMENTS.md` §3.4 for the design + the
  exact command.
- the M-Ingress HTTP daemon (the web `/api/generate` is the seam).
