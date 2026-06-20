# EXTRUSION_PLAN — 2.5D fake-isometric extrusion (Sanji big-bet #4, Part 3)

Synthesized from a 4-facet design workflow (geometry · shading · IR/codec/schema · verification).

## Goal

Extrude a flat IR shape into a faux-3D block: an offset/depth copy (**top face**) + connecting
**side walls** + **light-driven face shading**, reusing the existing `globalLight` + OKLCH `color.ts`
system. Like `boolean`/`offset`, an `extrude` **lowers to plain `<path>` fills** in `applyConstruction`
(resvg-safe — no SMIL/CSS/filter). It is the third *construction* shape.

## The artifact

```ts
export interface ExtrudeShape extends Base {
  kind: 'extrude'
  child: Shape          // the flat face; lowered to its silhouette, then swept
  depth: number         // extrusion distance (normalized); 0 ⇒ flat face, no walls
  angleDeg?: number     // 2.5D projection azimuth, y-up CCW; default 315 (block trails screen down-right)
  flattenTol?: number   // default FLATTEN_TOL
}
```

Minimal on purpose (no per-face shade-tuning fields in v1 — the constant table below gives good defaults).

## Geometry (pure kernel in `booleans.ts`, color-free)

All math is **y-up normalized** (the single `npMatrix` group does the one y-flip at serialize). New
`extrudeGeometry(child, depth, angleDeg, tol): ExtrudeGeometry`:

- `S = lowerToRings(child, tol)` (reuses all nesting). Empty ⇒ everything empty (caller warns + drops).
- `d = { x: depth·cos(angleDeg°), y: depth·sin(angleDeg°) }` (y-up). **Default angleDeg = 315**: y-up
  `d ≈ depth·(+0.707, −0.707)` → after the serialize y-flip lands as screen **down-right** = the
  canonical isometric block (top face near upper-left, body trailing down-right).
- **Degenerate** `hypot(d) ≤ EPS` (depth 0 or tiny) ⇒ no walls/band; `top = rings(S)`; `footprint = S`.
- **Side walls**: for every edge `(a,b)` of every ring of `S` (outer CCW, holes CW per polygon-clipping):
  `n = edgeNormal(a,b)` (outward unit normal, already correct for CW holes — points toward the solid).
  Build quad `[a, b, b+d, a+d]` (canonicalize to CCW). **Visibility cull**: the quad is a visible outer
  wall iff `n·d > EPS`; `n·d < −EPS` ⇒ interior (hidden, dropped); `|n·d| ≤ EPS` ⇒ edge-on (dropped).
  One uniform test for outer + hole edges — no per-ring sign flip.
- **band** = `union(all visible quads)` → rings (one watertight fill; merges concave overlaps → no seams).
- **top** = `rings(S)` (the **untranslated** silhouette — the near face the viewer sees; `S+d` far face
  is fully occluded → never emitted).
- **footprint** = `union(S, S+d, all-edge-quads)` — the full 2D sweep silhouette, for when an extrude is
  used as a boolean operand / nested in another construction (`lowerToRings`).
- **Facet order**: sort visible facets by the canonical `(minX,minY,firstVertex)` ring key ⇒ deterministic.
- Wrapped throw-safety: the whole kernel call sits in `lowerExtrude`'s try/catch (mirrors `lowerBoolean`).
  `edgeNormal` returns `[0,0]` for zero-length edges → classified degenerate → no div-by-zero, no NaN.

## Shading (in `resolve.ts` `lowerExtrude` — consumes the kernel + color)

Light is y-up (NO `toFilterDir` — we emit geometry/colors, not a filter def). `L = lightDir(globalLight ?? DEFAULT_LIGHT)`.

**Base color** — resolve through the canonical `colorToCss(node.paint?.fill, palette, warnings)` (handles
hex / hsl→hex / palette `ref` / cycle-detect), fall back to `#888888` only for `none` / `url(...)` /
unparseable. (Do **not** use `baseColorOf` — it collapses every non-hex fill to gray, silently breaking
palette-themed logos.)

