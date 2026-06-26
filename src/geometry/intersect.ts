// Path intersection + trim. The deterministic answer to the TREE3 "bell bleed": find where an open
// stroke first crosses a neighbour and cut it there so it never passes THROUGH. Operates on the
// flattened FIRST subpath of each path; segment/segment intersections are exact, params are arc-length.

import type { PathCmd, Vec2 } from '../ir/types'
import { flattenBezier, FLATTEN_TOL } from '../compile/flatten'
import { buildArcTable, type ArcTable } from './path'
import * as v from './vec'

export interface SegHit {
  point: Vec2
  tA: number // local param along a1→a2, in [0,1]
  tB: number // local param along b1→b2, in [0,1]
}

/** Intersection of segment a1→a2 with b1→b2. null if parallel or they don't cross within both spans. */
export function segIntersect(a1: Vec2, a2: Vec2, b1: Vec2, b2: Vec2): SegHit | null {
  const rx = a2.x - a1.x
  const ry = a2.y - a1.y
  const sx = b2.x - b1.x
  const sy = b2.y - b1.y
  const den = rx * sy - ry * sx
  if (Math.abs(den) < 1e-12) return null // parallel / degenerate
  const tA = ((b1.x - a1.x) * sy - (b1.y - a1.y) * sx) / den
  const tB = ((b1.x - a1.x) * ry - (b1.y - a1.y) * rx) / den
  if (tA < 0 || tA > 1 || tB < 0 || tB > 1) return null
  return { point: { x: a1.x + tA * rx, y: a1.y + tA * ry }, tA, tB }
}

export interface PathHit {
  point: Vec2
  sA: number // arc-length along path a
  sB: number // arc-length along path b
}

function polyline(cmds: PathCmd[], tol: number): Vec2[] {
  return flattenBezier(cmds, tol).map((p) => ({ x: p[0]!, y: p[1]! }))
}

/** All intersections between the first subpaths of a and b (flattened), sorted by sA ascending. */
export function pathIntersect(a: PathCmd[], b: PathCmd[], tol: number = FLATTEN_TOL): PathHit[] {
  const pa = polyline(a, tol)
  const pb = polyline(b, tol)
  const hits: PathHit[] = []
  let sA = 0
  for (let i = 1; i < pa.length; i++) {
    const a1 = pa[i - 1]!
    const a2 = pa[i]!
    const segA = v.dist(a1, a2)
    let sB = 0
    for (let j = 1; j < pb.length; j++) {
      const b1 = pb[j - 1]!
      const b2 = pb[j]!
      const segB = v.dist(b1, b2)
      const h = segIntersect(a1, a2, b1, b2)
      if (h) hits.push({ point: h.point, sA: sA + h.tA * segA, sB: sB + h.tB * segB })
      sB += segB
    }
    sA += segA
  }
  hits.sort((x, y) => x.sA - y.sA)
  return hits
}

const toCmds = (pts: Vec2[]): PathCmd[] => pts.map((p, i) => (i === 0 ? { op: 'M', to: p } : { op: 'L', to: p }))

function splitPolyline(tab: ArcTable, cut: number, keep: 'before' | 'after'): Vec2[] {
  const { pts, cum } = tab
  let i = 1
  while (i < pts.length - 1 && cum[i]! < cut) i++
  const segLen = cum[i]! - cum[i - 1]!
  const t = segLen > 1e-12 ? (cut - cum[i - 1]!) / segLen : 0
  const cutPt = v.lerp(pts[i - 1]!, pts[i]!, t)
  return keep === 'before' ? [...pts.slice(0, i), cutPt] : [cutPt, ...pts.slice(i)]
}

/**
 * Trim `cmds` at its FIRST intersection with `other`, keeping the part 'before' (default) or 'after'
 * the hit. Returns the kept side as a polyline (M + L…). null if they never intersect (caller keeps
 * the original). This is the canonical fix for a connector that would otherwise bleed through a shape.
 */
export function trimAtIntersection(
  cmds: PathCmd[],
  other: PathCmd[],
  keep: 'before' | 'after' = 'before',
  tol: number = FLATTEN_TOL,
): PathCmd[] | null {
  const hits = pathIntersect(cmds, other, tol)
  if (hits.length === 0) return null
  const tab = buildArcTable(cmds, tol)
  if (tab.pts.length < 2) return null
  return toCmds(splitPolyline(tab, hits[0]!.sA, keep))
}
