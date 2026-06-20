# Picasso (Illustration Mode) + Sanji — Implementation Plan (FINAL)

A complete, slice-by-slice plan for adding skeuomorphic illustration to the `svg-agent` repo. Every claim below is verified against the real source at `/Users/damioludiran/jays-workspace/svg-agent` (resolver, schema, codec, agent runner) and against the installed `@earendil-works/pi-coding-agent` SDK and `@resvg/resvg-js@2.6.2`. Load-bearing rendering facts were re-measured; the SDK system-prompt-selection path was re-derived from the real `DefaultResourceLoader` source.

---

## 1. Goal & scope

Add a **skeuomorphic illustration capability ("Picasso") and color/texture upgrades ("Sanji")** to the existing SVG logo agent. An autonomous LLM authors a high-level *declarative* MoonXML spec (`material="matte-plastic"`, `elevation`, one `globalLight`, `filter` ids) and a **deterministic TypeScript compiler** derives every gradient stop, bevel direction, shadow offset, conic sweep, and seeded imperfection. The model never writes GLSL, raw SVG filter primitives, or pixels.

**v1 (this pass) = Slices 0–8b.** In order: the resvg material-filter spike (S0); the `globalLight`/material/bevel/conic/imperfection IR layer (S1, S2, S5, plus S1 fields for S6); a shared OKLCH `color.ts` micro-slice (S2.5); the `applyMaterials()` keystone resolver pass with the single y-flip site (S3); the illustration-mode agent prompt wired through an explicit `DefaultResourceLoader` (S4); conic wedge-fan synthesis (S5); seeded imperfection (S6); the light-direction QC overlay + skeuo rubric (S7); and Sanji's OKLCH ramps (S8a) + `feColorMatrix` duotone variant (S8b).

**One material honors the Lambert/Phong thesis in v1:** the `glossy-screen` preset is wired to `feSpecularLighting` + `feDistantLight` (not just gradients) so the "real SVG-filter lighting" invariant is *delivered*, not merely asserted (addresses review `missedFromResearch[1]`).

**Deferred (named in §6):** boolean path-ops, FFD/skeleton, `<pattern>` tiling, Rough.js hand-drawn pass, shear-projected geometry-doubled ground shadow, non-square canvas, kinetic type, broader Lambert/Phong material set, and the legacy-pipeline critic-`PatchOp` widening.

---

## 2. Architecture fit & invariants to preserve (non-negotiables)

These are enforced by the existing code; every slice keeps them true.

1. **Back-compat: all 47 tests stay green.** Live baseline is **47 tests** across `test/{core(19),schema(4),xml(5),pi_backend(3),pipeline(2),finalize_raster(10),agent_tools(4)}.test.ts` (verified by count). Every new field is `.optional()` and unset in logo IR, so every new resolver pass is a **no-op** on logo docs.
2. **zod is the SOLE validator; the XML codec sits in FRONT of it.** `xmlToDocument` parses → `validateDocument` (`schema.ts:191`) → `DocumentSchema.safeParse` (`schema.ts:192`). A codec bug can at worst cause a zod rejection + agent retry, never a silently-wrong doc.
3. **Dual schema, one shared `baseFields`.** New `Base` fields go in shared `baseFields` (`schema.ts:58-64`); they propagate automatically to recursive `DocumentSchema` **and** flat `DocumentFlatSchema` (`leafSchemas:144-153`/`GroupOfLeaves:155`/`SymmetryFlat:156`/`FlatRoot:164`). New **non-recursive** Defs go in `gradientShadowDefs` (`schema.ts:100-105`), feeding both `Def` (`:109`) and `DefFlat` (`:114`).
4. **ONE pixel conversion.** `resolve()` wraps the whole tree in a single outer `<g transform="matrix(npMatrix)">` (`resolve.ts:533-537`); `npMatrix(size) = translate(size/2) ∘ scale(size/2, −size/2)` (`space.ts:21-26`). This y-flip is the only place authoring y-up → pixel y-down happens — **and it propagates into resolved filter coordinate space** (invariant 6).
5. **resvg 2.6.2 filter support is real** — re-measured: `feMorphology`, `feFlood`, `feComposite`, `feMerge`, `feDiffuseLighting`/`feSpecularLighting`+`feDistantLight`, `feColorMatrix`, `feDropShadow`, `feOffset` all render non-flat pixels. Build materials on **real SVG-filter primitives**. The serializer (`svg.ts`) renders arbitrary nested tags — **no serializer change is ever needed**.
6. **The y-flip inverts filter `dy` and bevel direction — VERIFIED.** A `feDropShadow dy=-0.08` (IR "down") rendered through the real `matrix(64 0 0 -64 64 64)` outer group inverts the naive-trig sign. The resolver MUST apply exactly one y-flip (`dy → -dy`) when deriving any direction from `globalLight.angleDeg`. Slice 3's `D-SHADOW-FALLS-DOWN` gate is its tripwire.
7. **Native CSS conic renders FLAT, not blank — VERIFIED.** `<rect fill="conic-gradient(red,blue)"/>` in resvg 2.6.2 renders `colored≈4096` but `distinct:1` — a flat fallback, no sweep. The conic negative-control gate is `distinct === 1`, **not** `colored === 0`. Wedge-fan synthesis is mandatory.
8. **The agent is the MoonXML `author_design`/`render`/`finalize` loop driven by a `.pi` SYSTEM prompt** (`agent/run.ts`, `agent/tools.ts`) — **NOT** the legacy `pipeline/generate.ts` + `Mode` + critic-`PatchOp` path (`llm/schemas.ts`). For Picasso, the "widen the critic" equivalent is a **second `.pi` system prompt selected via an explicit `DefaultResourceLoader`** (Slice 4). The legacy `Mode`/`PatchOp` path is **left untouched in v1**.
9. **Determinism.** Same IR ⇒ byte-identical SVG. All new passes are pure, clone-based (`structuredClone`, mirroring `applyConstraints` at `resolve.ts:235`), and any PRNG is a seeded `mulberry32` — **no `Math.random` anywhere** (a grep guard enforces this). Load-bearing: the agent re-renders to self-critique, and a re-author of the same XML must reproduce the same artifact.

