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
import { difference, intersection, union, xor } from 'polygon-clipping'
import type { MultiPolygon } from 'polygon-clipping'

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
      // Containers/constructions are lowered by lowerToRings (recurse into
      // children); shapeToRings handles only non-container leaves.
      return []
  }
}

// ---- container lowering (group / symmetry / nested boolean) ---------------

// Local symmetry-instance matrices, mirroring resolve.ts:symmetryInstances. Kept
// local so this kernel never imports resolve.ts (which imports this module).
function rotateAroundMat(deg: number, p: Vec2): Mat {
  return mul(mul(translate(p.x, p.y), rotate(deg)), translate(-p.x, -p.y))
}
function symmetryMats(op: Extract<Shape, { kind: 'symmetry' }>['symmetry']): Mat[] {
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
    default:
      return [[1, 0, 0, 1, 0, 0]]
  }
}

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
