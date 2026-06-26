// Open-stroke outlining: turn a centerline into a CLOSED filled outline at half-width `delta` (total
// width 2·delta) with end caps — the long-deferred "open-path offset → stroke-outline" gap. A CLOSED
// input is treated as a region and offset via the existing closed-offset kernel. The open path uses
// averaged-vertex normals + caps, then a polygon-clipping self-union heals any concave self-overlap.
// Everything stays normalized y-up; output is canonical PathShape commands. Deterministic (fixed
// flatten tol + a fixed cap-segment count).

import type { PathCmd, Vec2 } from '../ir/types'
import { flattenBezier, FLATTEN_TOL } from '../compile/flatten'
import { offsetMultiPolygon, multiPolygonToRings, ringsToCommands, unionRings } from '../compile/booleans'
import * as v from './vec'

export interface StrokeOpts {
  cap?: 'butt' | 'round' | 'square'
  join?: 'round' | 'miter' | 'bevel' // honoured for CLOSED-region offsets; open strokes use averaged normals
  /** Heal self-overlap (tight concave corners) via a polygon-clipping union. Default true. */
  clean?: boolean
  tol?: number
}

const CAP_SEGS = 8 // round-cap arc resolution — a deterministic constant, never size-derived

const normAngle = (x: number): number => Math.atan2(Math.sin(x), Math.cos(x))

/** Intermediate points of a π arc from `fromPt` to `toPt` about `center`, swept through `throughDir`. */
function capArc(center: Vec2, fromPt: Vec2, throughDir: Vec2, delta: number): Vec2[] {
  const a0 = Math.atan2(fromPt.y - center.y, fromPt.x - center.x)
  const aThrough = Math.atan2(throughDir.y, throughDir.x)
  const sign = normAngle(aThrough - a0) >= 0 ? 1 : -1
  const out: Vec2[] = []
  for (let k = 1; k < CAP_SEGS; k++) {
    const a = a0 + sign * Math.PI * (k / CAP_SEGS)
    out.push({ x: center.x + delta * Math.cos(a), y: center.y + delta * Math.sin(a) })
  }
  return out
}

function dedupe(pts: Vec2[]): Vec2[] {
  const out: Vec2[] = []
  for (const p of pts) {
    const last = out[out.length - 1]
    if (!last || v.dist(last, p) > 1e-9) out.push(p)
  }
  return out
}

/** Build the closed outline ring (Vec2[]) around an open centerline polyline. */
function outlineRing(ptsIn: Vec2[], delta: number, cap: 'butt' | 'round' | 'square'): Vec2[] {
  const pts = dedupe(ptsIn)
  const n = pts.length
  if (n < 2) return []
  const segNorm: Vec2[] = []
  for (let i = 0; i < n - 1; i++) segNorm.push(v.normalize(v.perp(v.sub(pts[i + 1]!, pts[i]!))))
  const vNorm: Vec2[] = []
  for (let i = 0; i < n; i++) {
    if (i === 0) vNorm.push(segNorm[0]!)
    else if (i === n - 1) vNorm.push(segNorm[n - 2]!)
    else {
      const m = v.normalize(v.add(segNorm[i - 1]!, segNorm[i]!))
      vNorm.push(m.x === 0 && m.y === 0 ? segNorm[i]! : m)
    }
  }
  const left = pts.map((p, i) => v.add(p, v.scale(vNorm[i]!, delta)))
  const right = pts.map((p, i) => v.sub(p, v.scale(vNorm[i]!, delta)))
  const endDir = v.normalize(v.sub(pts[n - 1]!, pts[n - 2]!)) // outward at the far end
  const startDir = v.normalize(v.sub(pts[0]!, pts[1]!)) // outward at the near end
  const ring: Vec2[] = []
  for (const p of left) ring.push(p) // left[0..n-1]
  pushCap(ring, pts[n - 1]!, left[n - 1]!, right[n - 1]!, endDir, delta, cap)
  for (let i = n - 1; i >= 0; i--) ring.push(right[i]!) // right[n-1..0]
  pushCap(ring, pts[0]!, right[0]!, left[0]!, startDir, delta, cap)
  return ring
}

function pushCap(ring: Vec2[], center: Vec2, fromPt: Vec2, toPt: Vec2, outDir: Vec2, delta: number, cap: 'butt' | 'round' | 'square'): void {
  if (cap === 'round') {
    for (const p of capArc(center, fromPt, outDir, delta)) ring.push(p)
  } else if (cap === 'square') {
    ring.push(v.add(fromPt, v.scale(outDir, delta)))
    ring.push(v.add(toPt, v.scale(outDir, delta)))
  }
  // 'butt': nothing — the ring connects fromPt → toPt directly.
}

/** Whether the FIRST subpath (the one being stroked) is closed — by an explicit Z IN THAT subpath, or
 *  by its flattened polyline returning to its start. A later closed subpath must NOT flip an open first
 *  subpath to "closed" (that would silently drop the stroke), so the Z scan is scoped to subpath 0. */
function firstSubpathClosed(cmds: PathCmd[], poly: Vec2[]): boolean {
  let end = cmds.length
  for (let i = 1; i < cmds.length; i++) {
    if (cmds[i]!.op === 'M') { end = i; break }
  }
  if (cmds.slice(0, end).some((c) => c.op === 'Z')) return true
  return poly.length > 2 && v.dist(poly[0]!, poly[poly.length - 1]!) < 1e-6
}

/**
 * Centerline → filled outline. Open paths become a stroke of half-width `delta` (caps per `opts.cap`);
 * closed paths are offset as a region by `delta`. Returns canonical PathShape commands (M…L…Z), or [].
 * Never throws on degenerate geometry — it degrades to [] (or an open stroke), mirroring the resolver's
 * per-node graceful-degradation contract that protects every other polygon-clipping consumer.
 */
export function offsetPath(cmds: PathCmd[], delta: number, opts: StrokeOpts = {}): PathCmd[] {
  const tol = opts.tol ?? FLATTEN_TOL
  if (!(delta > 0)) return []
  const poly: Vec2[] = flattenBezier(cmds, tol).map((p) => ({ x: p[0]!, y: p[1]! }))
  if (poly.length < 2) return []
  try {
    if (firstSubpathClosed(cmds, poly)) {
      const region = unionRings([poly.map((p) => [p.x, p.y])])
      const off = offsetMultiPolygon(region, delta, opts.join ?? 'round')
      const out = ringsToCommands(multiPolygonToRings(off))
      if (out.length > 0) return out
      // A degenerate "closed" region (e.g. a collinear hairpin where first==last) yields nothing —
      // fall through and stroke it as an open centerline instead of vanishing.
    }
    const ring = outlineRing(poly, delta, opts.cap ?? 'butt')
    if (ring.length < 3) return []
    const rings = [ring.map((p) => [p.x, p.y])]
    if (opts.clean === false) return ringsToCommands(rings)
    return ringsToCommands(multiPolygonToRings(unionRings(rings)))
  } catch {
    return []
  }
}