| Quantity | Formula | Default (I=1, elev=45°) |
|---|---|---|
| `I` | `clamp(intensity ?? 1, 0, 2)` | 1 |
| `elevAtten` | `sin(elevation·π/180)` | 0.707 |
| **Top** dL | `+0.10 · I · (0.5 + 0.5·elevAtten)` | +0.085 (lightest face) |
| **Side** dL | `clamp(−0.16 + 0.10·I·clamp(n·L,−1,1), −0.45, −0.02)` | −0.06 (lit) … −0.26 (away) |
| **Band** | `shade(base, −0.45)` | darkest (≤ every side → can't peek lighter) |
| **Face stroke** | `stroke = fill`, `strokeWidth = 0.004` | self-colored hairline (kills AA seams) |

Side shade is **monotonic in `n·L`** ⇒ the wall most aligned with the light is strictly the lightest
side; most anti-aligned is darkest; top is strictly above every side. That ordering is the falsifiable
"light-driven" claim.

**Lowered Group** (paint order = z-order, back→front):
```
group(id=node.id, transform=node.transform, clip, mask, animate) {
  [0]    band  path  (shade(base,−0.45), evenodd, self-stroke)   — drawn first; AA-crack backstop
  [1..k] facet paths (per-edge Lambert shade, evenodd, self-stroke), canonical order
  [last] top   path  (shade(base, +dL_top), node-coloured near face, evenodd, self-stroke)
}
```
Faces are **plain hex-fill paths with NO `material`** → `applyMaterials` (runs after) leaves them
untouched (no double-shading). `node.material` is intentionally ignored in v1. `node.elevation` (if set)
attaches to the **bottom-most path** (band, else top) so one coherent shadow sits under the whole block.

## Files to touch

- `src/ir/types.ts` — `ExtrudeShape` + `| ExtrudeShape` in the `Shape` union.
- `src/compile/booleans.ts` — `extrudeGeometry` + `ExtrudeGeometry` (pure); `case 'extrude'` in
  `baseRings` (no-op container group, returns `[]`) + `lowerToRingsUntransformed` (returns `footprint`).
- `src/compile/resolve.ts` — `lowerExtrude` (Group of paths); `applyConstruction.rewrite` `extrude` arm
  (capture `clone.palette`/`clone.globalLight`); `hasConstruction` arm (+ recurse `child`); exhaustive
  arms in `geomCenter` (→ `geomCenter(child)`), `bboxRadius` (→ `bboxRadius(child)+|depth|`),
  `geometryOnly` (structural copy); throw-guard arm in `buildShapeEl` ("reached buildShapeEl — applyConstruction must run first").
- `src/ir/xml.ts` — `SHAPE_TAG.extrude='Extrude'`; `emitShape` case (gate optional attrs on `!= null`);
  `parseShape` case (one required child, `Number(at.depth)`, optional `angleDeg`/`flattenTol`).
- `src/ir/schema.ts` — `extrude` zod object in the recursive `Shape` union (recursive `child`).
- `src/llm/ir_guide.ts` — EXTRUDE blurb + one XML example after the OFFSET block.

## Verification (`test/extrude.test.ts` + `test/extrude-integration.test.ts`)

1. **Geometry/compile** — lowers to >1 path fill (≥3 for a square); `depth=0` ⇒ exactly 1 path; SVG has
   no `NaN` (normal + degenerate + line-child); determinism (`resolve` deep-equal + identical SVG).
2. **Shading discriminator** (core falsifiable claim) — light-aligned side strictly lighter than
   anti-aligned (OKLCH-L); top strictly lightest; band ≤ every side; **rotating `globalLight` flips which
   side is brightest**; **NEGATIVE CONTROL**: `intensity:0` collapses the contrast vs `intensity:1`.
3. **Codec** — round-trip deep-equal with `angleDeg` present AND absent (absent ⇒ not serialized, not
   defaulted-in); nested + `id`/`material` carried.
4. **Additive invariant** — extrude-free doc compiles byte-identically + round-trips; extrude-of-boolean
   lowers both (no `<Boolean>` survives, no NaN).
5. **Raster** — resvg PNG materially larger than blank; differs from the flat-child PNG.
6. **Guide** — `IR_AUTHORING_GUIDE` contains `extrude`/`depth`.
7. **No Playwright** — static SVG, resvg is the renderer of record; raster smoke + OKLCH assertions are
   authoritative and deterministic. A browser engine would test a different, non-authoritative renderer.

## Accepted limitations (v1)

- **Opaque faces.** Face colors are baked via `shade()` → 6-digit hex, so a translucent base (HSL with
  alpha) renders opaque. A solid 3D block is opaque by design — accepted, not a bug.
- **`elevation` is inert on an extrude.** `elevation` only drives a shadow in combination with a
  `material` (applyMaterials processes material-bearing shapes only) — true codebase-wide. Extrude faces
  carry no material (to avoid double-shading), so `elevation` round-trips on the node but emits no shadow.

## Top risks (from the design adversarial pass)

- **R1 cull-test sign / hole winding** — wrong sign extrudes "inside out". Guard: light-tracking test +
  ≥3 walls for a square; normalize rings to CCW-outer/CW-hole before walking edges.
- **R3 additive-invariant breakage** — `hasConstruction` must recognize extrude AND recurse `child`;
  optional attrs must not serialize/default-in. Guard: byte-identical + `not.toContain('angleDeg')`.
- **R4 double-shading** — faces must carry hex fill + NO material; use raw y-up `lightDir` (no `toFilterDir`).
- **R5 AA seams** — union base band + self-colored hairline stroke.
- **R6 determinism** — canonical facet order; top last for occlusion.
- **R9 nested construction** — `hasConstruction` recurses into `extrude.child`; rewrite lowers it.
- **R10 z-order** — emit a **Group of separate fills**, never one unioned evenodd path (would XOR-shred).
