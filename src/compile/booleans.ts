// Boolean / offset geometry kernel (Slice A — foundation).
//
// Pure, deterministic geometry helpers that bridge the authoring IR's shapes
// and `polygon-clipping`'s plain `number[][][]` MultiPolygon representation. No
// DOM, no RNG, no `Date`, no dependence on `doc.size`: the same IR maps to the
// exact same rings/commands run-to-run (determinism invariant). All math stays
// in normalized center-origin y-up space; the single npMatrix(size) outer group
// remains the only normalized→pixel conversion.
//
// Curves are FLATTENED (polygon-clipping is polygon-only). The flatten tolerance
// is a MODULE CONSTANT — never derived from doc.size — so a fixed IR produces a
// fixed vertex count at every render size. A constant recursion/vertex cap keeps
// output bounded and deterministic.
//
// This module is the engine-agnostic surface: a future exact-Bézier engine swaps
// in behind these helpers without touching IR/schema/codec.

import type { BooleanOp, PathCmd, Shape, Vec2 } from '../ir/types'
import { type Mat, apply, mul, rotate, scale, translate } from '../coords/mat'
import { cosets, latticeBasis, type WallpaperGroup, type Cell } from '../coords/wallpaper'
// polygon-clipping ships TWO builds with DIFFERENT export shapes: the CJS `main`
// (dist/polygon-clipping.cjs.js, used by Node/vitest) has top-level named exports, while the ESM
// `module` (dist/polygon-clipping.esm.js, which vite resolves for the browser — both the dev esbuild
// prebundle and the prod rollup build) is DEFAULT-ONLY (`export { index as default }`). So a named
// `import { difference }` fails in the browser ("no export named difference") and even a namespace
// destructure yields `undefined` there (the funcs live under `.default`). Unwrap `.default` when
// present (ESM/vite path) and fall back to the namespace itself (Node CJS-interop, where the names are
// top-level) so difference/union/intersection/xor resolve in EVERY environment.
import * as polygonClippingNs from 'polygon-clipping'
import type { MultiPolygon } from 'polygon-clipping'
const polygonClipping = ((polygonClippingNs as { default?: typeof polygonClippingNs }).default ??
  polygonClippingNs) as typeof polygonClippingNs
const { difference, intersection, union, xor } = polygonClipping

// ---- constants (deterministic; NEVER derived from doc.size) ---------------

/** Curve flatten tolerance in normalized units (≈0.4px at 512). Fixed → fixed vertex count. */
export const FLATTEN_TOL = 0.0015
/** Hard ceiling on vertices emitted per single curve segment — a deterministic cap. */
export const MAX_FLATTEN_VERTS = 256

// ---- transform (mirror resolve.ts transformToMat, kept local) -------------

function transformToMat(t?: Shape['transform']): Mat {
  if (!t) return [1, 0, 0, 1, 0, 0]
  let m: Mat = [1, 0, 0, 1, 0, 0]
  if (t.translate) m = mul(m, translate(t.translate.x, t.translate.y))
  if (t.rotate) m = mul(m, rotate(t.rotate))
  if (t.scale != null) {
    const s = typeof t.scale === 'number' ? { x: t.scale, y: t.scale } : t.scale
    m = mul(m, scale(s.x, s.y))
  }
  return m
}

// ---- Bézier flattening ----------------------------------------------------

const lerp = (a: Vec2, b: Vec2, u: number): Vec2 => ({
  x: a.x + (b.x - a.x) * u,
  y: a.y + (b.y - a.y) * u,
})

/** Perpendicular distance from point p to the infinite line through a→b. */
function distToLine(p: Vec2, a: Vec2, b: Vec2): number {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const len = Math.hypot(dx, dy)
  if (len < 1e-12) return Math.hypot(p.x - a.x, p.y - a.y)
  return Math.abs(dy * (p.x - a.x) - dx * (p.y - a.y)) / len
}

/** Adaptive de Casteljau of one cubic; appends inner points (NOT p0/p3) to `out`. */
function flattenCubic(
  p0: Vec2,
  c1: Vec2,
  c2: Vec2,
  p3: Vec2,
  tol: number,
  out: Vec2[],
  depth: number,
): void {
  // Constant recursion cap → deterministic ceiling (≤ 2^MAX_DEPTH inner points).
  const flat = distToLine(c1, p0, p3) <= tol && distToLine(c2, p0, p3) <= tol
  if (flat || depth >= MAX_DEPTH || out.length >= MAX_FLATTEN_VERTS) return
  const p01 = lerp(p0, c1, 0.5)
  const p12 = lerp(c1, c2, 0.5)
  const p23 = lerp(c2, p3, 0.5)
  const p012 = lerp(p01, p12, 0.5)
  const p123 = lerp(p12, p23, 0.5)
  const mid = lerp(p012, p123, 0.5)
  flattenCubic(p0, p01, p012, mid, tol, out, depth + 1)
  out.push(mid)
  flattenCubic(mid, p123, p23, p3, tol, out, depth + 1)
}

