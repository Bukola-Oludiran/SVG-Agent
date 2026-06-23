// Curve-flattening kernel (extracted from booleans.ts so it is a dependency-free LEAF).
//
// Pure, deterministic Bézier→polyline flattening. polygon-clipping is polygon-only, so every curve is
// flattened to line vertices here. The tolerance is a MODULE CONSTANT — never derived from doc.size —
// so a fixed IR produces a fixed vertex count at every render size (the determinism invariant). A
// constant recursion/vertex cap keeps output bounded.
//
// Why its own module: the glyph engine (type/glyphs.ts) flattens glyph outlines with the SAME
// flattener, and booleans.ts consumes the glyph engine (outlineText composes through the ring
// pipeline). Keeping flatten here — a leaf both import — breaks what would otherwise be a
// booleans ↔ glyphs import cycle. booleans.ts re-exports these names so every existing importer is
// unaffected (byte-identical).

import type { PathCmd, Vec2 } from '../ir/types'

// ---- constants (deterministic; NEVER derived from doc.size) ---------------

/** Curve flatten tolerance in normalized units (≈0.4px at 512). Fixed → fixed vertex count. */
export const FLATTEN_TOL = 0.0015
/** Hard ceiling on vertices emitted per single curve segment — a deterministic cap. */
export const MAX_FLATTEN_VERTS = 256
// 2^8 = 256 inner points worst-case per segment — matches MAX_FLATTEN_VERTS.
const MAX_DEPTH = 8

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

/**
 * Flatten structured path commands into the FIRST subpath's vertices, matching the documented
 * `number[][]` signature; full multi-subpath flattening is exposed via flattenToRings.
 */
export function flattenBezier(cmds: PathCmd[], tol: number): number[][] {
  const rings = flattenToRings(cmds, tol)
  return rings.length > 0 ? rings[0]! : []
}

/**
 * Full multi-subpath flatten: one ring (`number[][]`) per M…Z subpath, in authoring (y-up) space.
 *   M → starts a new ring (the prior ring is closed and pushed)
 *   L → appends a vertex
 *   C/Q → adaptively flattened to line vertices (deterministic recursion cap)
 *   Z → closes the current ring
 */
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