**Already shipped (do NOT re-add — verified in source):** `Paint.filter?: string[]` (`schema.ts:31`, emitted via nested-`<g>` wrappers `resolve.ts:379-381`); `GradientStop.opacity` → `stop-opacity` (`schema.ts:97`, `resolve.ts:287`); `Paint.fillRule` (`schema.ts:30`); `clipPath`/`mask` Defs with `userSpaceOnUse` + `Base.clip`/`Base.mask` (`schema.ts:62-63`, `resolve.ts:346-360,374-375`). The codec round-trips all of these (`xml.test.ts:118-123`). The wedge-fan reuses the existing `clipPath` mechanism — **the "need a new clip primitive" caveat is stale.**

**Known leak to honor (not fix generally in v1):** gradients hardcode `gradientUnits="objectBoundingBox"` (`resolve.ts:299,312`) — a 0..1 top-left, y-down bbox space, **not** the IR's −1..1 center-origin space. v1 ruling: **keep `objectBoundingBox`, author all auto-generated material/conic gradients directly in bbox 0..1**, and **explicitly teach this in `.pi/SYSTEM.illustration.md`** (a centered conic is `{0.5,0.5}`, NOT `{0,0}`; a top-lit linear is `from {0.5,0} → to {0.5,1}`). Do not attempt a general −1..1→0..1 conversion (needs per-shape bbox the resolver doesn't compute). A raster gate (`B-BBOX-TOPLIT`, Slice 3) proves the convention so the model isn't left to guess (addresses review `missedFromResearch[0]`).

---

## 3. Ordered slices

Effort: **S** < **M** < **L**. Execute top-to-bottom; each is independently shippable and keeps all 47 tests green.

**Pinned `resolve()` pass order (final — every dependent slice references this):**
```
applyConstraints  →  applyMaterials  →  expandConics  →  applyImperfection  →  defEl emission
```
This ordering is load-bearing: `applyMaterials` may assign a `conicGradient` fill (brushed-metal), which `expandConics` must then rewrite into wedges; `applyImperfection` runs last on the fully-materialized clone so jitter composes over real transforms (addresses review low-severity ordering issue).

---

### Slice 0 — resvg material-filter capability spike (BLOCKING)
**Effort:** S **Dependencies:** none
**Files:** new `test/picasso_render_capability.test.ts` (+ a shared `analyzePixels` helper, inline in the test file).

**IR/XML:** none.

**Deterministic-compiler change:** none — pins existing `rasterize()` behavior so a resvg bump can't silently break QC. Helper (verified API): `new Resvg(svg,{fitTo:{mode:'width',value:width},background:'#ffffff'}).render()` exposes `.pixels` (RGBA `Buffer`, length `4*w*h`), `.width`, `.height`. Compute `{colored, distinct, topDark, botDark, lightBand, darkBand}` where `colored` = pixels with `A≥8` and not near-white (`R,G,B` all `>247`); `distinct` = count of distinct quantized RGB buckets.

**Test/gate — each probe states its EXACT `fitTo` width (gates are render-size-sensitive; floors carry ≥30% anti-flat margin, the conic null is exact):**

| Probe | Width | Assertion |
|---|---|---|
| `feDropShadow` via `<g filter>` wrapper | 64 | `colored > 3000 && distinct > 20` |
| two-tone directional bevel (`feOffset`×2 + `feComposite operator="out"` + `feFlood` + `feMerge`), **dark base `#333`, intensity 0.9** | 128 | `colored > 800 && distinct ≥ 8 && lightBand ≥ 1 && darkBand ≥ 1` (luminance threshold `<80`) |
| `feSpecularLighting`+`feDistantLight(azimuth 235, elevation 55)` + `feComposite arithmetic` | 128 | `colored > 1200 && distinct ≥ 6` (specular highlight present) |
| `feDiffuseLighting`+`feDistantLight(75,55)` | 64 | `colored > 1500 && distinct ≥ 6` |
| `feColorMatrix type="saturate"` | 64 | `colored > 1500 && distinct ≥ 8` |
| `feMorphology`+`feFlood`+`feComposite` | 64 | `colored > 600` |
| **native CSS conic (negative control)** | 64 | `distinct === 1` (VERIFIED — *not* `colored===0`; justifies wedge-fan) |

If any v1 filter no-ops here, that material is cut **before** any IR lands. The `feSpecularLighting` probe gates the Lambert/Phong path used by `glossy-screen` in Slice 3.

---

### Slice 1 — `globalLight` + material IR fields (schema-only, inert)
**Effort:** S **Dependencies:** 0
**Files:** `src/ir/types.ts`, `src/ir/schema.ts`, `src/ir/xml.ts`, extend `test/xml.test.ts` + `test/schema.test.ts`.

**IR/spec/XML additions:**

`types.ts` — new interfaces + `Base`/`Document` fields:
```ts
export interface GlobalLight {
  angleDeg: number          // y-up CCW; 0=+x, 90=straight up. Drives shadow + bevel direction.
  intensity?: number        // 0..1, default 1
  elevation?: number        // 0..90 surface tilt, default 45
}
export type MaterialPreset =
  | 'matte-plastic' | 'brushed-metal' | 'glossy-screen'
  | 'matte-paper'   | 'rubber'        | 'glass'
export interface Jitter { rotationDeg?: number; offset?: number; peelCorner?: 'tl'|'tr'|'bl'|'br' }

// Base gains:
material?: MaterialPreset
elevation?: number          // shadow-size hint; 0 = flush
jitter?: Jitter
// Document gains:
globalLight?: GlobalLight
imperfection?: { seed: number }
```