/** Adaptive flattening of one quadratic; appends inner points (NOT p0/p2) to `out`. */
function flattenQuad(
  p0: Vec2,
  c: Vec2,
  p2: Vec2,
  tol: number,
  out: Vec2[],
  depth: number,
): void {
  const flat = distToLine(c, p0, p2) <= tol
  if (flat || depth >= MAX_DEPTH || out.length >= MAX_FLATTEN_VERTS) return
  const p01 = lerp(p0, c, 0.5)
  const p12 = lerp(c, p2, 0.5)
  const mid = lerp(p01, p12, 0.5)
  flattenQuad(p0, p01, mid, tol, out, depth + 1)
  out.push(mid)
  flattenQuad(mid, p12, p2, tol, out, depth + 1)
}

// 2^8 = 256 inner points worst-case per segment — matches MAX_FLATTEN_VERTS.
const MAX_DEPTH = 8

/**
 * Flatten structured path commands into rings of `[x, y]` pairs.
 *   M → starts a new ring (the prior ring is closed and pushed)
 *   L → appends a vertex
 *   C/Q → adaptively flattened to line vertices (deterministic recursion cap)
 *   Z → closes the current ring
 * Returns one ring per subpath, each as `number[][]` in authoring (y-up) space.
 */
export function flattenBezier(cmds: PathCmd[], tol: number): number[][] {
  // Returns the FIRST subpath's vertices, matching the documented `number[][]`
  // signature; full multi-subpath flattening is exposed via flattenToRings.
  const rings = flattenToRings(cmds, tol)
  return rings.length > 0 ? rings[0]! : []
}

/** Full multi-subpath flatten: one ring (`number[][]`) per M…Z subpath. */
export function flattenToRings(cmds: PathCmd[], tol: number): number[][][] {
  const rings: number[][][] = []
  let cur: Vec2[] | null = null
  const closeCur = () => {
    if (cur && cur.length > 0) rings.push(cur.map((p) => [p.x, p.y]))
    cur = null
  }
  let pen: Vec2 = { x: 0, y: 0 }
  for (const cmd of cmds) {
    switch (cmd.op) {
      case 'M':
        closeCur()
        cur = [cmd.to]
        pen = cmd.to
        break
      case 'L':
        if (!cur) cur = [pen]
        cur.push(cmd.to)
        pen = cmd.to
        break
      case 'C': {
        if (!cur) cur = [pen]
        const inner: Vec2[] = []
        flattenCubic(pen, cmd.c1, cmd.c2, cmd.to, tol, inner, 0)
        for (const p of inner) cur.push(p)
        cur.push(cmd.to)
        pen = cmd.to
        break
      }
      case 'Q': {
        if (!cur) cur = [pen]
        const inner: Vec2[] = []
        flattenQuad(pen, cmd.c, cmd.to, tol, inner, 0)
        for (const p of inner) cur.push(p)
        cur.push(cmd.to)
        pen = cmd.to
        break
      }
      case 'Z':
        closeCur()
        break
    }
  }
  closeCur()
  return rings
}

// ---- shape → rings --------------------------------------------------------

/** Vertex count for sampling a circle of radius r at chord tolerance `tol`. */
function circleSegments(r: number, tol: number): number {
  if (r <= 0) return 0
  // chord-tolerance formula (matches `ring`/space.ts CCW sampling at angle 0).
  const n = Math.ceil((2 * Math.PI * r) / Math.sqrt(8 * r * tol))
  return Math.max(8, Math.min(n, 4096))
}

/** Signed area of a closed ring (positive = CCW in y-up space). */
function signedArea(ring: number[][]): number {
  let a = 0
  for (let i = 0; i < ring.length; i++) {
    const p = ring[i]!
    const q = ring[(i + 1) % ring.length]!
    a += p[0]! * q[1]! - q[0]! * p[1]!
  }
  return a / 2
}

const reverse = (ring: number[][]): number[][] => ring.slice().reverse()

/** Apply an affine matrix to every vertex of a ring. */
function transformRing(ring: number[][], m: Mat): number[][] {
  return ring.map(([x, y]) => {
    const p = apply(m, { x: x!, y: y! })
    return [p.x, p.y]
  })
}

/**
 * A `polygon-clipping` Polygon (outer ring + any holes) for any NON-container
 * shape, in normalized y-up space, with the shape's own `transform` applied.
 *   circle/ellipse/rect(rx) → sampled CCW from angle 0
 *   polygon/polyline        → its `points` (closed)
 *   line                    → degenerate (empty)
 *   path                    → flattened commands, outer CCW + holes CW by area
 *   text                    → empty (booleans over text unsupported in v1)
 * Container group/symmetry/boolean/offset are lowered in Slice B (lowerToRings).
 */
export function shapeToRings(shape: Shape, tol: number): number[][][] {
  const m = transformToMat(shape.transform)
  const out = baseRings(shape, tol)
  return out.map((ring) => transformRing(ring, m))
}

