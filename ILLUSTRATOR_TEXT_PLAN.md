# Sanji — Illustrator-grade Text / Wordmark Engine

*Synthesized from a 5-facet design workflow (glyph-engine · ir-codec · lowering · harness-critic ·
tests-risks-slicing), each grounded in the real svg-agent code and adversarially critiqued. This doc
is the build plan; the review's confirmed fixes are baked into the decisions below.*

## Thesis — "type IS geometry"

A glyph-outline engine (opentype.js) turns a string into real vector paths in Sanji's coordinate
space. Once type is geometry, **every Illustrator text operation is a transform Sanji already does**:
outline → boolean/offset/extrude/symmetry/materials, tracking → advance math, type-on-path → place +
rotate along a curve. The tell is one line: `baseRings()` in `src/compile/booleans.ts:290` has
`case 'text': return []` — that single stub is *why* text can't compose today. Filling it (for a new
outlined-text kind) makes the whole frame real with **zero changes** to the construction passes.

## Resolved architecture decisions

1. **Engine = opentype.js (MIT, v2.0.0), pinned exact.** Pure-JS, Node + browser (matches the
   resvg-Node + Vite-browser dual target), near-isomorphic to Sanji's `PathCmd`. Rejected fontkit
   (heavier, native surface) and harfbuzzjs (WASM, non-goal complex-script shaping). Check the import
   shape under vite vs vitest and apply the `.default ?? ns` unwrap like `booleans.ts` does for
   polygon-clipping.

2. **A NEW construction kind `outlineText`, NOT a flag on `text`.** Plain `kind:'text'` stays the
   font-dependent `<text>` draft/preview path — **byte-identical** for every existing doc, keeps
   kineticText. `outlineText` is self-contained (carries its own `content`/`font`/`fontSize`/`at`/
   typography) and lowers to ONE path. Self-contained (not a `{child:text}` wrapper) so its flat core
   is **weak-model-schema friendly** (a `{child}` wrapper is inherently recursive → invisible to the
   flat schema the weak models need). Rejected `text + outline:true` — the review proved a standalone
   `outline:true` is silently a no-op (applyConstruction's `rewrite()` only handles container kinds).

3. **Coordinate map — the y-flip landmine (facets contradicted each other; RESOLVED):** read **raw
   `glyph.path.commands`** (font glyf units, **y-UP**, ascender = +y), scale by `fontSize/unitsPerEm`,
   translate to the pen — **NO y-negation**. Do NOT use `glyph.getPath(x,y,size)` (it bakes a y-DOWN
   screen transform → would render upside-down). Outlined text is then a normal y-up path riding the
   single outer npMatrix flip like everything else — it must NOT get the `<text>` counterflip
   (`resolve.ts:2097`). A y-up sentinel test is load-bearing: a lowered `b` is not a `p`; `F` arms
   point up/right.

4. **Fonts: bundle a curated OFL set, vendored in-repo, `font` is a closed registry key (not a CSS
   string).** Determinism rests on fixed font bytes + pinned opentype + pinned options. `fontFamily`
   on the existing `text` shape **stays free-text** (back-compat); `outlineText.font` is the vendored
   enum. Missing font → warn + emit nothing (fail-loud, blocks the adopt gate), never a silent
   fallback. Pin `hinting:false`, `features:{liga:false,rlig:false}` (clean 1:1 glyph-per-char for v1),
   kerning as an explicit `getKerningValue` applied to advance; record these flags beside the font hash.

5. **resvg gets the bundled fonts too.** `rasterize()` currently hardcodes `loadSystemFonts:true` with
   no font seam. Widen `RasterizeOptions` to accept a font config and point it at the vendored fonts
   (`loadSystemFonts:false`, `fontFiles:[…]`, `defaultFontFamily`) so the draft `<text>` poster and
   the critic see the SAME faces that outlining uses. **Note:** this changes rendered *pixels* for
   existing docs (the IR/XML stays byte-identical) — it's the right change and fixes the
   host-dependent non-determinism the critic loop currently suffers.

6. **Font loading is SYNC + eager.** The whole resolver/`compileToSvg` is synchronous (called sync
   from the critic, agent tools, pipeline). Parse all vendored fonts ONCE at module init — Node
   `readFileSync`; browser bundles the bytes (Vite `?arraybuffer`/inlined) so `opentype.parse` runs
   with no `await`/fetch. `FontRegistry.get` returns `Font`, never `Promise`.

## The shape (IR)

```ts
// shared, additive, all-optional → byte-identical when absent
interface TypographyFields {
  tracking?: number       // uniform letter-spacing, normalized
  leading?: number        // multi-line line-height, normalized
  case?: 'upper'|'lower'|'title'|'smallcaps'
  baselineShift?: number  // normalized, +up
  lines?: string[]        // hard multi-line — ENCODED AS A PIPE-JOINED ATTRIBUTE in MoonXML
}                         // (the codec is attribute-only; <Line> child elements are NOT supported)

interface TextShape extends Base, TypographyFields { /* unchanged + the typography fields */ }

interface OutlineTextShape extends Base, TypographyFields {  // NEW construction kind
  kind: 'outlineText'
  at: Vec2; content: string; fontSize: number
  font: FontName            // closed vendored-font key
  anchor?: 'start'|'middle'|'end'
  kerning?: boolean         // default true
  onPath?: { commands: PathCmd[]; side?: 'left'|'right'; startOffset?: number }  // S3 (recursive-only)
  warp?: { kind: 'arc'|'envelope'; amount: number }                              // S4
  flattenTol?: number
}
// + role?: 'wordmark'|'mark' on Base (for faviconize; see lowering §)
```

Flat-schema split: the `outlineText` **core** (no `onPath`/`warp`) goes in `leafSchemas` so weak
models can request outlining; `onPath`/`warp` make it recursive → full schema only.

## The glyph engine — `src/compile/glyphs.ts`

`layoutRun(content, opts) → PlacedGlyph[]` then `glyphRunToMultiPolygon(...)`:
1. raw `glyph.path.commands` (y-up) → Sanji `PathCmd[]`, scaled by `fontSize/unitsPerEm`.
2. **flatten with the EXISTING `flattenToRings(cmds, FLATTEN_TOL)`** — never opentype's own flattener
   (keeps the size-independent fixed-vertex-count + determinism invariant).
3. orient EACH glyph's contours by signed area **at the single-glyph level** (largest = outer CCW, its
   counters = CW) — NOT the per-run single-outer logic (that hollows every letter after the largest).