`schema.ts` — define shared zod objects near `Paint` (~`:25`); add three fields to **shared `baseFields`** (`:58-64`); add two fields to **BOTH** `DocumentSchema` (`:129`) and `DocumentFlatSchema` (`:166`):
```ts
const MaterialPreset = z.enum(['matte-plastic','brushed-metal','glossy-screen','matte-paper','rubber','glass'])
const Jitter = z.object({ rotationDeg: z.number().optional(), offset: z.number().optional(), peelCorner: z.enum(['tl','tr','bl','br']).optional() })
const GlobalLight = z.object({ angleDeg: z.number(), intensity: z.number().optional(), elevation: z.number().optional() })
const Imperfection = z.object({ seed: z.number() })
// baseFields += material: MaterialPreset.optional(), elevation: z.number().optional(), jitter: Jitter.optional()
// both Document schemas += globalLight: GlobalLight.optional(), imperfection: Imperfection.optional()
```

`xml.ts` codec. **Jitter is emitted as FLAT, separate camelCase attrs** (`jitterRot`, `jitterOff`, `jitterPeel`) — matching the existing flat scalar convention (e.g. `strokeWidth`, `fontSize`); **no packed `rot= off=` mini-language** (this guarantees deep-equal round-trip with optional-field omission — addresses review medium-severity codec issue):
```ts
// Document emit (rootAttrs in documentToXml):
//   if (doc.globalLight) rootAttrs.globalLight = `${num(g.angleDeg)}${g.intensity!=null?` ${num(g.intensity)}`:''}${g.elevation!=null?` ${num(g.elevation)}`:''}`
//   if (doc.imperfection) rootAttrs.seed = String(doc.imperfection.seed)
// Shape emit (baseAttrs):
//   if (s.material) a.material = s.material
//   if (s.elevation != null) a.elevation = num(s.elevation)
//   if (s.jitter?.rotationDeg != null) a.jitterRot = num(s.jitter.rotationDeg)
//   if (s.jitter?.offset != null)      a.jitterOff = num(s.jitter.offset)
//   if (s.jitter?.peelCorner)          a.jitterPeel = s.jitter.peelCorner
```
Parse (`parseDocument`/`applyBase`) is the exact inverse. Because `parseAttributeValue:false`, every value arrives as a **string** → `Number()`-coerce each numeric (`angleDeg`/`intensity`/`elevation`/`jitterRot`/`jitterOff`/`seed`); reconstruct `jitter` only from present sub-keys (omit `jitter` entirely if all absent, so `{}` never appears). `globalLight` parses by splitting on whitespace, coercing 1–3 positional numbers.

**XML the agent authors:**
```xml
<Document size="512" background="#15171c" globalLight="75 1 60" seed="7">
  <Root>
    <Rect id="deckBody" center="0 0" width="1.7" height="1.35" rx="0.08"
          material="matte-plastic" elevation="3"
          jitterRot="8" jitterOff="0.01" jitterPeel="tr" />
  </Root>
</Document>
```

**Deterministic-compiler change:** NONE. Fields are inert; the resolver ignores them this slice.

**Test/gate:** **Extend the EXISTING `xml.test.ts` fixture** (`:67-116`, guarded by the `toEqual` deep-equality at `:122`) with: `globalLight` + `imperfection` on the document, and a shape carrying `material` + `elevation` + a full `jitter` (`rotationDeg`/`offset`/`peelCorner`). This makes the deep-equality the actual round-trip guard (`G-XML-ROUNDTRIP`). Add a `schema.test.ts` case asserting `DocumentFlatSchema.safeParse` accepts `material`+`globalLight` (`G-FLAT-PARITY`), and a `G-FIELD-PRESENT` case: `validateDocument(...).doc.root.children[i].material === 'matte-plastic'` survives. **Rationale for `G-FIELD-PRESENT` (corrected):** zod's default `.object()` *does strip unknown keys*; the field survives precisely **because it was added to `baseFields` (a known key)**. The test guards that the field was correctly *added to the schema* — not that zod passes through unknowns (it does not).

---

### Slice 2 — two-tone `bevel` Def (correct inset, NOT a smear)
**Effort:** M **Dependencies:** 1
**Files:** `src/ir/types.ts`, `src/ir/schema.ts`, `src/ir/xml.ts`, `src/compile/resolve.ts`, new `test/picasso_materials.test.ts`.

**IR/spec/XML additions:**

`types.ts` `Def` union:
```ts
| { kind: 'bevel'; id: string; widthPx?: number; intensity?: number; lightColor?: Color; darkColor?: Color }
```
`schema.ts` — add to **`gradientShadowDefs`** (`:100-105`, feeds both `Def` and `DefFlat`; bevel is non-recursive, safe for weak models):
```ts
z.object({ kind: z.literal('bevel'), id: z.string(), widthPx: z.number().optional(), intensity: z.number().optional(), lightColor: Color.optional(), darkColor: Color.optional() }),
```
`xml.ts` — `DEF_TAG += bevel: 'Bevel'`; `emitDef` leaf with optional attrs; `parseDef` inverse.

**XML the agent authors:** `<Bevel id="deckBevel" widthPx="3" intensity="0.6" />`