function baseRings(shape: Shape, tol: number): number[][][] {
  switch (shape.kind) {
    case 'circle': {
      const n = circleSegments(shape.r, tol)
      if (n === 0) return []
      const ring: number[][] = []
      for (let i = 0; i < n; i++) {
        const a = (2 * Math.PI * i) / n
        ring.push([shape.center.x + shape.r * Math.cos(a), shape.center.y + shape.r * Math.sin(a)])
      }
      return [ring]
    }
    case 'ellipse': {
      const r = Math.max(shape.rx, shape.ry)
      const n = circleSegments(r, tol)
      if (n === 0) return []
      const ring: number[][] = []
      for (let i = 0; i < n; i++) {
        const a = (2 * Math.PI * i) / n
        ring.push([shape.center.x + shape.rx * Math.cos(a), shape.center.y + shape.ry * Math.sin(a)])
      }
      return [ring]
    }
    case 'rect': {
      const hw = shape.width / 2
      const hh = shape.height / 2
      const cx = shape.center.x
      const cy = shape.center.y
      const rx = shape.rx != null ? Math.min(shape.rx, hw, hh) : 0
      if (rx <= 0) {
        // CCW in y-up: (-hw,-hh) → (hw,-hh) → (hw,hh) → (-hw,hh)
        return [[
          [cx - hw, cy - hh],
          [cx + hw, cy - hh],
          [cx + hw, cy + hh],
          [cx - hw, cy + hh],
        ]]
      }
      // Rounded rect: four straight edges + four quarter-arc corners (CCW).
      const ring: number[][] = []
      const n = Math.max(2, Math.ceil(circleSegments(rx, tol) / 4))
      const corners: { cx: number; cy: number; start: number }[] = [
        { cx: cx + hw - rx, cy: cy - hh + rx, start: -Math.PI / 2 }, // bottom-right
        { cx: cx + hw - rx, cy: cy + hh - rx, start: 0 }, // top-right
        { cx: cx - hw + rx, cy: cy + hh - rx, start: Math.PI / 2 }, // top-left
        { cx: cx - hw + rx, cy: cy - hh + rx, start: Math.PI }, // bottom-left
      ]
      for (const c of corners) {
        for (let i = 0; i <= n; i++) {
          const a = c.start + (Math.PI / 2) * (i / n)
          ring.push([c.cx + rx * Math.cos(a), c.cy + rx * Math.sin(a)])
        }
      }
      return [ring]
    }
    case 'polygon':
    case 'polyline': {
      if (shape.points.length < 3) return []
      return [shape.points.map((p) => [p.x, p.y])]
    }
    case 'line':
      return []
    case 'text':
      return []
    case 'path': {
      const rings = flattenToRings(shape.commands, tol).filter((r) => r.length >= 3)
      if (rings.length === 0) return []
      // Orient: largest-area ring is the outer (CCW); the rest are holes (CW).
      let outerIdx = 0
      let maxAbs = -Infinity
      const areas = rings.map((r, i) => {
        const a = signedArea(r)
        if (Math.abs(a) > maxAbs) {
          maxAbs = Math.abs(a)
          outerIdx = i
        }
        return a
      })
      const oriented = rings.map((r, i) => {
        const a = areas[i]!
        if (i === outerIdx) return a >= 0 ? r : reverse(r) // outer CCW
        return a <= 0 ? r : reverse(r) // holes CW
      })
      const outer = oriented[outerIdx]!
      const holes = oriented.filter((_, i) => i !== outerIdx)
      return [outer, ...holes]
    }
    case 'group':
    case 'symmetry':
    case 'boolean':
    case 'offset':
    case 'extrude':
    case 'lens':
      // Containers/constructions are lowered by lowerToRings (recurse into
      // children); shapeToRings handles only non-container leaves. (A lens used as a
      // boolean operand contributes no geometry in v1 → a clear "no geometry" warning.)
      return []
  }
}

// ---- container lowering (group / symmetry / nested boolean) ---------------

// Local symmetry-instance matrices, mirroring resolve.ts:symmetryInstances. Kept
// local so this kernel never imports resolve.ts (which imports this module).
function rotateAroundMat(deg: number, p: Vec2): Mat {
  return mul(mul(translate(p.x, p.y), rotate(deg)), translate(-p.x, -p.y))
}
export function symmetryMats(op: Extract<Shape, { kind: 'symmetry' }>['symmetry']): Mat[] {
  const s = op as { op: string; [k: string]: unknown }
  switch (s.op) {
    case 'mirror': {
      const axis = s.axis as 'vertical' | 'horizontal' | 'both'
      const m = axis === 'vertical' ? scale(-1, 1) : axis === 'horizontal' ? scale(1, -1) : scale(-1, -1)
      return [[1, 0, 0, 1, 0, 0], m]
    }
    case 'radial': {
      const n = Math.max(1, Math.floor(s.count as number))
      const around = s.around as Vec2 | undefined
      return Array.from({ length: n }, (_v, k) =>
        around ? rotateAroundMat((360 / n) * k, around) : rotate((360 / n) * k),
      )
    }
    case 'repeat': {
      const n = Math.max(1, Math.floor(s.count as number))
      const step = s.step as Vec2
      return Array.from({ length: n }, (_v, k) => translate(step.x * k, step.y * k))
    }
    case 'array': {
      const rows = Math.max(1, Math.floor(s.rows as number))
      const cols = Math.max(1, Math.floor(s.cols as number))
      const step = s.step as Vec2
      const out: Mat[] = []
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          out.push(translate(step.x * (c - (cols - 1) / 2), step.y * (r - (rows - 1) / 2)))
        }
      }
      return out
    }
    case 'wallpaper': {
      // Use the SHARED table (coords/wallpaper) — NOT a local copy — so a wallpaper child under a
      // boolean lowers all its copies instead of the old [IDENT] single-copy fallback (I5).
      const { v1, v2 } = latticeBasis(s.group as WallpaperGroup, s.cell as Cell)
      if (Math.abs(v1.x * v2.y - v2.x * v1.y) < 1e-9) return [[1, 0, 0, 1, 0, 0]] // degenerate basis → one copy (no NaN)
      const P = cosets(s.group as WallpaperGroup, v1, v2)
      let rows = Math.max(1, Math.floor(s.rows as number))
      let cols = Math.max(1, Math.floor(s.cols as number))
      while (rows * cols * P.length > MAX_WALLPAPER_INSTANCES && (rows > 1 || cols > 1)) {
        if (cols >= rows) cols--
        else rows--
      }
      const out: Mat[] = []
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const ix = c - (cols - 1) / 2
          const iy = r - (rows - 1) / 2
          const cx = v1.x * ix + v2.x * iy
          const cy = v1.y * ix + v2.y * iy
          for (const g of P) out.push(mul(translate(cx, cy), g))
        }
      }
      return out
    }
    default:
      return [[1, 0, 0, 1, 0, 0]]
  }
}
const MAX_WALLPAPER_INSTANCES = 2000