4. advance: `glyph.advanceWidth*scale + tracking + getKerningValue(prev,cur)*scale`.
5. **THE load-bearing fix — UNION heal:** `polygon-clipping union` all per-glyph polygons into ONE
   clean MultiPolygon (like `offsetMultiPolygon`'s self-union, `booleans.ts:717`). Without it,
   overlapping/kerned glyphs and diacritics **cancel under evenodd** (transparent gaps where letters
   meet). The unioned geometry feeds BOTH the top-level path and the boolean-operand path so they can't
   disagree. Wrap in the per-node try/catch (polygon-clipping throws on degenerate contours).
6. If a non-space glyph contributed zero rings (sub-tolerance hairline) → **warn** (don't silently drop
   letters past the adopt gate).

## Lowering + composition

- `hasConstruction()` += `outlineText`; `applyConstruction` `rewrite()` += `case 'outlineText'` →
  `lowerOutlineText` → `inheritPath(node, ringsToCommands(union))` → ONE evenodd path.
- `lowerToRingsUntransformed` += `case 'outlineText': return glyphRunToMultiPolygon(...)` → composes as
  a boolean/offset/extrude/symmetry operand **for free**.
- Thread the kind through every exhaustive `switch(shape.kind)`: `geomCenter`(→`at`),
  `bboxRadius`(→ small fixed default + comment, NOT font-derived — bboxRadius runs pre-lowering &
  font-free), `geometryOnly`, `mapShapeColors`, `indexById`/`anySnap` (leaf, no recursion),
  `buildShapeEl` (throwing tripwire guard like boolean/extrude), the codec, both schemas.
- **`case` applied at ONE point:** a `renderedRuns(shape)` helper applies case (and expands smallcaps)
  once, consumed by the `<text>` emit, the kineticText splitter, AND `lowerOutlineText` — else the
  draft shows `UPPER` while the outline cuts lowercase.
- **kineticText × outline are mutually exclusive** → explicit warning (kineticText needs live `<text>`).
- **faviconize:** add `role` to `Base`+schema; rewrite `stripText` (`variations.ts:127`) to recurse
  into construction children and drop `role==='wordmark'` nodes — today it only recurses group/symmetry,
  so an outlined wordmark buried in a boolean would silently survive into the icon-only favicon.
- **Emit precision:** thread a higher precision (4–5 dp) through `commandsToD` for the lowered glyph
  path — the default 3 dp collapses glyph detail at logo sizes (zero-length edges, merged serifs).

## Slice sequence (one risk per slice, adversarial review each)

- **S1 — THE KEYSTONE (ships first):** glyph engine + `outlineText` + outline lowering + tracking +
  kerning + vendored font + resvg font-config widening. Proves "type IS geometry": a letter cut by a
  bar, an extruded wordmark, a mirrored monogram — all via existing machinery; outlined text is
  font-independent; existing docs byte-identical. Retires every load-bearing risk (determinism,
  winding/union, y-flip, license, resvg config).
- **S2 — draft typography:** `tracking`/`leading`/`case`/`baselineShift`/`lines` on the live `<text>`
  path (no opentype) + the `renderedRuns` helper + the MoonXML attrs. Cheap, no dep.
- **S3 — type-on-path:** glyph-placement-on-curve GEOMETRY (NOT SVG `<textPath>` — the review rendered
  `<textPath>` and it inverts the arc direction under the outer flip). Arc-length walk + tangent
  rotation (**degrees**, not radians) + `.finite()` guards + drop-past-spine-end warning.
- **S4 — warp/envelope (deferred):** per-vertex arc/bulge remap on the lowered rings; riskiest, last.
- **Throughout:** teach it — `ir_guide.ts` + logo mode + the critic learn outline/tracking/kerning and
  "type is geometry" compositions, and the critic proposes `addOutline` before judging letterforms
  (resvg substitutes a missing font, so outlining is ground truth). The "capability without teaching is
  half-shipped" lesson from the lens P7 arc.

## Test gate (templates exist: extrude / sanji_geometry / extrude-integration)

G1 glyph-ring golden ×2-identical · G2 outlined `d` golden · **multi-glyph solidity** (`'AB'`/`'li'`
→ ≥2 positive outers, each letter's center is ink — catches the union bug) · G6 FONT-INDEPENDENT
(render outlined with `loadSystemFonts:false` → non-empty + equal; a non-outlined `<text>` with no
fonts → different/empty, so the test bites) · G7 boolean-composes (hole present, NaN-free) · G8
extrude-composes · G9 winding/counter-hole donut · G10 BACK-COMPAT-NOOP (no-outlineText doc
byte-identical ×2) · G11 codec round-trip (optional fields absent→absent) · G12 determinism/no-NaN ·
y-up sentinel (`b`≠`p`) · font-byte-hash CI assert · 1 Playwright e2e (browser parity).

## Open forks for the user

1. **Font set + commercial OFL clearance** — fixes every golden, has a licensing dimension. *(asked)*
2. **Outline default:** keep type live during drafts + auto-outline at finalize/export, vs strictly
   opt-in. *Recommend: live drafts + always-outline at finalize.*
3. **Weights:** Regular+Bold per family (lean) vs full ranges/italics vs variable fonts. *Recommend:
   Regular+Bold static per family for max determinism.*
4. **smallcaps:** fake via two font-sizes vs true OpenType `smcp`. *Recommend: fake in v1.*
5. **Per-letter overrides:** none (express via N text nodes / outlineText+boolean). *Recommend: confirm
   no per-letter array — keeps the flat schema clean.*
