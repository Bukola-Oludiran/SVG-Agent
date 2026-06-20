# Sanji — Geometric Construction Implementation Plan
### Boolean path ops · path offset/inset · grid & golden-ratio construction

---

## 1. Goal & scope (v1 vs deferred)

**Goal.** Give the agent the three "secret-sauce" capabilities of real logo design as *declarative knobs*, never as raw geometry the model computes:

1. **Boolean path ops** — `union / intersect / subtract / exclude` over ≥2 operand shapes (counters/holes, interlocking marks, monograms).
2. **Path offset / inset** — grow/shrink an outline by a normalized distance (concentric rings, halos, stroke-outlining).
3. **Grid / golden-ratio construction** — author against a named construction frame the agent *snaps to*, using the exact grid + golden rings the critic already overlays (`overlay.ts:72,96`).

**v1 ships:**
- `BooleanShape` (`kind:'boolean'`) and `OffsetShape` (`kind:'offset'`) IR shapes, in the recursive `Shape` union only (rationale §2 inv. 4, §3).
- A `grid` **Def** (non-recursive scalars) + two opt-in `Base` fields (`snap`, `snapTo`) + two new `Constraint` kinds (`snapGrid`, `goldenRatio`).
- One new resolver pass **`applyConstruction`** that lowers booleans/offsets to a single `kind:'path'`; grid snapping is folded into the existing constraint lane.
- `polygon-clipping` pinned at exact `0.15.7` as the single boolean engine (decision §3), with an in-repo deterministic Bézier flattener and an in-repo polygon-offset helper. **Every** engine call is wrapped in try/catch (§3, Slice B).
- Full MoonXML codec round-trip + critic patch ops (`addBoolean`, `addOffset`) so the autonomous loop can author and revise the new constructs.

**Deferred (explicitly out of v1):**
- Exact-Bézier boolean output (we flatten; the pass surface is engine-agnostic, so a future swap touches no IR/schema/codec — §7).
- `paperjs-offset` / any DOM engine.
- `Document.construction` named-guide tables (`<Point>/<Ring>/<Line>` + `snapTo`/`onRing`); the grounded subset — `grid` Def + `goldenRatio`/`snapGrid` constraint — covers the real designer moves (§7).
- `BooleanOfLeaves`/`OffsetFlat` flat-schema arms for weak-model boolean authoring (§7). The full `DocumentSchema` validates every resolved result regardless.
- `align`/`distribute` constraints are currently warn-and-skip stubs (`resolve.ts:277-280`); implementing them is a follow-on (§7), not a v1 requirement.

---

## 2. Architecture fit & invariants to preserve

The repo's pipeline is a clone-pure, deterministic resolver with a **pinned pass order**, documented both in the comment at `resolve.ts:1330-1331` and enacted at `resolve.ts:1332-1335`:

```
applyConstraints → applyMaterials → expandConics → applyImperfection → defEl
```

Every new feature is a **resolver-side IR rewrite** that lowers to a primitive the existing emitter already renders — exactly the pattern `expandConics` uses (it rewrites a conic-filled host into a group of wedge `PathShape`s + a generated `clipPath`, `resolve.ts:826-848`). Hard invariants this plan must not break:

1. **Determinism — same IR → byte-identical SVG.** No `Math.random` anywhere (only `mulberry32`/`hashId`, `prng.ts`). Output coordinates are quantized by `fmt(_, 4)` (`commandsToD` → `path.ts:14`) and the codec by `num()`'s `toFixed(6)` (`xml.ts:65-68`).
2. **Headless / resvg-only.** The entire raster path is `@resvg/resvg-js@^2.6.2`; there is **no DOM anywhere** in the tree.
3. **One pixel conversion.** The single `npMatrix(size)` outer group is the only normalized→pixel map (`resolve.ts:1338-1342`, `space.ts:21`). All new geometry math stays in normalized center-origin y-up space.
4. **Two schemas, one `baseFields`.** `baseFields` (`schema.ts:72`) is spread into both the recursive `Shape` union (`schema.ts:84`) and the flat `leafSchemas`/`GroupOfLeaves`/`SymmetryFlat` (`schema.ts:167+`). Any new *Base* field lands in `baseFields` once. Recursive feature shapes go into the recursive union only — mirroring how `clipPath`/`mask` are recursive-only.
5. **zod is the sole validator.** `xmlToDocument` builds a plain object then calls `validateDocument` (`xml.ts:480`). A codec bug can at worst cause a retry, never a silently-wrong doc.
6. **Codec round-trip is deep-equal.** `test/xml.test.ts` asserts `xmlToDocument(documentToXml(fixture))` equals the fixture. Every new attr emits **only when present** (the `bevel` pattern at `xml.ts:315-323`; the `globalLight` named-flat-attr pattern at `xml.ts:232-239`), so absent fields round-trip as absent — never `{}`.
7. **102 existing tests stay green** (12 suites; see §6). Logo IR carries none of the new fields, so every new pass is a strict no-op on it (the `applyMaterials` fast-path pattern at `resolve.ts:545-547`, the `applyImperfection` `seed == null` guard at `resolve.ts:960-961`).

### 2a. Exhaustiveness obligation (the load-bearing back-compat fact)

`tsconfig.json` has `"strict": true`, and **every** `switch (s.kind)` over `Shape['kind']` in the tree is exhaustive with **no `default` clause** (each case returns; verified at the cited lines). Widening the `Shape` union with `'boolean'`/`'offset'` makes these switches non-exhaustive and **`tsc --noEmit` FAILS** until an arm is added to *each*. This is a compile-time obligation independent of runtime reachability. The complete set that MUST get `boolean` + `offset` arms:

| Switch | File:line | Treatment |
|---|---|---|
| `geomCenter` | `resolve.ts:188` | Best-effort centroid of children (delegate to `geomCenter` of operand/child); enables constraint-target / conic-host by id (defensive). |
| `bboxRadius` | `resolve.ts:648` | Max child extent (delegate to `bboxRadius` of operands/child). |
| `geometryOnly` | `resolve.ts:787` | Return a structurally-stripped clone (`{kind, op, children: children.map(geometryOnly)}` / `{kind:'offset', by, join, child: geometryOnly(child)}`). |
| `buildShapeEl` | `resolve.ts:1195` | **Throw-guard arm** (mirror the `conicGradient` defEl guard at `resolve.ts:1026`): `throw new Error("boolean reached buildShapeEl — applyConstruction must run first")`. Same for `offset`. |
| `emitShape` (codec) | `xml.ts:362` | Real emit arm (Slice E). |
| `parseShape` (codec) | `xml.ts:604` | Real parse arm (Slice E). |

`geomCenter`/`bboxRadius`/`geometryOnly` arms are **required for `tsc` exhaustiveness on the widened union**, not for runtime survival — at runtime `applyConstruction` lowers every boolean/offset to a `path` before any later pass, so they are effectively dead for the lowered tree. They are nonetheless given best-effort real bodies (not throws) so that a boolean *referenced by id as a constraint target before lowering* still measures. `buildShapeEl`/`offset` get throw-guards because reaching them means the pass didn't run (a real bug we want loud).

**New pinned pass order** (insert one pass, after constraints, before materials):

```
applyConstraints → applyConstruction → applyMaterials → expandConics → applyImperfection → defEl
```

Both the comment at `resolve.ts:1330-1331` **and** the code at `resolve.ts:1332` are updated:
```ts
// Pinned pass order:
//   applyConstraints → applyConstruction → applyMaterials → expandConics → applyImperfection → defEl
const constrained  = applyConstraints(doc, warnings)
const constructed  = applyConstruction(constrained, warnings)   // NEW
const materialized = applyMaterials(constructed, warnings)
```

Rationale for this slot (forced by the data flow):
- **After `applyConstraints`** (`resolve.ts:238`): booleans/offsets/snaps must see *post-constraint* geometry — if `concentric`/`centerOn` moved operand B onto A via `setCenter` (`resolve.ts:224-230`), the subtract must use the moved positions.
- **Before `applyMaterials`** (`resolve.ts:542`) and `expandConics`: the boolean/offset result is a single `kind:'path'`. With the `path` arms already present in `geomCenter`/`bboxRadius` (`resolve.ts:798`-style and the `path` measure arm), materials, conic hosting, and imperfection all operate on a boolean result with **zero behavioral edits to those passes** (only the new exhaustiveness arms above). Lower to `path`, re-enter the existing road.

Grid **snapping** is a center-placement op in the same family as `applyConstraints` and reuses `effectiveCenter`/`setCenter` verbatim; it is implemented as new `Constraint` kinds handled by `applyConstraint` (so it runs *inside* `applyConstraints`, before `applyConstruction`) — see Slice D. This keeps "snap to grid / golden proportion" in the constraint lane where designer intent already lives, and avoids a second notion of "where is this shape."

---

## 3. The boolean-engine decision

**CHOSEN: `polygon-clipping` pinned at exact `0.15.7` (MIT)** for all four boolean ops, plus an **in-repo deterministic Bézier flattener** and an **in-repo polygon-offset helper** (no second dependency). **REJECTED: paper.js / `paper-jsdom`** and `paperjs-offset`.

The decision is forced by the repo's two non-negotiable invariants (determinism, headless), against which paper.js loses on the only two axes that cannot be engineered around:

| Constraint (priority) | `polygon-clipping` (chosen) | `paper-jsdom` (rejected) |
|---|---|---|
| **Determinism (inv. 1)** | Pure functions over plain `number[][][]`. No RNG, no global state. Same vertex arrays → identical output. We additionally sort output rings before emit (Slice A) so the `d` string is canonical run-to-run. | A singleton mutable `PaperScope` (`paper.setup()`); numeric results are version/platform-sensitive and depend on internal fat-line tolerances we don't control. A shared mutable scope is the opposite of the clone-pure pipeline. |
| **Headless / resvg-only (inv. 2)** | Zero DOM. Drops straight into a resolver pass. | Requires `paper-jsdom` → pulls jsdom + a canvas shim into a project whose entire raster path is one resvg import. This is exactly the "no browser" line the repo holds. |
| **Bundle weight** | One small package (+ its `splaytree` dep), no native build. | paper + jsdom is a large transitive tree. |
| **Bézier fidelity** | **Polygon-only — curves must be flattened.** The one real cost. | Exact Bézier booleans — its only advantage. |
| **Robustness** | Has documented throwing bugs on degenerate/thin input (issues #6, #98, #129). **Mitigated by mandatory try/catch around every call** (below). | Fewer throw modes, but the cost is DOM + nondeterminism. |

**Version is pinned exact (`"polygon-clipping": "0.15.7"`, no caret).** The plan checks in golden `d=` strings (§6); a caret would allow `0.15.x` patch bumps that the upstream history shows have changed segment/robustness behavior, which would break the goldens across `npm ci`. Exact-pin keeps goldens stable.

**Mandatory throw-handling (the biggest failure mode).** `polygon-clipping` is documented to *throw* (not merely return empty) on some valid-but-degenerate input ("Unable to find segment" #98, splay-tree over-deletion #129, thin-polygon #6). An uncaught throw inside `applyConstruction` would crash `resolve()`/`compileToSvg()` for the whole doc — and because the adopt gate at `src/pipeline/generate.ts:105` calls `compileToSvg(patched.doc)`, a throw there crashes the **agent loop**, not just one patch. Therefore **every** `polygon-clipping` invocation *and* the offset self-union heal step are wrapped in a single try/catch per construction node:
- On throw: push `warnings.push("boolean '<id>' failed: <msg>")` (or `offset '<id>' failed…`), emit **nothing** for that node, and continue resolving the rest of the doc.
- A pushed warning → `warnings.length !== 0` → `generate.ts:104-106` does **not** adopt (no change to `generate.ts` needed). The failure is surfaced, never silent, never a crash.

**Why the fidelity loss is acceptable and bounded:**
- Boolean/offset output is a single `kind:'path'` of `L` segments, which `commandsToD` (`path.ts:17`) already renders identically and `geomCenter`/`bboxRadius` already measure (the `path` arm).
- Logos rasterize at ≤512px; a **fixed flatten tolerance** `FLATTEN_TOL = 0.0015` normalized (≈0.4px at 512) is visually exact and **deterministic** (fixed tolerance → fixed vertex count). It is a module constant, **never** derived from `doc.size`, or the same IR at different sizes would diverge in vertex count.
- A constant max-vertices-per-curve cap (`MAX_FLATTEN_VERTS = 256`) prevents a tiny per-node `flattenTol` override from exploding output — a deterministic ceiling.

`martinez-polygon-clipping` and `polybooljs` are the same polygon-only family; `polygon-clipping` is martinez's maintained successor with multipolygon support and all four ops (`union`/`intersection`/`difference`/`xor`) and snap-rounding robustness — the pick within the family.

**Path offset is in-house, not `paperjs-offset`** (which would re-import paper/jsdom): offset each edge of the already-flattened contour along its outward normal by `delta`, then `union` the result with itself via `polygon-clipping` to heal convex-corner overlaps and drop inverted concave loops (the standard robust-offset trick). The self-union is a `polygon-clipping` call and is inside the **same** try/catch as the node. Round joins insert a fixed segment count at convex corners → deterministic. **Net new runtime deps: exactly one (`polygon-clipping@0.15.7`).**

---

## 4. Ordered slices

Dependency DAG:

```
A (flatten/clip kernel) ─┐
                         ├─> B (boolean IR + applyConstruction) ─> C (offset) ─┐
D (grid/golden snap) ────┘ (independent; can start first)                      ├─> E (codec) ─> F (critic) ─> G (guides/prompts)
```

The **back-compat gate is identical for every slice** and includes a typecheck step distinct from tests:
`npm run typecheck` (tsc `--noEmit`, must pass — the exhaustiveness obligation §2a) **AND** `npm run test` → all 102 tests green, **AND** a "logo IR (no new fields) → byte-identical SVG" check proving the new pass is a true no-op when untriggered.

---

### Slice A — Flatten + clip kernel (foundation)
**Effort: M · Deps: none**

**Files touched (new):** `src/compile/booleans.ts`, `src/types/polygon-clipping.d.ts` (~6-line `declare module 'polygon-clipping'` shim if `@types` is absent). **Deps:** add `"polygon-clipping": "0.15.7"` (exact) to `package.json` `dependencies`.

**IR/spec/XML:** none yet — pure geometry kernel.

**Compiler change:** export pure helpers + the constants `FLATTEN_TOL = 0.0015`, `MAX_FLATTEN_VERTS = 256`:
- `flattenBezier(cmds: PathCmd[], tol: number): number[][]` — adaptive de Casteljau of `C`/`Q` with a **constant recursion cap** (deterministic); `M` starts a ring, `Z` closes it.
- `shapeToRings(shape: Shape, tol): number[][][]` — a `polygon-clipping` MultiPolygon for any non-container shape: `circle`/`ellipse`/`rect(rx)` sampled at a point count derived from `tol` by the chord-tolerance formula `ceil(2π·r/√(8·r·tol))` starting at angle 0 CCW (matches `ring`, `space.ts:58`); `polygon`/`polyline`→its `points`; `line`→degenerate (returns empty rings); `path`→flattened commands with holes oriented by signed area (outer CCW, holes CW); `text`→empty rings (booleans over text are unsupported v1 — documented). Applies the shape's own `transform` via `transformToMat` (`resolve.ts:126`) before returning. (Container `group`/`symmetry`/`boolean`/`offset` operands are handled in Slice B by recursing into the per-shape lowering.)
- `ringsToCommands(rings: number[][][]): PathCmd[]` — each outer ring → `M`+`L…`+`Z`; each hole → another `M…Z` subpath in the same path. **Sort rings deterministically by `(minX, minY)` then first vertex before emitting** so the `d` string is canonical run-to-run.

**Test/gate (new `test/sanji_geometry.test.ts`).** Pixel helpers (`analyze`/`interiorDistinct` from `picasso_conic.test.ts:24,58`, `analyzePixels` from `picasso_render_capability.test.ts:37`) are **local non-exported functions** in those files and cannot be imported. **Copy the helper bodies into the new test file** (consistent with the existing per-file duplication) so the 102 baseline test files are untouched.
- `flattenBezier` of a known quarter-circle `C` → all vertices within `tol` of the analytic arc.
- **Determinism:** `shapeToRings(s)` called twice → `toEqual`; `ringsToCommands` output identical across runs.
- Back-compat: no resolver wiring yet → `npm run typecheck` + 102 tests trivially green.

---

### Slice B — `BooleanShape` IR + schema + `applyConstruction` pass (keystone)
**Effort: L · Deps: A**

**Files touched:** `src/ir/types.ts`, `src/ir/schema.ts`, `src/compile/resolve.ts` (the pass + **all four exhaustiveness arms** of §2a: `geomCenter:188`, `bboxRadius:648`, `geometryOnly:787`, `buildShapeEl:1195`), `src/compile/booleans.ts`.

**IR additions** (`types.ts`, into the `Shape` union):
```ts
export type BooleanOp = 'union' | 'intersect' | 'subtract' | 'exclude'
export interface BooleanShape extends Base {
  kind: 'boolean'
  op: BooleanOp
  /** ≥2 operands. subtract/exclude: children[0] is the base; the rest are cut from it. */
  children: Shape[]
  /** Curve flatten tolerance (normalized); default FLATTEN_TOL. */
  flattenTol?: number
}
```
`extends Base` is the whole point: the boolean *result* carries its own `paint`/`fillRule`/`material`/`clip`/`mask`/`transform`/`id`. Operand children contribute **geometry only** — their individual paint is ignored (documented in the IR guide: paint the `<Boolean>`, not its operands).

**Schema** (`schema.ts`): add ONE arm to the **recursive `Shape` discriminatedUnion** (`schema.ts:84`, after the `group` arm), **not** to `leafSchemas`:
```ts
z.object({ ...baseFields, kind: z.literal('boolean'),
  op: z.enum(['union','intersect','subtract','exclude']),
  children: z.array(Shape).min(2),
  flattenTol: z.number().optional() }),
```
**Resolved contradiction (flat schema): booleans stay recursive-only**, mirroring `clipPath`/`mask`. The flat schema is the recursion-averse weak-model surface and already omits recursive features; the full `DocumentSchema` still validates every final result (`xml.ts:480`), so nothing downstream changes. `baseFields` is untouched here → no flat-schema propagation. (A `BooleanOfLeaves` flat arm is a clean follow-on — §7.)

**Compiler change** — new `applyConstruction(doc, warnings): Document` in `resolve.ts`, inserted at the new pinned slot (comment + code at `resolve.ts:1330-1332` both updated per §2a). The pass:
- **No-op fast-path:** pre-order scan; if no shape is `kind:'boolean'` or `kind:'offset'`, `return doc` by reference (the `applyMaterials` pattern, `resolve.ts:545-547`) → logo IR byte-identical.
- `structuredClone`, recursively rewrite each `boolean` node. Factor a single helper `lowerToRings(shape, tol): number[][][]` used by both the pass and `shapeToRings`: flatten each child via Slice-A `shapeToRings`; `group` = union of children's rings; `symmetry` = apply `symmetryInstances` matrices (`resolve.ts:146`) to the child's rings; nested `boolean`/`offset` = recurse `lowerToRings`. Fold the op (all inside one try/catch — §3):
  - `union → union(a,b,…)`, `intersect → intersection`, `subtract → difference(a, union(rest))`, `exclude → xor`.
- Convert the result MultiPolygon to one `PathShape` via `ringsToCommands`, inheriting the node's `id`/`transform`/`paint`/`material`/`clip`/`mask`, with `paint.fillRule:'evenodd'` set (so subtract-holes / counters render via the shipped `Paint.fillRule` machinery, `types.ts:31`, `resolve.ts:119`).
- **Empty result** (disjoint intersect, over-subtract): emit nothing and push `warnings.push("boolean '<id>' produced an empty result")`.
- **Thrown engine error** (§3): catch, push `warnings.push("boolean '<id>' failed: <msg>")`, emit nothing, continue. (The same try/catch covers offset in Slice C.)
- The adopt-on-zero-warnings gate at `src/pipeline/generate.ts:104-106` (`warnings.length === 0 && patched.applied > 0`) then auto-rejects a vanished/failed mark — surfaced, not silent, never a crash. **No change to `generate.ts`.**
- **Exhaustiveness arms** added per §2a (`geomCenter`/`bboxRadius`/`geometryOnly` best-effort; `buildShapeEl` throw-guard).

**Test/gate (`test/sanji_geometry.test.ts`):**
- **B-SUBTRACT-DONUT:** `subtract` small centered circle from big circle → render, center pixel is background-colored (hole), total colored pixels < circle-A-alone.
- **B-UNION ≥ operands; B-INTERSECT ≤ smaller; B-EXCLUDE ≈ union − intersect** (pixel-count inequalities).
- **B-RESULT-IS-ONE-PATH:** `resolve()` of a holed subtract yields exactly one `<path>` with `fill-rule="evenodd"`.
- **B-DETERMINISM:** `compileToSvg(doc).svg` × 2 identical (`toBe`) + matches a checked-in golden `d=`.
- **B-THROW-SAFE (new, per review):** a near-degenerate / thin-sliver subtract → `compileToSvg` does **not** throw; `warnings` contains a `failed`/`empty` entry; `current` would not be adopted.
- **B-NOOP-LOGO:** a logo doc (no boolean) → `applyConstruction` returns its input by reference; SVG byte-identical to baseline.
- **typecheck:** `npm run typecheck` passes (proves all four exhaustiveness arms compile).

**XML the agent authors** (monogram counter — subtract a disc from a ring):
```xml
<Boolean op="subtract" id="ring" fill="ink" fillRule="evenodd">
  <Circle center="0 0" r="0.6" />
  <Circle center="0 0" r="0.42" />
</Boolean>
```

---

### Slice C — Path offset / inset
**Effort: M · Deps: B** (reuses the flatten + pass + the shared try/catch).

**Files touched:** `src/ir/types.ts`, `src/ir/schema.ts`, `src/compile/booleans.ts`, `src/compile/resolve.ts` (offset arms in the same four exhaustiveness switches were already added in Slice B; this slice fills their real lowering body in `applyConstruction`).

**IR additions** — a single-child wrapper (composable: offset a boolean, a group, or a primitive):
```ts
export interface OffsetShape extends Base {
  kind: 'offset'
  by: number                              // + outset, − inset; normalized
  join?: 'round' | 'miter' | 'bevel'      // default 'round'
  child: Shape
  flattenTol?: number
}
```
Add `| OffsetShape` to the `Shape` union and one recursive-only arm to `schema.ts:84` (child = `Shape`), same recursive-only rationale as Slice B.

**Compiler change:** in `booleans.ts` add `offsetMultiPolygon(mp, delta, join)` (§3 robust offset, deterministic). In `applyConstruction`, an `offset` node lowers its child via `lowerToRings` → offsets → self-union heal (a `polygon-clipping` call) → `ringsToCommands` → one inheriting `PathShape`. The offset call **and** the heal call sit inside the node's single try/catch (§3). An inset that over-shrinks → empty → the Slice-B empty-result ruling (warn, emit nothing). A thrown error → the Slice-B throw ruling (warn, emit nothing).

**Test/gate:**
- **C-GROWS:** square offset `+0.1` → `bboxRadius` of result strictly greater; resvg colored count strictly greater.
- **C-SHRINKS:** offset `−0.1` → strictly smaller; over-inset → `colored === 0`, no throw, warning emitted.
- **C-DETERMINISM:** same `by` → byte-identical `d`.
- **C-THROW-SAFE:** offset of a self-intersecting flattened contour → no throw escapes `compileToSvg`; warning present.
- **C-NOOP:** no-op without offset nodes.

**XML** (inset concentric ring inside a disc):
```xml
<Offset by="-0.04" fill="bg" id="inner-cut">
  <Circle center="0 0" r="0.6" />
</Offset>
```

---

### Slice D — Grid + golden-ratio snapping (independent; start first)
**Effort: S · Deps: none** (pure arithmetic; parallel with A/B).

**Files touched:** `src/coords/space.ts`, `src/ir/types.ts`, `src/ir/schema.ts`, `src/compile/resolve.ts`, `src/raster/overlay.ts`.

**Shared constants — and the snapshot-break trap (the single most important correctness point).** The critic overlay draws an 8-grid (`overlay.ts:72`, `grid = 8`) and golden rings using the **inline 3-dp literals `[0.382, 0.618, 0.8]`** (`overlay.ts:96`), and the critic prompt tells the model to "lean on the golden rings" (`logo.ts:42`). Factor constants into `space.ts` so author-space == critic-space, but keep **two distinct representations** to avoid breaking the `finalize_raster.test.ts` overlay snapshot:

```ts
export const PHI = 1.618033988749895
export const DEFAULT_GRID_DIVISIONS = 8
// Overlay rings — MUST stay the exact literals overlay.ts:96 already renders,
// or the finalize_raster overlay snapshot breaks (0.6180339887… ≠ 0.618).
export const OVERLAY_GOLDEN_RINGS = [0.382, 0.618, 0.8] as const
// Snap targets — pre-quantized to the codec's 6-dp so snap∘roundTrip∘snap is bit-stable.
export const GOLDEN_SNAP_RINGS = [round6(1 - 1 / PHI), round6(1 / PHI), 0.8] as const
```
`overlay.ts:96` imports `OVERLAY_GOLDEN_RINGS` (the **exact** 3-dp literals — **not** PHI-derived) and `overlay.ts:72` imports `DEFAULT_GRID_DIVISIONS`; this is a pure refactor that keeps the rendered bytes identical, so the overlay snapshot stays green. Snapping uses `GOLDEN_SNAP_RINGS`, pre-rounded to 6 dp so the snap *target* and the round-tripped authored value coincide to the byte (review's idempotence concern).

**IR additions:**
```ts
// types.ts Def union:
| { kind: 'grid'; id: string; divisions?: number; golden?: boolean; extent?: number }
// types.ts Base (after jitter):
snap?: string                          // ref a grid Def id
snapTo?: 'cell' | 'golden' | 'both'    // default 'cell'
// types.ts Constraint union:
| { kind: 'snapGrid'; ids: string[]; grid: string }
| { kind: 'goldenRatio'; a: string; b: string; axis: 'x' | 'y' | 'r' }
```
**Schema:**
- Add the `grid` object to `gradientShadowDefs` (`schema.ts:119`) — lands in **both** `Def` (`schema.ts:131`) and `DefFlat` (`schema.ts:135`) with one line:
  ```ts
  z.object({ kind: z.literal('grid'), id: z.string(),
    divisions: z.number().int().min(1).optional(),
    golden: z.boolean().optional(), extent: z.number().positive().optional() }),
  ```
- Add `snap: z.string().optional()` + `snapTo: z.enum(['cell','golden','both']).optional()` to `baseFields` (`schema.ts:72`) → present in both schemas automatically (inv. 4). This means a **flat-schema** leaf can also reference a flat `grid` Def — an intended interaction, covered by a flat-validation test below.
- Add `snapGrid`/`goldenRatio` arms to the `Constraint` union (`schema.ts:137`, shared by both Document schemas).

**Compiler change — fold snapping into the existing constraint lane** (it runs inside `applyConstraints`, before `applyConstruction`, so post-snap geometry feeds booleans):
- `goldenRatio`/`snapGrid` constraints are handled in `applyConstraint` (`resolve.ts:261`), reusing `effectiveCenter`/`setCenter` (`resolve.ts:218-230`). `snapGrid` rounds each id's effective center to the nearest `1/divisions` lattice via a `snapPoint` helper; `goldenRatio` sets size/position of `b` from `a` by `/PHI`.
- A shape-level `snap` ref is also resolved here: look up the `grid` Def, snap that shape's effective center (`cell`/`golden`/`both` per `snapTo`, golden using `GOLDEN_SNAP_RINGS`).
- **Snap runs on the authored generator before `symmetryInstances` expansion** — `applyConstraints` already operates on the pre-expansion tree, so this holds by construction (snapping after expansion could break a mirror).
- `snapPoint` quantizes to 6 dp (`round6`, matching `num()`'s `toFixed(6)`, `xml.ts:68`) so `doc→xml→doc→resolve` is bit-stable, and is **idempotent** (snap∘snap = snap) **because both the lattice and `GOLDEN_SNAP_RINGS` are themselves pre-quantized to 6 dp**. No `Math.random`/`Date`.
- `grid` Defs are **dropped** before `defEl`: filter them out at the end of `applyConstruction` (alongside the boolean/offset lowering) and add a `defEl` guard arm (`resolve.ts:996` switch) that throws if a `grid` reaches it (the `conicGradient` guard pattern, `resolve.ts:1026`).

**Test/gate (`test/sanji_grid.test.ts`):**
- **G-SNAP-MATH:** `snapPoint({x:0.137,y:-0.31}, divisions 8)` → exactly `{0.125,-0.25}` (`toEqual`); idempotent; golden mode snaps `0.6`→`0.618034` (the pre-quantized `GOLDEN_SNAP_RINGS` value).
- **G-ROUNDTRIP-IDEMPOTENT (new, per review):** `snapPoint(parse(emit(snapPoint(p))))` byte-for-byte equals `snapPoint(p)` through `documentToXml`/`xmlToDocument`.
- **G-GOLDEN-RATIO:** `goldenRatio(a,b,'r')` → `r_b === r_a / PHI` to 6 dp.
- **G-SNAP-SYMMETRY:** a snapped child under `<Symmetry mirror="vertical">` keeps `|x|` equal across the axis.
- **G-OVERLAY-CONSTANTS:** `OVERLAY_GOLDEN_RINGS` equals the previously-inline `[0.382,0.618,0.8]` exactly; `DEFAULT_GRID_DIVISIONS === 8`; `finalize_raster` overlay snapshot green.
- **G-GRID-NOT-EMITTED:** a `grid` Def never appears in resolved SVG; `defEl` throws if forced.
- **G-FLAT-GRID (new, per review):** a flat-schema doc (`DocumentFlatSchema`) with a `grid` Def + a leaf carrying `snap`/`snapTo` validates and compiles clean.
- **G-NOOP:** doc with no grid/snap/new-constraint → `applyConstraints`/`applyConstruction` byte-identical.

**XML** (mark on an 8-grid with golden-ratio sizing):
```xml
<Defs>
  <Grid id="g8" divisions="8" golden="true" />
</Defs>
<Root>
  <Circle id="disc" center="0 0" r="0.618" fill="accent" snap="g8" snapTo="golden" />
  <Polygon id="A" points="-0.5 -0.5, -0.25 0.5, 0 -0.5" stroke="ink" strokeWidth="0.06" fill="none" snap="g8" snapTo="cell" />
</Root>
<Constraints>
  <GoldenRatio a="disc" b="A" axis="r" />
</Constraints>
```

---

### Slice E — MoonXML codec round-trip for all new constructs
**Effort: M · Deps: B, C, D**

**Files touched:** `src/ir/xml.ts`, `test/xml.test.ts`.

**Compiler/codec change:**
- `SHAPE_TAG` (`xml.ts:33`): add `boolean: 'Boolean'`, `offset: 'Offset'`. `TAG_SHAPE` inverts automatically.
- `emitShape` (`xml.ts:359`, switch at `:362`): add a `boolean` arm (open `<Boolean op=… [flattenTol=…] ...base>`, emit children, close — like `group`) and an `offset` arm (open `<Offset by=… [join=…] [flattenTol=…] ...base>`, emit single child, close — like `symmetry`). Optional scalars emitted only when present (the `bevel`/`conicGradient` pattern, `xml.ts:303-309,315-323`).
- `parseShape` (`xml.ts:598`, switch at `:604`): `boolean` → `{ kind, ...base, op: at.op as BooleanOp, children: childrenOf(node).map(parseShape), ...optional }`; `offset` → single-child guard mirroring `symmetry`.
- `DEF_TAG` (`xml.ts:47`): add `grid: 'Grid'`. `emitDef`/`parseDef` (switches at `xml.ts:291`/`:531`): emit `<Grid id=… [divisions=…] [golden=…] [extent=…] />` only-when-present; parse symmetrically.
- `baseAttrs`/`applyBase`: `if (s.snap) a.snap = s.snap; if (s.snapTo) a.snapTo = s.snapTo` and the parse mirror — following the `clip`/`mask` lines verbatim.
- `emitConstraint`/`parseConstraint` (switches at `xml.ts:347`/`:267`): add `<SnapGrid ids=… grid=…>` and `<GoldenRatio a=… b=… axis=…>`. **`SnapGrid.ids` list serialization** reuses the existing comma-list convention: emit `ids.join(',')`, parse with the existing `splitIds` helper (`xml.ts:596`) — no new format invented, parse mirror defined (resolves the review's undefined-serialization gap).

**Test/gate:** extend the `test/xml.test.ts` fixture with a `<Boolean op="subtract">` (and a nested boolean), an `<Offset by=…>`, a `<Grid divisions=… golden=…>` Def, a `snap`/`snapTo` shape, and `<SnapGrid ids="a,b" grid="g8">`/`<GoldenRatio>` constraints — both with and without optional scalars. The existing `toEqual(fixture)` deep-equal round-trip + a `compileToSvg` smoke prove invertibility + clean compile. Absent optional fields must round-trip as absent (never `{}`). The `SnapGrid.ids` array must round-trip element-for-element. 102 + new green; `npm run typecheck` green.

---

### Slice F — Critic patch ops + revise-loop support
**Effort: S · Deps: B–E**

**Files touched:** `src/ir/patch.ts`, `src/llm/schemas.ts`. (No change to `src/pipeline/generate.ts:104-106` — the adopt-on-zero-warnings gate already re-compiles and rejects on warnings; a degenerate/failed boolean pushes a warning and is auto-rejected.)

**Compiler change:**
- `ir/patch.ts` (`PatchOp` at `:9`): add `addBoolean` and `addOffset`.
  - **`addBoolean` semantics (specified explicitly, per review).** `addSymmetry` (`patch.ts:110`) wraps exactly **one** node via `findWithParent` (`patch.ts:39`); booleans need **multiple siblings with load-bearing order**. Add a new helper `findSiblings(root, ids): { parent, indices } | null` (distinct from `findWithParent`):
    - Require **all `ids` share one parent**; if any id is missing or under a different parent → push an error / warn-and-skip (no-op).
    - **Children order = the order ids appear in `op.ids`** (so the critic controls `children[0]`=base vs rest=cut for subtract/exclude via ordering).
    - Remove the referenced siblings from the parent, insert the new `BooleanShape` at the **lowest original index** of the referenced ids.
  - `addOffset` wraps exactly one node in an `OffsetShape` (mirror `addSymmetry`'s `findWithParent` wrap-in-place).
  - The generic `replace`/`insert` ops already accept a full `Shape`, so a `<Boolean>`/`<Offset>` can also be swapped in with zero new ops — `addBoolean`/`addOffset` are the ergonomic shortcuts.
- `llm/schemas.ts` critic `PatchOp` (`:54`): add shallow `addBoolean` (`{op, ids[], booleanOp, flattenTol?}`) / `addOffset` (`{op, id, by, join?, flattenTol?}`) arms — **ids + scalars only, no embedded recursive Shape**, matching how the critic's `SymmetryOp` is a reduced subset (`schemas.ts:47-50`) because the critic schema uses `$refStrategy:'none'` (`schemas.ts:95`). Optionally widen `setAttr.value` from `z.number()` to `z.union([z.number(), z.string()])` so the critic can flip `op`/`join`.

**Test/gate:**
- `applyPatch(doc, [{op:'addBoolean', ids:['a','b'], booleanOp:'subtract'}])` compiles, hole present.
- **Base/cut ordering:** asserting `ids:['a','b']` vs `['b','a']` produce different subtract results (base is `ids[0]`).
- **Cross-parent guard:** ids under different parents → no-op + error/warning, `current` unchanged.
- A degenerate subtract → warning → `generate` does NOT adopt (`current` unchanged).
- `agent_tools.test.ts` + `pipeline.test.ts` unaffected; `npm run typecheck` green.

---

### Slice G — Agent guide + mode prompts (close the loop)
**Effort: S · Deps: B–F**

**Files touched:** `src/llm/ir_guide.ts`, `src/modes/logo.ts`.

**Change:** add a "GEOMETRIC CONSTRUCTION" section to `IR_AUTHORING_GUIDE` (consumed by `logo.ts:2,21`): how to author `<Boolean>` (subtract for counters/holes; union for interlocking marks; **paint the Boolean, not its operands**), `<Offset>` (concentric rings, stroke-outlining), and `<Grid>`/`snap`/`<GoldenRatio>` — emphasizing "declare the construction, never the resulting path." Add to `COMPOSE_SYSTEM` (`logo.ts:18`): "Declare one `<Grid id="g8" divisions="8" golden="true"/>` and author the mark against it; add `snap="g8"` to shapes that should lock to the frame." Add to `CRITIC_SYSTEM` (`logo.ts:31`) that the critic may propose `addBoolean`/`addOffset`/`GoldenRatio` edits — finally giving the critic constructs to act on for the golden rings it already judges against.

**Test/gate (cheap, no API):** assert `IR_AUTHORING_GUIDE` contains the new vocabulary AND that the hand-authored `subtract`/`offset`/`grid` examples embedded in the guide **parse + compile clean (warnings empty)** — guards against documenting syntax the codec can't parse. 102 green (prompt strings aren't asserted byte-wise); `npm run typecheck` green.

---

## 5. New npm dependencies

| Package | Version | License | Purpose |
|---|---|---|---|
| `polygon-clipping` | **`0.15.7` (exact, no caret)** | MIT | boolean `union`/`intersection`/`difference`/`xor` over flattened rings |

That is the **only** new runtime dependency. Exact-pin keeps the checked-in golden `d=` strings stable across `npm ci` (patch bumps in this package have historically changed segment/robustness behavior). Bézier flattening and polygon offset are in-house (`src/compile/booleans.ts`); grid/golden are pure arithmetic (`src/coords/space.ts`). If `polygon-clipping` ships no types, add `src/types/polygon-clipping.d.ts` (~6 lines) — no devDependency. **Explicitly rejected:** `paper`/`paper-jsdom` (DOM + jsdom + mutable global `PaperScope` = headless and determinism violations) and `paperjs-offset` (re-imports paper).

---

## 6. Back-compat gates (must stay green)

- **`npm run typecheck`** clean (tsc `--noEmit`) — a **distinct, mandatory** gate at every slice. This is where the §2a exhaustiveness obligation is enforced: widening `Shape` without arms in `geomCenter:188`, `bboxRadius:648`, `geometryOnly:787`, `buildShapeEl:1195`, `emitShape (xml):362`, `parseShape (xml):604` fails compilation.
- **`npm run test`** — all **102** existing tests across the 12 suites: `core`, `xml`, `schema`, `pipeline`, `agent_tools`, `pi_backend`, `finalize_raster`, `sanji_color`, and the four Picasso suites (`picasso_conic`, `picasso_imperfection`, `picasso_materials`, `picasso_render_capability`).
- **Logo-mode byte-identity:** a logo doc carrying none of the new fields → `applyConstruction` returns its input by reference and the produced SVG is byte-identical to a pre-feature baseline (every new pass/field is a strict no-op when untriggered — the `applyMaterials`/`applyImperfection` no-op contract, `resolve.ts:547,961`).
- **Codec deep-equal** round-trip (`test/xml.test.ts`) stays green with the extended fixture (Slice E), including `SnapGrid.ids` element-for-element.
- **Overlay snapshot** in `finalize_raster.test.ts` stays byte-identical after the `overlay.ts` constants refactor (Slice D imports `OVERLAY_GOLDEN_RINGS = [0.382,0.618,0.8]` exact 3-dp literals and `DEFAULT_GRID_DIVISIONS = 8` — **never** the full-precision PHI-derived value).
- **Throw-safety gate** (new): degenerate boolean + degenerate offset fixtures prove no exception escapes `compileToSvg`; a warning is present; the adopt gate would reject.
- **Determinism gate** (new, parametric): every new fixture's `compileToSvg(doc).svg` rendered twice is `toBe`-identical and matches a checked-in golden `d=` (catches Set/Map-order or float nondeterminism in `polygon-clipping`; exact-pin keeps the golden stable).

---

## 7. Deferred follow-ons

- **`BooleanOfLeaves`/`OffsetFlat` flat-schema arms** — enable boolean/offset authoring by recursion-averse weak models (only if measured as needed; full schema already validates results).
- **`Document.construction` named-guide tables** (`<Point>/<Ring>/<Line>` + `snapTo`/`onRing` constraints reusing `ring()`, `space.ts:58`) — a richer construction surface beyond the v1 `grid` Def + `goldenRatio`/`snapGrid`.
- **Exact-Bézier booleans** — swap the engine behind `applyConstruction` without touching IR/schema/codec (the surface is engine-agnostic) if curve-exactness ever beats the determinism/headless cost.
- **`align`/`distribute` constraints** — fill the warn-and-skip stubs (`resolve.ts:277-280`); independent of geometry but a natural companion to grid snapping.
- **Open-path offset → stroke-outline** (offset both sides + caps to turn a `line`/`polyline` into a fillable outline; v1 `shapeToRings` treats `line` as degenerate) — a real designer move ("outline strokes"), deferred behind the offset engine.
- **Booleans over `text`** — v1 `shapeToRings` returns empty rings for `text` (needs glyph outline extraction, out of scope for the resvg-only path).

**Key anchors for implementers:** pass order comment + code (`resolve.ts:1330-1335`; insert `applyConstruction` after `applyConstraints` at line 1332, update the comment at 1330-1331). Exhaustiveness arms (§2a): `geomCenter:188`, `bboxRadius:648`, `geometryOnly:787`, `buildShapeEl:1195`, `emitShape (xml):362`, `parseShape (xml):604`. Reuse `transformToMat` (`resolve.ts:126`), `symmetryInstances` (`resolve.ts:146`), `effectiveCenter`/`setCenter` (`resolve.ts:218-230`), `applyConstraint` (`resolve.ts:261`), `ring` (`space.ts:58`), `splitIds` (`xml.ts:596`), `num`/`toFixed(6)` (`xml.ts:68`). Output reuses the `path` arm of `buildShapeEl` → `commandsToD` (`path.ts:17`) unchanged. Holes via shipped `Paint.fillRule` (`types.ts:31`, `resolve.ts:119`). Adopt gate (no change): `src/pipeline/generate.ts:104-106`. Codec patterns: `bevel` only-when-present (`xml.ts:315-323`), `globalLight` named-flat-attrs (`xml.ts:232-239`), `conicGradient` def-drop + `defEl` guard (`resolve.ts:846,1026`). New files: `src/compile/booleans.ts`, `src/types/polygon-clipping.d.ts`, `test/sanji_geometry.test.ts`, `test/sanji_grid.test.ts`.