/**
 * Lower ANY shape (including containers) to a `polygon-clipping` MultiPolygon
 * (an array of Polygons, each = outer ring + holes), in normalized y-up space,
 * with the shape's own `transform` applied. Used by `applyConstruction`:
 *   non-container → shapeToRings (one Polygon)
 *   group         → union of every child's MultiPolygon
 *   symmetry      → child's rings replicated under symmetryInstances matrices, unioned
 *   boolean       → fold its op over its lowered children (recursion)
 *   offset        → (Slice C)
 * May throw — `polygon-clipping` is documented to throw on degenerate input — so
 * callers MUST wrap in try/catch (the applyConstruction per-node guard).
 */
export function lowerToRings(shape: Shape, tol: number): MultiPolygon {
  const m = transformToMat(shape.transform)
  const inner = lowerToRingsUntransformed(shape, tol)
  return inner.map((poly) => poly.map((r) => transformRing(r, m) as MultiPolygon[number][number]))
}

function asMultiPolygon(rings: number[][][]): MultiPolygon {
  // shapeToRings returns one Polygon's worth of rings (outer + holes) as a flat
  // ring list. Wrap as a one-Polygon MultiPolygon. Empty → empty MultiPolygon.
  if (rings.length === 0) return []
  return [rings as MultiPolygon[number]]
}

function lowerToRingsUntransformed(shape: Shape, tol: number): MultiPolygon {
  switch (shape.kind) {
    case 'group': {
      const polys = shape.children.map((c) => lowerToRings(c, tol)).filter((p) => p.length > 0)
      if (polys.length === 0) return []
      if (polys.length === 1) return polys[0]!
      return union(polys[0]!, ...polys.slice(1))
    }
    case 'symmetry': {
      const childPolys = lowerToRings(shape.child, tol)
      if (childPolys.length === 0) return []
      const include = shape.includeOriginal ?? true
      const mats = symmetryMats(shape.symmetry)
      const used = include ? mats : mats.filter((mm) => !isIdentMat(mm))
      const instances: MultiPolygon[] = used.map((mm) =>
        childPolys.map((poly) => poly.map((r) => transformRing(r, mm) as MultiPolygon[number][number])),
      )
      if (instances.length === 0) return []
      if (instances.length === 1) return instances[0]!
      return union(instances[0]!, ...instances.slice(1))
    }
    case 'boolean':
      return foldBoolean(shape.op, shape.children, shape.flattenTol ?? tol)
    case 'offset': {
      // Nested offset (e.g. offset INSIDE a boolean operand): lower the child,
      // offset + heal. May throw — the caller's per-node try/catch guards.
      const childMp = lowerToRings(shape.child, shape.flattenTol ?? tol)
      return offsetMultiPolygon(childMp, shape.by, shape.join ?? 'round')
    }
    case 'extrude':
      // Nested extrude (e.g. an extrude used as a boolean operand): its 2D
      // footprint is the full sweep silhouette (S ∪ S+d ∪ all walls). The faux-3D
      // FACES are not geometry here — booleans over an extrude see its flat shadow.
      return extrudeGeometry(shape.child, shape.depth, shape.angleDeg ?? EXTRUDE_DEFAULT_ANGLE, shape.flattenTol ?? tol).footprint
    default:
      // Non-container leaf: a single Polygon (outer + holes).
      return asMultiPolygon(baseRings(shape, tol))
  }
}

function isIdentMat(m: Mat): boolean {
  return m[0] === 1 && m[1] === 0 && m[2] === 0 && m[3] === 1 && m[4] === 0 && m[5] === 0
}

