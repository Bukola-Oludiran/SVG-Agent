# Sanji Wallpaper-Group Tiling v1 — Implementation Plan

A wallpaper group is added as ONE new `SymmetryOp` arm (`op: 'wallpaper'`) whose `symmetryInstances()` returns the full `Mat[]` = (the finite set of unit-cell point isometries of the group) × (a rows×cols translation lattice over the group's two basis vectors, centered on origin exactly like the existing `array` op). This reuses the entire instance/render path verbatim — `resolve.ts:1636-1648` already maps `symmetryInstances(op, includeOriginal)` over `emitShape(child)` and wraps each non-identity `Mat` in a `<g transform="matrix(...)">`, so there is NO new shape kind, NO new resolver pass, NO `<defs>`/`<pattern>` change. All 17 plane groups (p1 p2 pm pg cm pmm pmg pgg cmm p4 p4m p4g p3 p3m1 p31m p6 p6m) are in scope. Rendering is EXPLICIT instances (resvg-safe); `<pattern>` is deferred. Correctness rests on a single falsifiable closure-modulo-lattice test that ALL 17 group tables must pass, plus a per-group count invariant. All math is pure and deterministic (no `Date`/`Math.random`); irrational hex/rotation entries are tolerated with an explicit epsilon.

---

## Invariants

These are the load-bearing contracts. Every slice's gate maps back to one of these.

### I1 — Generator-table correctness (the whole game)
For each group, define `P` = the finite list of unit-cell point isometries (the "coset list") and a primitive lattice basis `(v1, v2)`. The table is correct iff:
- **Closure modulo lattice:** for every minimal point-group generator `g` (linear part) and every coset `p ∈ P`, `g∘p` equals the linear part of SOME `p' ∈ P`, AND the residual translation `(p'⁻¹ ∘ g ∘ p).translation` solves to an INTEGER combination of `(v1, v2)` within epsilon. (Verified numerically for all 17 in the facet prototypes; ported to vitest in Slice 5.)
- **Quotient count:** the number of distinct `(linear-part, fractional-cell-coordinate)` cosets equals the canonical order: `p1=1, p2=2, pm/pg/cm=2, pmm/pmg/pgg/cmm=4, p4=4, p4m/p4g=8, p3=3, p3m1/p31m=6, p6=6, p6m=12`.
- **Glide squares to a lattice vector:** for every glide coset `G` (det = −1, nonzero translation along the axis) in pg/pmg/pgg/p4g, `G∘G` has linear part = IDENT and a translation that reduces to `(0,0)` mod `(v1, v2)`.

### I2 — Additive / byte-identical (the codec contract)
For ANY document that does NOT use `op: 'wallpaper'`, `documentToXml(doc)` is BYTE-IDENTICAL to before this change, and `xmlToDocument(documentToXml(doc))` deep-equals `doc`. The only additions are: 1 union arm (`types.ts`), 1 enum + 1 union arm (`schema.ts`, which propagates to BOTH recursive and flat tiers via the shared `SymmetryOp` const), and emit/parse branches keyed on a new `wallpaper` token (`xml.ts`). The existing mirror/radial/repeat/array IR + schema + codec stay exactly as written.

### I3 — Round-trip deep-equal
`xmlToDocument(documentToXml(doc))` deep-equals `doc` for every document containing a wallpaper node of each of the 17 groups (MotionXML round-trip).

### I4 — Determinism + purity
`symmetryInstances` for a wallpaper op is a pure function of `(group, v1, v2, rows, cols)`: same op ⇒ deep-equal `Mat[]` in identical order. No `Date`/`Math.random` in the group table or lattice expansion. Closure assertions run on RAW in-memory `Mat`s + epsilon (NOT `fmt()`-truncated strings; `fmt` at `mat.ts:85` is render-only).

### I5 — No dual-implementation drift
`booleans.ts:331 symmetryMats` is an independent copy of `symmetryInstances` (kept local so the boolean kernel never imports `resolve.ts`; comment at `booleans.ts:326-327`). Its `default` arm (`booleans.ts:363-364`) returns `[IDENT]` — so a wallpaper child under a boolean would SILENTLY render one copy with no error. Fix: extract the table + lattice + coset/basis helpers into a new leaf module `src/coords/wallpaper.ts` imported by BOTH `resolve.ts` and `booleans.ts`. This is the only safe seam.

### I6 — resvg-safe
Render via explicit `<g transform="matrix(...)">` instances (the existing, verified path). `<pattern>` is deferred (see Deferred). A deterministic instance CAP (`MAX_WALLPAPER_INSTANCES = 2000`) clamps `rows`/`cols` BEFORE the loop so output never explodes resvg/serialize and stays pure.

### Conflicts resolved across facets
- **`cell` param shape:** facets split between a scalar/`{a,b}`-lengths form and a two-`Vec2` basis form. **DECISION: `cell = { a: Vec2; b: Vec2 }`** (two explicit basis vectors). This is the only form that expresses oblique/rectangular/square AND the 120° hexagonal cell with NO hex/non-hex tagged union and NO extra angle field. zod stays geometry-agnostic; the resolver derives nothing it cannot derive from `(a, b)` alone except the per-group coset list. The lattice FAMILY is fixed by the group id (so cm/cmm get the primitive-rhombic interpretation, hex groups expect a 120° basis); a soft resolver warning (not a hard zod reject) flags a basis that is near-collinear or non-~120° for hex groups.
- **Compose order:** unanimous and verified against `mat.ts` — within-cell isometry `g` THEN cell translation `t` = `compose(translate(t.x, t.y), g)` because `compose`'s last argument is applied first (`mat.ts:31-33`). `apply(m, p) = m·p` (`mat.ts:35-38`).
- **Explicit instances vs `<pattern>`:** all four facets converge on EXPLICIT instances for v1. `<pattern>` was empirically shown to render in resvg@2.6.2 but is deferred because it needs a separate resolver/`<defs>` pass and cannot carry per-instance rotations/reflections/glides without first building the unit-cell-of-instances anyway. Documented as a future byte-shrink optimization, gated on its own capability test.
- **`includeOriginal` semantics:** the group's identity isometry is always coset index 0 at the center cell, which is exactly `IDENT`. The existing emit at `resolve.ts:1643` already renders `isIdentity(m)` as the bare child. **DECISION:** when `includeOriginal === false`, drop the single `Mat` that `isIdentity(m)` (only the center-cell identity is exactly `IDENT`; lattice-translated identities are not). This mirrors the `mirror` op (`resolve.ts:159`) and is asserted in a test.

### Master helpers (verified)
- `reflectLine(theta) = compose(rotate(2*theta), scale(1, -1))` — reflection across a line through the origin at angle `theta` (y-up). Involution, det = −1, maps a point at angle `α` to `2θ−α`; reduces to `scale(1,-1)` at θ=0 and `scale(-1,1)` at θ=90.
- `reflectAround(theta, p) = compose(translate(p.x, p.y), reflectLine(theta), translate(-p.x, -p.y))` — reflection across a line at angle `theta` through point `p`.
- `glide(t, theta) = compose(translate(t.x, t.y), reflectLine(theta))` where `t` = HALF a lattice vector parallel to the mirror axis. `glide∘glide = translate(2t)` = a pure lattice translation.
- These live in `src/coords/wallpaper.ts` (NOT exported from `mat.ts`, keeping `mat.ts` byte-identical per I2). `rotateAround` already exists at `mat.ts:57`.

---

## Group generator table

Concrete `mat.ts`/`wallpaper.ts` expressions the implementer transcribes directly. `r = mat.ts` `rotate`, `rA = rotateAround`, `rL = reflectLine`, `g = glide`, `T = translate`, `IDENT`. Basis from `cell = {a, b}` where `a, b` are `Vec2`. **Lattice translate for cell `(i, j)` is ALWAYS `T(i*a.x + j*b.x, i*a.y + j*b.y)`** (general basis — never per-axis `step.x`/`step.y`, which would shear-but-rectangularize hex/rhombic lattices). Within a cell, instance = `compose(T(cell), coset)`.

**Lattice family by group** (the implementer derives `(v1, v2)` from `cell` per family; `cell.a`/`cell.b` ARE `v1`/`v2` for oblique/rect/square/hex — the author supplies them directly):
- **OBLIQUE** (p1, p2): generic `a, b`. Default concrete instance uses a rect basis.
- **RECTANGULAR** (pm, pg, pmm, pmg, pgg): `a = (w, 0)`, `b = (0, h)`.
- **RHOMBIC / CENTERED** (cm, cmm): primitive basis `v1 = (w/2, h/2)`, `v2 = (w/2, −h/2)` — i.e. author supplies `a = (w/2, h/2)`, `b = (w/2, −h/2)`. Centering is BUILT INTO the lattice, NOT an extra coset.
- **SQUARE** (p4, p4m, p4g): `a = (s, 0)`, `b = (0, s)`.
- **HEXAGONAL** (p3, p3m1, p31m, p6, p6m): `a = (s, 0)`, `b = (−s/2, s*√3/2)` (120° between basis vectors). `rotate(120)·a` lands on a lattice node, keeping closure exact.

Let `len = |v1|` along x = `cell.a.x` for glide half-steps (glide translation is HALF the lattice vector ALONG the glide axis — DERIVE it from the basis, never hardcode).

| Group | Lattice | Coset list `P` (order) |
|---|---|---|
| **p1** | oblique | `[IDENT]` (1) |
| **p2** | oblique | `[IDENT, r(180)]` (2) |
| **pm** | rect | `[IDENT, scale(-1,1)]` (2) — mirror across y-axis (vertical) |
| **pg** | rect | `[IDENT, g({x:0, y:cell.b.y/2}, 90)]` (2) — glide along y by half-`b`, axis = vertical (θ=90) |
| **cm** | rhombic | `[IDENT, rL(0)]` (2) — `rL(0)=scale(1,-1)`; mirror axis along the centered-cell diagonal |
| **pmm** | rect | `[IDENT, r(180), scale(-1,1), scale(1,-1)]` (4) |
| **pmg** | rect | `[IDENT, rA(180, {x:cell.a.x/4, y:0}), scale(-1,1), g({x:cell.a.x/2, y:0}, 0)]` ... see note (4) |
| **pgg** | rect | `[IDENT, r(180), g({x:cell.a.x/2, y:0}, 0), g({x:0, y:cell.b.y/2}, 90)]` (4) — two perpendicular glides |
| **cmm** | rhombic | `[IDENT, r(180), scale(-1,1), scale(1,-1)]` (4) over the centered/primitive basis |
| **p4** | square | `[IDENT, r(90), r(180), r(270)]` (4) |
| **p4m** | square | `[IDENT, r(90), r(180), r(270), rL(0), rL(45), rL(90), rL(135)]` (8) — D4 |
| **p4g** | square | `[IDENT, r(90), r(180), r(270)] ++ 4 offset glide-mirrors` ... see note (8) |
| **p3** | hex | `[IDENT, r(120), r(240)]` (3) |
| **p3m1** | hex | `[IDENT, r(120), r(240), rL(90), compose(r(120),rL(90)), compose(r(240),rL(90))]` (6) — mirror axis ⟂ v1 |
| **p31m** | hex | `[IDENT, r(120), r(240), rL(0), compose(r(120),rL(0)), compose(r(240),rL(0))]` (6) — mirror axis ‖ v1 |
| **p6** | hex | `[IDENT, r(60), r(120), r(180), r(240), r(300)]` (6) — C6 |
| **p6m** | hex | `[IDENT, r(60), r(120), r(180), r(240), r(300), rL(0), rL(30), rL(60), rL(90), rL(120), rL(150)]` (12) — D6 |

**pmg note (the single trickiest transcription — document loudly):** the half-turn MUST be off the x=0 mirror line at `rA(180, {x: cell.a.x/4, y: 0})`. With the half-turn anchored there, `mirror ∘ rotate` AUTOMATICALLY produces the correct glide `[1,0,0,-1,-cell.a.x/2,0]`. A naive all-at-origin pmg FAILS closure (verified). Build the 4 cosets and let the closure test confirm the glide emerges; do NOT hand-add a glide coset on top.

**p4g note:** the 4 non-rotation cosets are offset glide-mirrors realizing D4's reflections as glide lines (linear parts = the D4 mirror set, but each carries a half-lattice translation so its axis is offset from origin). Transcribe as the D4 mirror linear parts composed with the appropriate half-`a`/half-`b` glide translation; gate on closure + "glide squares to lattice".

**p3m1 vs p31m (silent-swap trap):** both have order 6 and pass closure — they ARE both valid groups, so a count/closure test alone CANNOT tell you which you built. The ONLY difference is the mirror-axis angle: p3m1 uses `rL(90)` (axis ⟂ v1, lines pass BETWEEN the 3-fold centers), p31m uses `rL(0)` (axis ‖ v1, lines pass THROUGH the 3-fold centers). The discriminator test (Slice 5) asserts their reflection `Mat` sets DIFFER and that each independently passes closure.

**Centered-cell caveat (cm/cmm):** we use the PRIMITIVE rhombic basis with the conventional point-group order — do NOT also add a `(½,½)` centering coset (that double-counts and breaks the count invariant). Document that cm/cmm use the primitive rhombic basis, so visible tile spacing differs from a conventional centered-rectangular convention.

---

## Slices

Ordered so the falsifiable table-correctness gate (I1) lands as early as possible, before any IR/codec surface depends on it.

### Slice 1 — `wallpaper.ts` leaf module: helpers + group table + lattice/coset builders
**Files:** NEW `src/coords/wallpaper.ts`.
**Change:** Pure, data-only module. Master helpers `reflectLine`, `reflectAround`, `glide` (local, NOT re-exported from `mat.ts` — I2). The 17-group table as data. `WALLPAPER_GROUPS: readonly string[]` (the single TS-side source of the 17 ids). The cosets/basis builders.
**New pure fns:**
- `reflectLine(theta: number): Mat`
- `reflectAround(theta: number, p: Vec2): Mat`
- `glide(t: Vec2, theta: number): Mat`
- `latticeBasis(group: WallpaperGroup, cell: {a: Vec2; b: Vec2}): { v1: Vec2; v2: Vec2 }` — returns `(cell.a, cell.b)` for oblique/rect/square/hex; for rhombic interprets `(cell.a, cell.b)` as the primitive basis directly.
- `cosets(group: WallpaperGroup, v1: Vec2, v2: Vec2): Mat[]` — the per-group coset list from the table (glide translations DERIVED from `v1`/`v2`, never hardcoded).
- `WALLPAPER_GROUPS: readonly WallpaperGroup[]` and `WALLPAPER_ORDER: Record<WallpaperGroup, number>` (canonical counts, for the count invariant).
**Invariant:** I1 (table is the thing under test), I4 (pure/deterministic), I5 (single source both consumers import).
**Gate:** Module imports clean; `WALLPAPER_GROUPS.length === 17`; `reflectLine(0)` deep-equals `scale(1,-1)`, `reflectLine(90)` deep-equals `scale(-1,1)` (eps); `reflectLine(θ)∘reflectLine(θ) === IDENT` and `det(reflectLine(θ)) === -1` for a sample θ. `grep -E 'Date|Math\.random' src/coords/wallpaper.ts` returns nothing.

### Slice 2 — IR type
**Files:** `src/ir/types.ts` (line 154-167).
**Change:** Add `export type WallpaperGroup = 'p1'|'p2'|'pm'|'pg'|'cm'|'pmm'|'pmg'|'pgg'|'cmm'|'p4'|'p4m'|'p4g'|'p3'|'p3m1'|'p31m'|'p6'|'p6m'` and `export interface Cell { a: Vec2; b: Vec2 }`. Add ONE arm to `SymmetryOp`: `| { op: 'wallpaper'; group: WallpaperGroup; cell: Cell; rows: number; cols: number }`. Existing 4 arms and `SymmetryNode` untouched.
**New pure fns:** none.
**Invariant:** I2 (additive — existing union arms byte-identical).
**Gate:** `tsc` typechecks; `Extract<SymmetryOp, {op:'wallpaper'}>` resolves; the existing 4 arms unchanged in the diff.

### Slice 3 — zod schema
**Files:** `src/ir/schema.ts` (the `SymmetryOp` discriminatedUnion, line 62-70).
**Change:** Add ONE `z.object` arm: `z.object({ op: z.literal('wallpaper'), group: z.enum([...17 ids]), cell: z.object({ a: Vec2, b: Vec2 }), rows: z.number().int().min(1), cols: z.number().int().min(1) })`, reusing the module-level `Vec2` (schema.ts:9). Because the single `SymmetryOp` const feeds BOTH the recursive `Shape` arm (line 116) AND `SymmetryFlat` (line 232), this one edit covers the recursive schema, the flat schema, and both derived JSON Schemas — no further `schema.ts` edit.
**New pure fns:** none.
**Invariant:** I2 (zod stays sole validator; flat + recursive both get it from one const).
**Gate:** `validateDocument` accepts a wallpaper op for ALL 17 ids (loop); rejects `group:'p7'`, `rows:0`, `cols:-1`, `rows:1.5`, and a wallpaper op missing `cell.a`/`cell.b`. `DocumentFlatSchema.safeParse` succeeds for a root containing a wallpaper Symmetry (flat-tier propagation). `WALLPAPER_GROUPS.length === 17` drift guard.

### Slice 4 — MotionXML codec
**Files:** `src/ir/xml.ts` (`symmetryAttrs` line 211-222, `parseSymmetryOp` line 223-233; type-import block line 15-33).
**Change:** Emit (add to `symmetryAttrs`): `case 'wallpaper': return { wallpaper: op.group, rows: String(op.rows), cols: String(op.cols), cellA: v2(op.cell.a), cellB: v2(op.cell.b) }` — self-identifying flat attrs (reuse `v2`, xml.ts:70). Parse (add to `parseSymmetryOp` BEFORE the throw): `if (at.wallpaper != null) return { op:'wallpaper', group: at.wallpaper as WallpaperGroup, cell: { a: parseVec2(at.cellA), b: parseVec2(at.cellB) }, rows: Number(at.rows), cols: Number(at.cols) }`. Detection token = `at.wallpaper`, parallel to the existing `at.mirror`/`at.radial`/`at.array` dispatch. Extend the throw message at line 232 to list `wallpaper`. Import `WallpaperGroup`. (Use separate `rows`/`cols`/`cellA`/`cellB` attrs, NOT a packed `RxC`/mini-language string — cleaner and each field round-trips independently.)
**New pure fns:** none (reuse `v2`, `parseVec2`, `num`).
**Invariant:** I2 (byte-identical for non-wallpaper docs), I3 (round-trip deep-equal).
**Gate:** A wallpaper `<Symmetry>` emits exactly `wallpaper="p6" rows="3" cols="3" cellA="..." cellB="..."`; hand-authored XML parses to the exact typed op; a `<Symmetry>` with NO recognized token throws `XmlError` with a message now listing `wallpaper`. The existing rich `xml.test.ts` fixture (mirror/radial/array, lines 84-96) round-trips byte-identical (I2 regression proof).

### Slice 5 — Resolver + boolean kernel `case 'wallpaper'` (the architectural reuse)
**Files:** `src/compile/resolve.ts` (`symmetryInstances`, line 150-187); `src/compile/booleans.ts` (`symmetryMats`, line 331-366). NO change at `resolve.ts:1636-1648` (the emit site flows through unchanged — the architectural win).
**Change:** Both functions import `cosets` + `latticeBasis` from `src/coords/wallpaper.ts` (I5). Add `case 'wallpaper':`:
```
const { v1, v2 } = latticeBasis(op.group, op.cell)
const P = cosets(op.group, v1, v2)
let rows = Math.max(1, Math.floor(op.rows))
let cols = Math.max(1, Math.floor(op.cols))
// deterministic clamp BEFORE the loop (I6)
while (rows * cols * P.length > MAX_WALLPAPER_INSTANCES && (rows > 1 || cols > 1)) {
  if (cols >= rows) cols--; else rows--
}
const out: Mat[] = []
for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
  const ix = c - (cols - 1) / 2, iy = r - (rows - 1) / 2          // centered, like array op (resolve.ts:178-181)
  const cell = { x: v1.x*ix + v2.x*iy, y: v1.y*ix + v2.y*iy }     // GENERAL basis (hex/rhombic safe)
  for (const g of P) out.push(compose(translate(cell.x, cell.y), g))
}
return out
```
In `symmetryInstances` (resolve.ts), the `includeOriginal:false` path drops the single `isIdentity(m)` entry (mirror semantics; `booleans.ts` does not take `includeOriginal`). Add `const MAX_WALLPAPER_INSTANCES = 2000` module-local. The booleans copy replaces its `default: return [IDENT]` fall-through for wallpaper with the real arm.
**New pure fns:** the shared `cosets`/`latticeBasis` (Slice 1) are the only new fns; the case bodies are inline.
**Invariant:** I1 (correct tiling), I4 (deterministic clamp, no RNG), I5 (both consumers use the shared module — no `[IDENT]` silent fallback), I6 (cap + explicit instances).
**Gate (the falsifiable symmetry gate — ALL 17 groups):**
1. **COUNT:** `symmetryInstances({op:'wallpaper', group, cell, rows, cols}, true).length === rows*cols*WALLPAPER_ORDER[group]` for all 17.
2. **CLOSURE-MOD-LATTICE:** for each minimal generator `g` and each instance `M`, the translation-reduced probe signature of `compose(g, M)` is a member of the instance signature set (0 fails). Reduction: express `M.translation` in basis `(v1,v2)` via the 2×2 inverse, subtract nearest integer per coordinate (keep the linear part EXACT); sign by `apply()`-ing the fixed probe set `{(0,0),(0.123,0),(0,0.317),(0.41,-0.22)}` rounded to 1e-6. Runs on RAW `Mat`s, not `fmt()` (I4).
3. **NEGATIVE CONTROL:** a hand-broken group (e.g. p4 with r180/r270 dropped) MUST report >0 closure failures (proves the test is not vacuous; prototype gave 9 fails).
4. **GLIDE-SQUARES-TO-LATTICE:** for pg/pmg/pgg/p4g, every glide coset `G` satisfies `compose(G,G)` linear-part = IDENT and translation reduces to `(0,0)` mod `(v1,v2)`.
5. **p3m1 ≠ p31m:** the two groups' reflection `Mat` sets DIFFER AND each independently passes closure.
6. **p1 === array:** wallpaper-p1 `Mat[]` deep-equals the `array` op `Mat[]` for matching rows/cols/step (centered-on-origin) — pins the shared lattice convention.
7. **HEX-CELL basis:** for a 3×3 hex lattice, the center cell = `IDENT` (when applicable), `count === 9*|P|`, cell `(1,0)` translate = `v1`, cell `(0,1)` translate = `v2`.
8. **CENTERED no-duplicate:** cm/cmm — all instance probe signatures pairwise distinct (catches centering-as-extra-coset).
9. **DETERMINISM:** two calls on a structurally-equal op return deep-equal `Mat[]` in identical order.
10. **CAP:** `rows=cols=1000, group:'p6m'` returns ≤ `MAX_WALLPAPER_INSTANCES`, deterministic across two calls.
11. **includeOriginal:** `...false` returns exactly one fewer `Mat` than `...true`, and the removed `Mat` was `isIdentity`.
12. **booleans parity:** a boolean whose child is a wallpaper Symmetry lowers to >1 polygon copy (not the old `[IDENT]` single-copy fallback) — I5 regression.

### Slice 6 — End-to-end showcase + raster smoke + round-trip integration
**Files:** `test/core.test.ts` (append to the symmetry/compile describes); a showcase doc fixture (inline). Reuse the `rasterize()` pattern from `finalize_raster.test.ts:128-138`.
**Change:** Two presets over an ASYMMETRIC motif (an L-shaped polygon or offset triangle — asymmetric is REQUIRED so a wrong generator set is visible and cannot hide behind a symmetric motif): **Preset 1 = p4m** (square lattice, |G|=8, 3×3 cells); **Preset 2 = p6m** (hex lattice, |G|=12, covering the hex path).
**New pure fns:** none.
**Invariant:** I1/I3/I6 end-to-end; resvg-safe claim.
**Gate:** Each preset validates against `DocumentFlatSchema`; `compileToSvg` produces well-formed SVG (balanced `</>` like core.test.ts:201-204); instance `<g>` count == `rows*cols*|G|` (or a bare child for the identity instance); `rasterize()` at 256px yields a valid PNG (magic `0x89 0x50 0x4e 0x47`, IHDR width == 256) that is NON-FLAT (≥2 distinct pixel values if a PNG decoder is a dev dep; else the documented fallback `png.length` materially > a blank same-size raster). MotionXML round-trip deep-equals for a wallpaper node of EACH of the 17 groups (I3). A pre-change golden of a mirror/radial/repeat/array doc stays byte-identical (I2).

---

## Deferred

- **SVG `<pattern>` true-infinite tiling.** Empirically de-risked (resvg@2.6.2 renders `userSpaceOnUse` patterns with nested transforms — 2341 colored px, 14 AA buckets in the facet probe), but deferred for v1 because: (a) it does NOT reuse `symmetryInstances` — it needs a brand-new resolver pass to emit `<pattern>` into `<defs>` and repaint the host fill as `url(#tile)`, a separate model from every other `SymmetryOp`; (b) a `<pattern>` is pure translational tiling and cannot carry per-instance rotations/reflections/glides unless those are already baked into the tile content — meaning the explicit unit-cell-of-instances work is a prerequisite ANYWAY. Future bounded optimization: wrap the already-built unit cell as ONE `<pattern>` tile to shrink output bytes and approach true-infinite extent, gated on a dedicated capability test. Recorded as de-risked-but-deferred so the decision is not mistaken for "resvg can't".
- **Scalar / auto-derived cell convenience form** (e.g. a single pitch that auto-derives square/hex basis). v1 requires the explicit `{a, b}` two-`Vec2` basis. A convenience constructor can be layered later without changing the IR.
- **Hard zod refinement for degenerate/non-hex bases.** v1 uses a SOFT resolver warning for near-collinear `(a,b)` (zero-area cell) and non-~120° bases on hex groups, so authors can still experiment. A `.refine(cross(a,b) !== 0)` reject is a possible future tightening.
- **Conventional (non-primitive) centered-rectangular cell for cm/cmm.** v1 uses the primitive rhombic basis (minimal, verified). A conventional-cell mode is deferred and documented as a convention difference, not a bug.
