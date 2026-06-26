// Arc-length sampling + tangent/normal + bbox over a PathCmd[] path. The open-stroke analog of the
// type engine's spine sampler (type/glyphs.ts) generalized to any path. Curves are flattened through
// the shared kernel (compile/flatten) at the FIXED FLATTEN_TOL so a given path yields a fixed vertex
// count at any render size (the determinism invariant). All points are normalized, y-up Vec2; angles
// are math-convention (radians, atan2, CCW). Sampling uses a path's FIRST subpath; bbox uses ALL.

import type { PathCmd, Vec2 } from '../ir/types'
import { flattenBezier, flattenToRings, FLATTEN_TOL } from '../compile/flatten'
import * as v from './vec'

export interface ArcTable {
  pts: Vec2[]
  cum: number[] // cumulative arc-length at each vertex; cum[0] = 0
  total: number
}

/** Flatten a path's FIRST subpath to a polyline + cumulative arc-lengths (the sampling scaffold). */
export function buildArcTable(cmds: PathCmd[], tol: number = FLATTEN_TOL): ArcTable {
  const pts: Vec2[] = flattenBezier(cmds, tol).map((p) => ({ x: p[0]!, y: p[1]! }))
  const cum: number[] = pts.length ? [0] : []
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1]! + v.dist(pts[i]!, pts[i - 1]!))
  return { pts, cum, total: cum.length ? cum[cum.length - 1]! : 0 }
}

/** Total arc length of the first subpath. */
export function lengthOf(cmds: PathCmd[], tol: number = FLATTEN_TOL): number {
  return buildArcTable(cmds, tol).total
}

/** Locate the polyline segment + local t containing arc-length s. null if s is off-curve/degenerate. */
function locate(tab: ArcTable, s: number): { i: number; t: number } | null {
  const { pts, cum, total } = tab
  if (!Number.isFinite(s) || pts.length < 2 || total <= 0 || s < 0 || s > total) return null
  let i = 1
  while (i < pts.length - 1 && cum[i]! < s) i++
  const segLen = cum[i]! - cum[i - 1]!
  const t = segLen > 1e-12 ? (s - cum[i - 1]!) / segLen : 0
  return { i, t }
}

/** Point at a given arc-length along a prebuilt table (amortizes the flatten across many samples). */
export function sampleArc(tab: ArcTable, s: number): Vec2 | null {
  const loc = locate(tab, s)
  if (!loc) return null
  return v.lerp(tab.pts[loc.i - 1]!, tab.pts[loc.i]!, loc.t)
}

/** Point at fractional position t∈[0,1] BY ARC LENGTH along the first subpath. null off-range. */
export function sampleAt(cmds: PathCmd[], t: number, tol: number = FLATTEN_TOL): Vec2 | null {
  const tab = buildArcTable(cmds, tol)
  return sampleArc(tab, t * tab.total)
}

export interface Frame {
  point: Vec2
  tangent: Vec2 // unit
  normal: Vec2 // unit, left of tangent (perp), y-up
}

/** Point + unit tangent + unit left-normal at t∈[0,1] (arc length). null off-range/degenerate. */
export function pointTangentNormal(cmds: PathCmd[], t: number, tol: number = FLATTEN_TOL): Frame | null {
  const tab = buildArcTable(cmds, tol)
  const loc = locate(tab, t * tab.total)
  if (!loc) return null
  const a = tab.pts[loc.i - 1]!
  const b = tab.pts[loc.i]!
  const tangent = v.normalize(v.sub(b, a))
  if (tangent.x === 0 && tangent.y === 0) return null
  return { point: v.lerp(a, b, loc.t), tangent, normal: v.perp(tangent) }
}

export interface BBox {
  minX: number
  minY: number
  maxX: number
  maxY: number
  width: number
  height: number
  cx: number
  cy: number
}

/** Axis-aligned bbox over a flat list of rings (curve bulge already captured if rings are flattened). */
export function bboxOfRings(rings: number[][][]): BBox | null {
  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity
  for (const ring of rings) {
    for (const p of ring) {
      const x = p[0]!
      const y = p[1]!
      if (x < minX) minX = x
      if (x > maxX) maxX = x
      if (y < minY) minY = y
      if (y > maxY) maxY = y
    }
  }
  if (!Number.isFinite(minX)) return null
  return { minX, minY, maxX, maxY, width: maxX - minX, height: maxY - minY, cx: (minX + maxX) / 2, cy: (minY + maxY) / 2 }
}

/** Axis-aligned bbox of a path over ALL its subpaths, with curves flattened (captures bulge). */
export function bbox(cmds: PathCmd[], tol: number = FLATTEN_TOL): BBox | null {
  return bboxOfRings(flattenToRings(cmds, tol))
}

/** Axis-aligned bbox of a point list. */
export function bboxOfPoints(pts: Vec2[]): BBox | null {
  return bboxOfRings([pts.map((p) => [p.x, p.y])])
}