/** Fold a boolean op over its lowered operand children. May throw (caller guards). */
export function foldBoolean(op: BooleanOp, children: Shape[], tol: number): MultiPolygon {
  const polys = children.map((c) => lowerToRings(c, tol))
  if (polys.length === 0) return []
  const first = polys[0]!
  const rest = polys.slice(1)
  switch (op) {
    case 'union':
      return rest.length === 0 ? first : union(first, ...rest)
    case 'intersect':
      return rest.length === 0 ? first : intersection(first, ...rest)
    case 'subtract': {
      // children[0] is the base; cut the UNION of the rest from it.
      if (rest.length === 0) return first
      const cut = rest.length === 1 ? rest[0]! : union(rest[0]!, ...rest.slice(1))
      return difference(first, cut)
    }
    case 'exclude':
      return rest.length === 0 ? first : xor(first, ...rest)
  }
}

// ---- path offset / inset (Slice C) ---------------------------------------
//
// In-house robust polygon offset (no paperjs-offset → no paper/jsdom import):
// offset each edge of an already-flattened contour outward by `delta` along its
// outward normal, build the offset corner per `join`, then UNION the result with
// itself via polygon-clipping to heal convex-corner overlaps and drop inverted
// concave loops (the standard robust-offset trick). Deterministic: a round join
// inserts a FIXED segment count per corner; no RNG; no doc.size dependence.
//
// The self-union is a polygon-clipping call and may throw — the caller wraps the
// WHOLE offset (this function included) in the per-node try/catch (§3).

/** Number of arc segments for a round join over a quarter turn — a fixed, deterministic count. */
const OFFSET_ROUND_SEGS = 8

/** True if the ring winds CCW in y-up space (positive signed area). */
function isCCW(ring: number[][]): boolean {
  return signedArea(ring) >= 0
}

/**
 * Drop a trailing vertex that exactly duplicates the first (a closed-ring seam).
 * polygon-clipping emits rings with ring[0] === ring[n-1]; the open-ring offset
 * math wants a non-repeated vertex list. Returns the input unchanged when open.
 */
function stripClosingDuplicate(ring: number[][]): number[][] {
  const n = ring.length
  if (n < 2) return ring
  const a = ring[0]!
  const b = ring[n - 1]!
  if (a[0] === b[0] && a[1] === b[1]) return ring.slice(0, n - 1)
  return ring
}

/** True if every vertex of a CCW ring is a left turn (no reflex corner). */
function isStrictlyConvex(ring: number[][]): boolean {
  const n = ring.length
  for (let i = 0; i < n; i++) {
    const prev = ring[(i - 1 + n) % n]!
    const cur = ring[i]!
    const next = ring[(i + 1) % n]!
    const cross = (cur[0]! - prev[0]!) * (next[1]! - cur[1]!) - (cur[1]! - prev[1]!) * (next[0]! - cur[0]!)
    if (cross < 0) return false
  }
  return true
}

/** Outward unit normal of edge a→b for a CCW ring (right-hand side in y-up). */
function edgeNormal(a: number[], b: number[]): [number, number] {
  const dx = b[0]! - a[0]!
  const dy = b[1]! - a[1]!
  const len = Math.hypot(dx, dy)
  if (len < 1e-12) return [0, 0]
  // For a CCW ring the outward normal is (dy, -dx) normalized.
  return [dy / len, -dx / len]
}

/**
 * Offset a single closed ring outward by `delta` (may be negative). Returns one
 * raw ring (NOT yet healed). `join` controls how consecutive offset edges meet at
 * a convex corner. The ring is normalized to CCW first so normals point outward;
 * the result keeps that CCW winding (the self-union later re-orients as needed).
 */