**Deterministic-compiler change:** new `case 'bevel'` in `defEl` (`resolve.ts:292`) emitting a **correct two-tone inset** (do NOT reuse `innerShadow` `:335-345`, which is `feComposite operator="over"` = a smear over `SourceGraphic`). Verified-rendering shape:
```
<filter id="..bevel.." x="-20%" y="-20%" width="140%" height="140%">
  <feOffset in="SourceAlpha" dx={-dir.dx*w} dy={-dir.dy*w} result="o1"/>
  <feComposite in="SourceAlpha" in2="o1" operator="out" result="darkEdge"/>
  <feFlood flood-color={darkColor} flood-opacity={intensity}/>
  <feComposite in2="darkEdge" operator="in" result="dark"/>
  <feOffset in="SourceAlpha" dx={dir.dx*w} dy={dir.dy*w} result="o2"/>
  <feComposite in="SourceAlpha" in2="o2" operator="out" result="lightEdge"/>
  <feFlood flood-color={lightColor} flood-opacity={intensity}/>
  <feComposite in2="lightEdge" operator="in" result="light"/>
  <feMerge><feMergeNode in="SourceGraphic"/><feMergeNode in="dark"/><feMergeNode in="light"/></feMerge>
</filter>
```
`w = (widthPx ?? 3) / (size/2)` (filter user units are normalized inside the npMatrix group → divide px by `size/2`). `dir` defaults to a fixed down-right when no `globalLight`; Slice 3's `applyMaterials` overrides per-shape direction. `lightColor`/`darkColor` default white/black this slice (OKLCH-derived in Slice 3). Each child is an `SvgEl` — serializer unchanged.

**Test/gate (`picasso_materials.test.ts`):** compile a doc whose shape carries `filter:['bevelId']`; assert the emitted `<filter id=...bevel...>` contains `feComposite` with `operator="out"` (proves inset, not smear). Then rasterize at **128px** with a **pinned fixture: host fill `#444`, bevel `intensity 0.85`, `darkColor #202020`** — measured `lightBand=611, darkBand=3467`, both `≥1` at luminance threshold `<80`. **Do NOT use the default `intensity 0.6` over a mid-tone base** — at 0.6 the composited dark edge never crosses `lum<80` (`darkBand=0`); the gate fixture must pin base color + intensity so both bands hold simultaneously (addresses review high-severity darkBand issue).

---

### Slice 2.5 — `color.ts` OKLCH micro-slice (shared, created BEFORE Slices 3 & 8a)
**Effort:** S **Dependencies:** none
**Files:** new `src/compile/color.ts`, new `test/sanji_color.test.ts` (first assertions), add `culori` dep.

**IR/XML:** none.

**Deterministic-compiler change:** new pure module (`colorToCss` in `resolve.ts` stays unchanged):
```ts
shade(hex, dL)        // OKLCH lightness-only nudge via culori — locks hue/chroma
lerpOklch(a, b, t)    // perceptual interpolation
ramp(hex, n)          // n perceptually-even lightness stops
```
This resolves the circular ordering in the draft (Slice 3 ⇄ Slice 8a both claimed to own `color.ts`). **`color.ts` is authored HERE, once. Slice 3 and Slice 8a both merely CONSUME it.** `culori` is added in this slice.

**Test/gate (`sanji_color.test.ts`):** `I-OKLCH-MONOTONE` — `ramp(hex, 6)` is strictly monotonic in OKLCH lightness; every stop is a valid hex resvg renders (round-trip through `rasterize`). `shade(hex, +0.1)` and `shade(hex, -0.1)` straddle the input lightness; both stay in-gamut hex.

---

### Slice 3 — `applyMaterials()` resolver pass (the keystone)
**Effort:** L **Dependencies:** 2, 2.5
**Files:** `src/compile/resolve.ts`, extend `test/picasso_materials.test.ts`.

**IR/XML additions:** none (consumes Slice 1/2 fields and `color.ts`).

**Deterministic-compiler change:** a pure, table-driven pass run in `resolve()` (`resolve.ts:525-546`) **after `applyConstraints`, before `expandConics`/`defEl`** (per the pinned pass order):
```ts
const constrained = applyConstraints(doc, warnings)
const materialized = applyMaterials(constrained, warnings)   // NEW — returns a structuredClone
// (Slice 5 inserts expandConics here; Slice 6 inserts applyImperfection)
const defs = (materialized.defs ?? []).map((d) => defEl(d, palette, warnings))
// outer group iterates materialized.root.children; background from materialized
```
`applyMaterials(doc): Document` (returns a `structuredClone` — the live IR is never mutated, load-bearing for the re-author/critique loop):
1. `light = doc.globalLight ?? { angleDeg: 90, intensity: 1, elevation: 45 }`.
2. Walk shapes in **stable pre-order by id** (reuse `indexById`, `resolve.ts:227-231`). For each shape with `material`:
   - Look up `MATERIAL_TABLE[preset]` (pure `Record<MaterialPreset, (ctx)=>{fillDef?, bevelDef?, shadowDefs?, lightingDef?}>`, `ctx = {id, light, elevation, baseColor}`).
   - Generate deterministic Def ids `__mat_fill_<id>`, `__mat_bevel_<id>`, `__mat_shadow_<id>`, `__mat_lit_<id>` (require `shape.id`; else synthesize from pre-order index — never random). Dedupe by id into the cloned `doc.defs`.
   - **Merge, not overwrite:** set `paint.fill = {kind:'url', id:'__mat_fill_<id>'}` only if `fill` is unset; **prepend** bevel+lighting+shadow ids to `paint.filter` only if absent. Explicit author fills/filters always win.