function offsetRing(ringIn: number[][], delta: number, join: 'round' | 'miter' | 'bevel'): number[][] {
  // CLOSED-RING input guard: offset-of-construction feeds rings from
  // polygon-clipping where ring[0] === ring[n-1] (a duplicated closing vertex).
  // This open-ring offset treats every vertex as a true corner via prev/cur/next
  // wraparound, so a trailing duplicate makes edgeNormal()=[0,0] at the seam and
  // the raw un-offset corner leaks through (OUTSET notches, INSET slivers). Strip
  // it so the ring is purely open before any signedArea/edgeNormal/orientation use.
  const deduped = stripClosingDuplicate(ringIn)
  const ring = isCCW(deduped) ? deduped : reverse(deduped)
  const n = ring.length
  if (n < 3) return []
  // INSET over-collapse detector (parallels the offsetMultiPolygon area guard but
  // catches the symmetric fold the area sign misses). For a fully-convex inset the
  // overlap-miter arm emits exactly one trimmed corner point per source vertex; if
  // any trimmed offset EDGE reverses direction vs its source edge, |delta| exceeded
  // the feature half-width and the ring folded inside-out — return [] so it vanishes
  // deterministically instead of healing into a spurious smaller (re-oriented) ring.
  if (delta < 0 && isStrictlyConvex(ring)) {
    const miters: number[][] = []
    let foldable = true
    for (let i = 0; i < n && foldable; i++) {
      const prev = ring[(i - 1 + n) % n]!
      const cur = ring[i]!
      const next = ring[(i + 1) % n]!
      const m = lineIntersect(prev, cur, edgeNormal(prev, cur), delta, cur, next, edgeNormal(cur, next), delta)
      if (!m) foldable = false
      else miters.push(m)
    }
    if (foldable) {
      for (let i = 0; i < n; i++) {
        const sa = ring[i]!
        const sb = ring[(i + 1) % n]!
        const oa = miters[i]!
        const ob = miters[(i + 1) % n]!
        const sd = [sb[0]! - sa[0]!, sb[1]! - sa[1]!]
        const od = [ob[0]! - oa[0]!, ob[1]! - oa[1]!]
        if (sd[0]! * od[0]! + sd[1]! * od[1]! <= 0) return [] // edge reversed → folded
      }
    }
  }
  const out: number[][] = []
  for (let i = 0; i < n; i++) {
    const prev = ring[(i - 1 + n) % n]!
    const cur = ring[i]!
    const next = ring[(i + 1) % n]!
    const nIn = edgeNormal(prev, cur) // normal of incoming edge
    const nOut = edgeNormal(cur, next) // normal of outgoing edge
    // Offset endpoints of the two edges at this vertex.
    const pIn: [number, number] = [cur[0]! + nIn[0]! * delta, cur[1]! + nIn[1]! * delta]
    const pOut: [number, number] = [cur[0]! + nOut[0]! * delta, cur[1]! + nOut[1]! * delta]
    // cross of (incoming dir) × (outgoing dir) decides convex vs concave.
    const inDir = [cur[0]! - prev[0]!, cur[1]! - prev[1]!]
    const outDir = [next[0]! - cur[0]!, next[1]! - cur[1]!]
    const cross = inDir[0]! * outDir[1]! - inDir[1]! * outDir[0]!
    const convex = delta >= 0 ? cross > 0 : cross < 0
    if (!convex) {
      // Overlap corner (concave for this offset sign). For an INSET (delta < 0) at a
      // polygon-convex corner the two offset edges OVERLAP; pushing pIn then pOut in
      // edge order traces a bowtie that polygon-clipping splits into spurious corner
      // slivers (the old INSET-fragmentation bug). Collapse the overlap to the single
      // supporting-line intersection (the receded corner) so the inset stays one
      // monotone component. OUTSET reflex corners keep the original pIn,pOut + self-
      // union heal so existing open-primitive outset output is byte-identical.
      if (delta < 0) {
        const m = lineIntersect(prev, cur, nIn, delta, cur, next, nOut, delta)
        if (m) out.push(m)
        else out.push(pIn, pOut)
        continue
      }
      out.push(pIn, pOut)
      continue
    }
    switch (join) {
      case 'bevel':
        out.push(pIn, pOut)
        break
      case 'miter': {
        // Intersect the two offset edges' supporting lines at the miter point.
        const m = lineIntersect(prev, cur, nIn, delta, cur, next, nOut, delta)
        if (m) out.push(m)
        else out.push(pIn, pOut)
        break
      }
      case 'round': {
        // Arc from pIn to pOut around `cur` with radius |delta|, fixed seg count.
        out.push(pIn)
        const a0 = Math.atan2(pIn[1]! - cur[1]!, pIn[0]! - cur[0]!)
        const a1 = Math.atan2(pOut[1]! - cur[1]!, pOut[0]! - cur[0]!)
        // Walk the short arc in the correct direction (outset CCW, inset CW).
        let sweep = a1 - a0
        while (sweep <= -Math.PI) sweep += 2 * Math.PI
        while (sweep > Math.PI) sweep -= 2 * Math.PI
        const segs = Math.max(1, Math.round((Math.abs(sweep) / (Math.PI / 2)) * OFFSET_ROUND_SEGS))
        const rad = Math.abs(delta)
        for (let k = 1; k < segs; k++) {
          const a = a0 + (sweep * k) / segs
          out.push([cur[0]! + rad * Math.cos(a), cur[1]! + rad * Math.sin(a)])
        }
        out.push(pOut)
        break
      }
    }
  }
  return out
}

/** Intersection of the two offset-edge supporting lines at a miter corner. */
function lineIntersect(
  p0: number[],
  p1: number[],
  n0: [number, number],
  d0: number,
  q0: number[],
  q1: number[],
  n1: [number, number],
  d1: number,
): [number, number] | null {
  // Line A: through p0+n0*d0 along (p1-p0). Line B: through q0+n1*d1 along (q1-q0).
  const ax = p0[0]! + n0[0]! * d0
  const ay = p0[1]! + n0[1]! * d0
  const adx = p1[0]! - p0[0]!
  const ady = p1[1]! - p0[1]!
  const bx = q0[0]! + n1[0]! * d1
  const by = q0[1]! + n1[1]! * d1
  const bdx = q1[0]! - q0[0]!
  const bdy = q1[1]! - q0[1]!
  const denom = adx * bdy - ady * bdx
  if (Math.abs(denom) < 1e-12) return null
  const t = ((bx - ax) * bdy - (by - ay) * bdx) / denom
  return [ax + adx * t, ay + ady * t]
}

/**
 * Robust offset of a whole MultiPolygon by `delta` (+ outset / − inset). Each ring
 * (outer and hole) is offset, then the whole lot is healed via a self-union so
 * overlapping convex corners merge and inverted concave loops vanish. May throw
 * (the union call) — caller guards. Holes are offset with the opposite sign so a
 * positive `delta` grows the solid (outer out, holes in).
 */