3. **The single y-flip site (invariant 6):**
```ts
function lightDir(l: GlobalLight){ const t=l.angleDeg*Math.PI/180; return {ux:Math.cos(t), uy:Math.sin(t)} }
function toFilterDir(d:{ux:number;uy:number}){ return {dx:d.ux, dy:-d.uy} }   // flip y exactly once
```
   - Bevel `dir = toFilterDir(lightDir(light))`; shadow `dx/dy = toFilterDir` of the *away*-from-light direction; `blur = 0.01 + 0.012*elevation`, low-alpha black. Reuse the existing `dropShadow` Def (`resolve.ts:319-334`). Emit **two** dropShadows per elevated shape (tight contact-AO `blur≈0.004` + soft cast `blur≈0.03*elevation`).
4. **All gradients authored directly in bbox 0..1** (sidesteps the `objectBoundingBox` leak). `MATERIAL_TABLE` rows:
   - `matte-plastic` — soft top-lit linear (`from {0.5,0}→to {0.5,1}`) + bevel 0.5 + soft cast shadow.
   - `glossy-screen` — **Lambert/Phong row (honors the thesis):** dark base fill + a `feSpecularLighting`+`feDistantLight` lighting Def (`__mat_lit_<id>`, azimuth/elevation derived from `globalLight` via the same `toFilterDir`/elevation mapping, then `feComposite operator="arithmetic"` over the source) + a thin top highlight + hard near shadow. This is the v1 delivery of "real SVG-filter lighting" (Slice 0's `feSpecularLighting` probe gates it).
   - `matte-paper` — flat, no gradient, soft contact only.
   - `rubber` — soft radial + dark-biased bevel.
   - `glass` — transparent linear (`GradientStop.opacity`) + radial highlight.
   - `brushed-metal` — **linear fallback in this slice; Slice 5 upgrades it to a `conicGradient` fill** (which `expandConics` then materializes — see pinned order).

   Bevel colors from `color.ts`: `lightColor = shade(base, +0.12)`, `darkColor = shade(base, −0.14)`.

**Test/gate:**
- **`D-SHADOW-FALLS-DOWN`** (re-calibrated y-flip tripwire — the draft's `botDark>10*topDark` over ALL dark pixels FAILS on a correct impl because `feDropShadow` re-renders the centered SourceGraphic in both halves): use a shape with a **clearly non-gray fill (`#cc2222`)**; count **only near-gray shadow-tone pixels** (`|R−G|<20 && |G−B|<20 && 20<R<200`), split top/bottom. With `globalLight.angleDeg=90` + one elevated shape compiled through the **real `applyMaterials`**, assert `botDark > 0 && topDark === 0` (or `botDark > 5*topDark`). Verified: shadow `dy≈0.06` gives `topDark=0, botDark=16`; `dy≈0.12` gives `0/48`.
- **`B-BBOX-TOPLIT`** (proves the documented bbox-0..1 convention renders correctly — closes review `missedFromResearch[0]`): a `matte-plastic` shape whose generated linear runs `from {0.5,0}→to {0.5,1}` rasterizes with its **light band in the top half** of the shape's bbox.
- **`D-BEVEL-LIT-EDGE`**: `angleDeg=90` ⇒ light band on the **top** inner edge, dark on the bottom (sample a center column).
- **`D-RELIGHT`** (no raster): flipping `angleDeg` by 180° flips the sign of every derived shadow `dx/dy` and swaps bevel light/dark — pure property test on `applyMaterials` output.
- **`D-SPECULAR-PRESENT`**: a `glossy-screen` shape emits a `<filter>` containing `feSpecularLighting`+`feDistantLight`, and rasterizes to a specular highlight (`distinct ≥ 6` at 128px).
- **`G-MAT-SILENT`**: a material-free doc still yields `warnings:[]` (protects `core.test.ts` clean-doc gate and the `generate.ts` adopt-on-zero-warnings gate).
- **Determinism**: `compileToSvg(doc).svg === compileToSvg(structuredClone(doc)).svg`.
- **G-BASELINE still 47/0.**

---

### Slice 4 — `illustrationMode` agent prompt via explicit `DefaultResourceLoader`
**Effort:** M **Dependencies:** 1–3 (prompt develops in parallel; needs 0–3 for the look)
**Files:** new `.pi/SYSTEM.illustration.md`, `src/agent/run.ts`, `src/agent/tools.ts`, extend `test/agent_tools.test.ts`.

**IR/XML additions:** none. **Deterministic-compiler change:** none.

**Agent wiring (re-specified against the real SDK — the draft's `systemFile`/`cwd-composition` hand-wave is unbuildable: `CreateAgentSessionOptions` has NO `systemPrompt`/`systemFile`, verified `sdk.d.ts:11-57`).** The supported path is to construct a `DefaultResourceLoader` explicitly and pass it as `createAgentSession({ resourceLoader })` (`sdk.d.ts:49-50`). `DefaultResourceLoaderOptions.systemPrompt?: string` (`resource-loader.d.ts:76`) is treated by `resolvePromptInput` (`resource-loader.js:14-28`) as a **file path if `existsSync(input)`**, else a literal string — so an **absolute** path to the file works:
```ts
import {
  createAgentSession, AuthStorage, ModelRegistry, SessionManager,
  DefaultResourceLoader, SettingsManager,            // both verified exported (index.d.ts:15,18)
} from '@earendil-works/pi-coding-agent'

// run.ts gains opts.mode?: 'logo' | 'illustration' (default 'logo').
const cwd = opts.cwd ?? PROJECT_ROOT
const agentDir = /* existing default, e.g. resolve(homedir(),'.pi/agent') */
let resourceLoader: DefaultResourceLoader | undefined
if (opts.mode === 'illustration') {
  const systemPrompt = resolve(cwd, '.pi/SYSTEM.illustration.md')   // ABSOLUTE → existsSync true → file read
  resourceLoader = new DefaultResourceLoader({
    cwd, agentDir,
    settingsManager: SettingsManager.create(cwd, agentDir),
    systemPrompt,
  })
  await resourceLoader.reload()
}
const { session } = await createAgentSession({
  model, authStorage, modelRegistry,
  sessionManager: SessionManager.inMemory(),
  cwd, noTools: 'builtin', customTools: tools,
  ...(resourceLoader ? { resourceLoader } : {}),   // logo path passes NOTHING → default loader → .pi/SYSTEM.md unchanged
})
```
- The `session.prompt` text (`run.ts:70-74`) is mode-branched: `"Design a logo for this brief…"` (logo, byte-identical) vs `"Illustrate this object as a skeuomorphic SVG…"`.
- The **logo path is untouched**: when `mode !== 'illustration'`, no `resourceLoader` is passed, so the default loader discovers `.pi/SYSTEM.md` exactly as today (`resource-loader.js:744`). `.pi/SYSTEM.md` stays byte-identical.
- `makeTools` (`tools.ts:34`): keep `author_design`/`render`/`finalize` and `noTools:'builtin'` unchanged — **materials need no new tool** (they're IR fields). Thread `mode` into `ToolOptions` so `render()` picks the overlay (Slice 7).

**`.pi/SYSTEM.illustration.md` content:** the same MoonXML shape/coordinate grammar (reuse the table from `.pi/SYSTEM.md`) **plus** the Picasso authoring contract: author the **back-to-front layer stack as nested `<Group>`s**; tag layers with `material` + `elevation`; set `globalLight` once on `<Document>`; **never** write gradient stops, shadow offsets, or bevel directions — the resolver derives them. **Explicitly teach the bbox-0..1 gradient exception** (a "centered" conic is `0.5 0.5`, NOT `0 0`; a top-lit linear is `from {0.5,0}→{0.5,1}`) so the model doesn't author centered gradients at the top-left. Include the worked turntable example (deck body `matte-plastic`, platter `brushed-metal`, sticker `matte-paper` + `jitter`).

**Test/gate (`agent_tools.test.ts`):** a small illustration MoonXML (`globalLight` + a `material` rect) round-trips through `author_design` → `compileToSvg` with `warnings:[]` and a non-flat raster. Add a unit test that `runAgent(brief,{mode:'illustration'})` constructs a `DefaultResourceLoader` whose `getSystemPrompt()` returns the illustration prompt body (assert it contains a Picasso-only sentinel string). Logo path tests untouched.

---

### Slice 5 — `conicGradient` Def → clipped wedge-fan synthesis
**Effort:** M **Dependencies:** 3 (reuses the existing `clipPath` mechanism)
**Files:** `src/ir/types.ts`, `src/ir/schema.ts`, `src/ir/xml.ts`, `src/compile/resolve.ts`, new `test/picasso_conic.test.ts`.

**IR/spec/XML additions:**

`types.ts` `Def` union:
```ts
| { kind: 'conicGradient'; id: string; center: Vec2 /* bbox 0..1, default 0.5/0.5 */; fromAngleDeg?: number; segments?: number; stops: (GradientStop & { angle?: number })[] }
```
`schema.ts` — `ConicStop = z.object({offset, color, opacity?, angle?})`; add `conicGradient` to **`gradientShadowDefs`** (`:100-105`). `xml.ts` — `DEF_TAG += conicGradient:'ConicGradient'`; `emitDef`/`parseDef` arms; a `parseConicStops` reading per-stop `angle` (otherwise identical to the existing `<Stop>` parse).

**XML the agent authors:**
```xml
<ConicGradient id="platterMetal" center="0.5 0.5" fromAngleDeg="0">
  <Stop offset="0" color="silver" /><Stop offset="0.25" color="#9aa0aa" />
  <Stop offset="0.5" color="silver" /><Stop offset="1" color="silver" />
</ConicGradient>
```

**Deterministic-compiler change:** a pre-pass `expandConics()` running **after `applyMaterials`, before `applyImperfection`/`defEl`** (per the pinned pass order — so the brushed-metal→conic fill assigned in `applyMaterials` IS reachable). A conic isn't a `<filter>`/gradient; it **replaces the host fill with a clipped wedge `<g>`**. When a shape's `fill` is `{kind:'url', id}` referencing a `conicGradient`, rewrite the shape into a `group` of N wedge `PathShape`s + a generated `clipPath` Def (reuse `resolve.ts:346-354`, `userSpaceOnUse`) wrapping the host's original geometry.

**New `bboxRadius(host: Shape): number` helper (a real ~25-LOC function in normalized center-origin space, NOT a `geomCenter` switch tweak — `geomCenter` returns a center with no extent; addresses review medium-severity issue). It runs BEFORE the npMatrix conversion, consistent with wedge `PathShape`s feeding `buildShapeEl`:**
```
circle   → r
ellipse  → max(rx, ry)
rect     → hypot(width/2, height/2)
polyline/polygon → max dist of points from geomCenter(s)
path     → max dist of every command 'to' point from geomCenter(s)
group    → max over children of (bboxRadius(child) + dist(geomCenter(child), geomCenter(group)))
text/line/symmetry → fall back to a small default (text not a conic host in v1)
```
Wedge math:
```
R = bboxRadius(host) * 1.05 ;  N = segments ?? 48 ;  from = fromAngleDeg ?? 0
for k in 0..N-1: a0=from+360k/N, a1=from+360(k+1)/N
  wedge = path[ M c, L ring(R,a0), L ring(R,a1), Z ]   (ring() from space.ts:58)
  color = lerpOklch over stops by mid-angle fraction (k+0.5)/N
```
Each wedge is a standard `PathShape` → existing `buildShapeEl` path branch (`resolve.ts:385`). svgo (`finalize/optimize.ts`) collapses identical adjacent wedges, bounding cost.

**Test/gate (`picasso_conic.test.ts`):**
- **C-NATIVE-CONIC-NULL**: a raw CSS `conic-gradient` fill rasterizes to `distinct === 1` (flat fallback — justifies synthesis). 64px.
- **C-WEDGE-FAN-RENDERS**: the synthesized fan rasterizes to `colored > 4000 && distinct ≥ 5`. 64px.
- **C-WEDGE-FAN-STRUCTURE** (no raster): `resolve()` expands one conic-filled circle into exactly N `<path>` children inside a `clipPath`-referencing `<g>`.
- **C-BBOXRADIUS** (unit): `bboxRadius` per kind matches hand-computed values (circle/rect/ellipse/polygon/path/group).
- **C-BRUSHED-METAL-WEDGES** (regression for the pinned order): a `brushed-metal` shape, after `applyMaterials` **then** `expandConics`, compiles to N wedge `<path>` children (proves brushed-metal doesn't silently render flat).

---

### Slice 6 — seeded imperfection (`applyImperfection()`)
**Effort:** M **Dependencies:** 3
**Files:** `src/compile/prng.ts` (new), `src/compile/resolve.ts`, new `test/picasso_imperfection.test.ts`.

**IR/XML additions:** none (`Document.imperfection` + `Base.jitter` added Slice 1).

**Deterministic-compiler change:** `src/compile/prng.ts` = a ~12-line `mulberry32(seed)`. `applyImperfection(doc)` runs **last, after `expandConics`** (per the pinned pass order), gated on `doc.imperfection?.seed != null` (else total no-op). Walk in **stable id order**; **seed each shape from `mulberry32(seed ^ hash(id))`** (not one shared stream) so adding a later jittered shape never shifts earlier draws — critical because re-authored IR may reorder. Per `jitter`, consume draws in fixed order:
- `rotationDeg` → compose `rotate(r*jitter.rotationDeg)` into `transform` (merge via the existing transform handling).
- `offset` → add `(rx,ry)*jitter.offset` to `transform.translate`.
- `peelCorner` → emit a small lifted-corner `path` sibling. **`peelCorner` is IMPLEMENTED IN THIS SLICE, not deferred** — Slice 1 added it to the schema/codec, so deferring the resolver behavior would make an authored `peelCorner` a silently-ignored valid field, violating the codec invariant's spirit (addresses review low-severity issue). It is the last jitter draw consumed.

**Test/gate (`picasso_imperfection.test.ts`):**
- **E-DETERMINISM**: `compileToSvg(doc).svg === compileToSvg(structuredClone(doc)).svg` with `imperfection.seed` set.
- **E-SEED-SENSITIVITY**: `seed:7` ≠ `seed:8`, but `seed:7` twice identical.
- **E-STABLE-ID-ORDER**: reordering two id'd siblings with identical geometry doesn't change which draw each gets.
- **E-OFF-BY-DEFAULT**: no `imperfection` ⇒ byte-identical to a pre-feature snapshot.
- **E-PEEL-RENDERS**: a shape with `jitterPeel="tr"` emits the lifted-corner `<path>` sibling and rasterizes non-flat.
- **`Math.random` grep guard**: a test that fails if `src/` contains `Math.random`.

---

### Slice 7 — QC: light-direction overlay + skeuo rubric
**Effort:** M **Dependencies:** 3, 4
**Files:** `src/raster/overlay.ts`, `src/agent/tools.ts`, `.pi/SYSTEM.illustration.md`, extend the overlay test in `picasso_materials.test.ts`.

**IR/XML additions:** none. **Deterministic-compiler change:** `overlay.ts` `GuideOptions` gains `kind?: 'rings' | 'light'`. Add a `lightArrow(size, angleDeg)` overlay branch (an arrow from center in the light direction + a depth-order legend) alongside the existing golden-ring `guideGroup`. `render()` (`tools.ts:78-82`) calls `withGuides` mode-aware (threaded via Slice 4's `ToolOptions.mode`): golden-rings for logo, light-arrow for illustration. **Logo overlay byte-identical.**

**Agent/rubric:** the skeuo rubric lives in `.pi/SYSTEM.illustration.md` — grade **lighting consistency** (do all shadows fall the way the light arrow points?), **material plausibility**, **depth order** (back-to-front layering), **shadow softness vs elevation**. Not symmetry.

**Test/gate:** the light-arrow overlay SVG still rasterizes (smoke test mirroring `core.test.ts`); logo `withGuides` output unchanged (byte-equality snapshot).

---

### Slice 8a — OKLCH lightness ramps in variations (Sanji)
**Effort:** S **Dependencies:** 2.5 (consumes `color.ts`)
**Files:** `src/finalize/variations.ts`, extend `test/sanji_color.test.ts`.

**Deterministic-compiler change:** replace the luma heuristic `lightnessOf` (`variations.ts:55-66`) usage in `darken`/`monoize` with `color.ts`'s OKLCH lightness — perceptually-even dark-mode lifts. **Keep `lightnessOf` as a fallback** for non-OKLCH-representable inputs; additive, must not break the variation tests in `finalize_raster.test.ts`.

**Test/gate:** the existing `light/dark/mono/favicon` tests stay green; `sanji_color.test.ts` already covers `I-OKLCH-MONOTONE` (Slice 2.5) — extend it to assert `darken`/`monoize` outputs are valid hex resvg renders.

---

### Slice 8b — `feColorMatrix` duotone/mono variant (Sanji)
**Effort:** S **Dependencies:** 0 (Slice-0 spike proves `feColorMatrix` renders)
**Files:** `src/finalize/variations.ts`, extend `test/sanji_color.test.ts`.

**Deterministic-compiler change:** add `'duotone'` to `VariationName` (`variations.ts:8`) emitting an `feColorMatrix` filter on the root group rather than a per-shape color walk. Composes with the existing mono mapping without double-applying.

**Test/gate:** **I-DUOTONE-MONO** — renders `distinct ≤ N` (palette collapse) while `colored >` floor (verified `feColorMatrix saturate` ⇒ `distinct:16` at 64px).

---

## 4. New npm dependencies

| Library | Version | License | Slice | Why |
|---|---|---|---|---|
| **culori** | `^4.0.1` | MIT | 2.5 (consumed by 3, 8a) | OKLCH lightness-only shading + perceptual ramps (`shade`/`lerpOklch`/`ramp` in `color.ts`). Tree-shakeable, zero native build — safe beside `@resvg/resvg-js`. **The only new dep for v1.** |

No other deps for v1: bevel/conic/imperfection/material/specular-lighting filters are hand-emitted SVG via the existing `SvgEl` tree; `mulberry32` is ~12 lines (no `seedrandom`); wedge-fan is plain `<path>` math. This preserves the deterministic-compiler thesis (no library writes pixels/paths). `roughjs@^4.6.6` (MIT) is added only when the deferred Rough.js pass is scheduled — not speculatively.

---

## 5. Back-compat gates (must stay green)

- **G-BASELINE:** `npx vitest run` ⇒ **≥47 prior tests pass, 0 fail**, after every slice. New slice tests add to the count.
- **G-COMPILE-CLEAN:** the `core.test.ts` + `schema.test.ts` clean-doc `warnings:[]` cases — every new resolver pass (`applyMaterials`/`expandConics`/`applyImperfection`) pushes **zero** warnings on a feature-free doc (the `generate.ts` adopt-on-zero-warnings gate depends on it).
- **G-XML-ROUNDTRIP:** `xml.test.ts:122` `toEqual` deep-equality covers every new field; each slice's codec update extends the **existing** fixture (definition-of-done).
- **G-SCHEMA-MIRROR / G-FLAT-PARITY:** `schema.test.ts` — new `Base` fields and new Defs appear in BOTH recursive and flat schemas.
- **LOGO-PATH-IDENTICAL:** with `mode` unset/`'logo'`, `runAgent` passes **no** `resourceLoader`, `.pi/SYSTEM.md` is byte-unchanged, and logo `author_design`/`render`/`finalize` output is byte-identical to pre-feature (snapshot).
- **Untouched / locked:** `src/llm/schemas.ts`, `src/pipeline/generate.ts`, `src/modes/logo.ts`, `src/modes/types.ts`, `src/coords/space.ts`, `.pi/SYSTEM.md`, the `patch.ts` `UNSAFE_KEYS`/`setNested`/`structuredClone` guards, and existing `colorToCss`.
- **Standing rule:** `npm run typecheck` clean each slice.

---

## 6. Deferred follow-ons

- **Critic `PatchOp` widening** (`llm/schemas.ts`: `setAttr value:z.number()`, `Color` lacks `{kind:'url'}`, `Paint` lacks `filter`, no `setMaterial`) — serves only the **legacy `pipeline/generate.ts`** path, which the real agent bypasses; the agent expresses materials by re-authoring MoonXML. Revive only if that pipeline returns.
- **Broader Lambert/Phong material set** — v1 wires only `glossy-screen` to `feSpecularLighting`+`feDistantLight` (the thesis-honoring proof). A full diffuse/specular preset family (matte via `feDiffuseLighting`, layered specular highlights) is deferred; the Slice-0 `feDiffuseLighting` probe already de-risks it.
- **Shear-projected ground shadow** (geometry-doubled `skewX/scaleY=cot(elev)` cast) — doubles geometry; v1 ships two `feDropShadow`s (contact-AO + soft cast), which render and are far cheaper.
- **Rough.js hand-drawn pass** (`roughen?` flag) — path-level perturbation is bigger than the v1 imperfection PRNG and risks the determinism gate; spike behind the seed first.
- **Boolean path-ops / grid construction, FFD cage, skeleton+IK, `<pattern>` wallpaper tiling, kinetic type / stroke draw-on** — named "big bets" in the brief; out of architecture-fit for a static-SVG v1.
- **Non-square canvas (4:3/16:9)** — touches `npMatrix` (`space.ts:21`) + viewBox (`svg.ts`); isolated, and a turntable reads fine square.
- **`align`/`distribute` constraints** (`resolve.ts:272-275` stub) — orthogonal honesty fix, not skeuo-blocking.
- **Text-to-outline (`opentype.js`/`fontkit`)** — separate research item, unrelated to the material layer.

---

**Critical path:** `0 → 1 → 2 → 2.5 → 3` (spike → fields → bevel → color → keystone). Slice 4 develops in parallel with 2–3. Slices 5, 6, 7, 8a/8b are independent leaves after 3 (5 and 6 also depend on the pinned pass order being in place). The smallest end-to-end skeuomorphic artifact ships at the end of Slice 4 (look from 0–3 + agent authoring from 4). Total v1: 1×L (Slice 3) + 1×S spike + the rest S/M; the already-shipped prerequisites (`Paint.filter`, `GradientStop.opacity`, `fillRule`, clip/mask) removed ~3 slices from the original Picasso plan.

**Files changed by slice (absolute):** `/Users/damioludiran/jays-workspace/svg-agent/src/ir/{types,schema,xml}.ts`; `/src/compile/{resolve,color,prng}.ts` (`color`,`prng` new); `/src/agent/{run,tools}.ts`; `/.pi/SYSTEM.illustration.md` (new); `/src/raster/overlay.ts`; `/src/finalize/variations.ts`; new tests under `/test/` (`picasso_render_capability`, `picasso_materials`, `picasso_conic`, `picasso_imperfection`, `sanji_color`) plus extensions to `xml.test.ts` / `schema.test.ts` / `agent_tools.test.ts`.