export function offsetMultiPolygon(
  mp: MultiPolygon,
  delta: number,
  join: 'round' | 'miter' | 'bevel',
): MultiPolygon {
  if (mp.length === 0 || delta === 0) return mp
  const offsetPolys: MultiPolygon = []
  for (const poly of mp) {
    const newPoly: number[][][] = []
    for (let r = 0; r < poly.length; r++) {
      const ring = poly[r]!
      // Outer (r===0) grows with +delta; holes (r>0) shrink the solid → −delta.
      const d = r === 0 ? delta : -delta
      const off = offsetRing(ring, d, join)
      if (off.length < 3) continue
      // Over-inset collapse guard: offsetRing normalizes its input to CCW, so a
      // healthy offset stays CCW (positive area). When an inset distance exceeds
      // the local half-width the edges cross and the ring INVERTS (negative area)
      // — drop it so over-inset vanishes deterministically instead of healing
      // into a spurious inverted star. (Outsets never invert, so this is a no-op
      // for delta ≥ 0.)
      if (d < 0 && signedArea(off) <= 0) continue
      newPoly.push(off)
    }
    if (newPoly.length > 0) offsetPolys.push(newPoly as MultiPolygon[number])
  }
  if (offsetPolys.length === 0) return []
  // Heal: self-union merges overlaps and removes inverted concave loops.
  return offsetPolys.length === 1 ? union(offsetPolys[0]!) : union(offsetPolys[0]!, ...offsetPolys.slice(1))
}

/** Flatten a `polygon-clipping` MultiPolygon to a flat list of rings (outer + holes). */
export function multiPolygonToRings(mp: MultiPolygon): number[][][] {
  const out: number[][][] = []
  for (const poly of mp) {
    for (const ring of poly) {
      out.push(ring.map(([x, y]) => [x, y]))
    }
  }
  return out
}

// ---- rings → commands -----------------------------------------------------

/** Lexicographic min vertex (minX, then minY) of a ring. */
function ringKey(ring: number[][]): [number, number] {
  let mx = Infinity
  let my = Infinity
  for (const [x, y] of ring) {
    if (x! < mx || (x === mx && y! < my)) {
      mx = x!
      my = y!
    }
  }
  return [mx, my]
}

/**
 * A flat list of rings (outer + holes, e.g. one `polygon-clipping` Polygon, or a
 * MultiPolygon already flattened to its rings by the caller) → one PathShape's
 * commands. Each ring becomes an `M …L… Z` subpath in the same path (holes punch
 * via the caller's `fill-rule:evenodd`). Rings are SORTED deterministically by
 * (minX, minY) then first vertex so the emitted `d` is canonical run-to-run.
 */
export function ringsToCommands(rings: number[][][]): PathCmd[] {
  // Copy + sort for canonical order; skip degenerate rings (<3 vertices).
  const flat = rings.filter((ring) => ring.length >= 3).map((r) => r)
  flat.sort((a, b) => {
    const [ax, ay] = ringKey(a)
    const [bx, by] = ringKey(b)
    if (ax !== bx) return ax - bx
    if (ay !== by) return ay - by
    // Tie-break on first vertex.
    if (a[0]![0]! !== b[0]![0]!) return a[0]![0]! - b[0]![0]!
    return a[0]![1]! - b[0]![1]!
  })
  const cmds: PathCmd[] = []
  for (const ring of flat) {
    cmds.push({ op: 'M', to: { x: ring[0]![0]!, y: ring[0]![1]! } })
    for (let i = 1; i < ring.length; i++) {
      cmds.push({ op: 'L', to: { x: ring[i]![0]!, y: ring[i]![1]! } })
    }
    cmds.push({ op: 'Z' })
  }
  return cmds
}

// ---- 2.5D extrusion geometry (Slice D — extrude construction) -------------
//
// Pure, color-free, deterministic. Sweeps a flat silhouette `S = lowerToRings(child)`
// along an offset vector `d` (y-up) to build a faux-3D block's FACES: a union base
// band (an AA-crack backstop), per-edge VISIBLE side-wall quads (each carrying its
// source edge's outward normal so the caller can light it), and the untranslated TOP
// face. `footprint` is the full 2D sweep silhouette (S ∪ S+d ∪ all walls) — what a
// boolean operand / nested construction sees. The CALLER (resolve.ts lowerExtrude)
// owns all color/shading; this kernel never imports color or resolve.ts.
//
// y-up throughout (the single npMatrix group does the one y-flip at serialize time).

/** A visible side-wall quad + the outward normal of the source edge (drives Lambert shading). */
export interface ExtrudeFacet {
  ring: number[][] // the wall quad ring (CCW, y-up)
  n: [number, number] // source edge outward unit normal (y-up)
}
export interface ExtrudeGeometry {
  /** Extrusion vector (y-up); {0,0} when degenerate (depth≈0). */
  d: { x: number; y: number }
  /** Union of all visible wall quads → rings (the dark base band). Empty when degenerate. */
  band: number[][][]
  /** Visible side-wall quads + normals, in canonical (minX,minY) order. Empty when degenerate. */
  facets: ExtrudeFacet[]
  /** Top face rings (the UNtranslated silhouette). Empty only when the child encloses no area. */
  top: number[][][]
  /** Full 2D sweep silhouette (S ∪ S+d ∪ all quads) for nested/boolean-operand use. */
  footprint: MultiPolygon
}

/** Default 2.5D projection azimuth (y-up CCW): 315° ⇒ d≈(+0.707,−0.707) ⇒ block trails screen down-right. */
export const EXTRUDE_DEFAULT_ANGLE = 315
const EXTRUDE_EPS = 1e-9

/** Wrap one ring as a single-polygon MultiPolygon (for union). */
const mpOfRing = (ring: number[][]): MultiPolygon => [[ring] as MultiPolygon[number]]
/** Translate a MultiPolygon by (dx,dy). */
const translateMp = (mp: MultiPolygon, dx: number, dy: number): MultiPolygon =>
  mp.map((poly) => poly.map((ring) => ring.map(([x, y]) => [x! + dx, y! + dy]))) as MultiPolygon
/** Union a list of MultiPolygons (drops empties); [] when all empty. */
function unionAll(mps: MultiPolygon[]): MultiPolygon {
  const ne = mps.filter((m) => m.length > 0)
  if (ne.length === 0) return []
  if (ne.length === 1) return ne[0]!
  return union(ne[0]!, ...ne.slice(1))
}

export function extrudeGeometry(child: Shape, depth: number, angleDeg: number, tol: number): ExtrudeGeometry {
  const S = lowerToRings(child, tol)
  if (S.length === 0) return { d: { x: 0, y: 0 }, band: [], facets: [], top: [], footprint: [] }
  const top = multiPolygonToRings(S)
  const ang = (angleDeg * Math.PI) / 180
  const d = { x: depth * Math.cos(ang), y: depth * Math.sin(ang) }
  // Degenerate offset (depth 0 or tiny): a flat face, no walls, no NaN. footprint == S.
  if (Math.hypot(d.x, d.y) <= EXTRUDE_EPS) return { d: { x: 0, y: 0 }, band: [], facets: [], top, footprint: S }

  const facets: ExtrudeFacet[] = []
  const allQuads: MultiPolygon[] = []
  for (const poly of S) {
    for (const ringRaw of poly) {
      // Keep polygon-clipping's winding (outer CCW / hole CW): edgeNormal gives the
      // outward-from-SOLID normal for both, so one uniform cull test serves all rings.
      const ring = stripClosingDuplicate(ringRaw)
      const m = ring.length
      if (m < 3) continue
      for (let i = 0; i < m; i++) {
        const a = ring[i]!
        const b = ring[(i + 1) % m]!
        const n = edgeNormal(a, b)
        if (n[0] === 0 && n[1] === 0) continue // zero-length edge → no wall
        const quad = isCCWQuad(a, b, d) // canonical CCW wall quad
        allQuads.push(mpOfRing(quad)) // every quad (incl. hidden) → watertight footprint
        // Visibility: a wall is an OUTER face iff its outward normal has a positive
        // component along the sweep (n·d>0). n·d<0 ⇒ interior (covered by S+d). ≈0 ⇒ edge-on.
        if (n[0] * d.x + n[1] * d.y > EXTRUDE_EPS) facets.push({ ring: quad, n })
      }
    }
  }
  // Paint order = FAR→NEAR along the sweep vector d (deeper walls first) so a concave silhouette's
  // overlapping walls stack correctly; the canonical (minX,minY,firstVertex) key is the deterministic
  // tie-break. Every wall spans the full depth, so its quad-centroid projection onto d orders by how
  // far along the sweep the source edge sits.
  const dlen = Math.hypot(d.x, d.y) || 1
  const ux = d.x / dlen
  const uy = d.y / dlen
  const depthOf = (ring: number[][]): number => {
    let cx = 0
    let cy = 0
    for (const p of ring) {
      cx += p[0]!
      cy += p[1]!
    }
    return (cx * ux + cy * uy) / ring.length
  }
  facets.sort((p, q) => {
    const dd = depthOf(q.ring) - depthOf(p.ring) // descending: deeper (farther) painted first
    if (Math.abs(dd) > 1e-12) return dd
    const [ax, ay] = ringKey(p.ring)
    const [bx, by] = ringKey(q.ring)
    if (ax !== bx) return ax - bx
    if (ay !== by) return ay - by
    if (p.ring[0]![0]! !== q.ring[0]![0]!) return p.ring[0]![0]! - q.ring[0]![0]!
    return p.ring[0]![1]! - q.ring[0]![1]!
  })
  const band = facets.length ? multiPolygonToRings(unionAll(facets.map((f) => mpOfRing(f.ring)))) : []
  const footprint = unionAll([S, translateMp(S, d.x, d.y), ...allQuads])
  return { d, band, facets, top, footprint }
}

/** The wall quad for edge a→b swept by d, canonicalized to CCW (positive area). */
function isCCWQuad(a: number[], b: number[], d: { x: number; y: number }): number[][] {
  const quad: number[][] = [
    [a[0]!, a[1]!],
    [b[0]!, b[1]!],
    [b[0]! + d.x, b[1]! + d.y],
    [a[0]! + d.x, a[1]! + d.y],
  ]
  return isCCW(quad) ? quad : reverse(quad)
}
