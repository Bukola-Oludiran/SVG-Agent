// Smooth a traced contour polygon into cubic Béziers — the difference between a blocky, staircased
// vector and an illustration-grade one. Catmull-Rom tangents give a smooth curve THROUGH the simplified
// contour vertices; a per-vertex corner test (turn angle) keeps real corners SHARP, so a disc rounds
// into a smooth blob while a rectangle stays a rectangle. Pure + deterministic (no model/key).

import type { Pt } from './types'

/** A fitted segment ending at `to`: a straight line, or a cubic with control points c1/c2. */
export type FitSeg = { to: Pt } | { c1: Pt; c2: Pt; to: Pt }

export interface FitOptions {
  /** Turn angle (deg) at/above which a vertex is a SHARP corner (no tangent smoothing). Default 75. */
  cornerAngleDeg?: number
  /** Catmull-Rom tangent scale; 1 = standard. Lower = tighter to the polygon. Default 1. */
  tension?: number
}

const sub = (a: Pt, b: Pt): Pt => ({ x: a.x - b.x, y: a.y - b.y })
const add = (a: Pt, b: Pt): Pt => ({ x: a.x + b.x, y: a.y + b.y })
const mul = (a: Pt, s: number): Pt => ({ x: a.x * s, y: a.y * s })

/** Turn angle (deg) of the path at `cur` — 0 = straight through, 90 = right angle, 180 = reversal. */
function turnDeg(prev: Pt, cur: Pt, next: Pt): number {
  const vin = sub(cur, prev), vout = sub(next, cur)
  const li = Math.hypot(vin.x, vin.y), lo = Math.hypot(vout.x, vout.y)
  if (li < 1e-9 || lo < 1e-9) return 0
  const d = (vin.x * vout.x + vin.y * vout.y) / (li * lo)
  return (Math.acos(Math.max(-1, Math.min(1, d))) * 180) / Math.PI
}

/**
 * Fit a CLOSED contour into cubic-Bézier / line segments. Returns the start anchor and the segments
 * walking the loop back to the start (so M(start) + segs + Z reproduces it). A segment between two
 * sharp corners is a straight LINE; otherwise a cubic whose control points use Catmull-Rom tangents,
 * with the tangent dropped on any corner end so the corner stays sharp.
 */
export function fitClosedLoop(points: Pt[], opts: FitOptions = {}): { start: Pt; segs: FitSeg[] } {
  const n = points.length
  // A fillable closed contour needs ≥3 vertices; fewer (incl. empty) can't form one → no segments, and
  // a finite start (never undefined — the `!` below is only valid once n≥3). The vectorizer's tracer never
  // yields a <3-point loop, but fitClosedLoop is public API, so guard it rather than return a malformed value.
  if (n < 3) return { start: points[0] ?? { x: 0, y: 0 }, segs: [] }
  const start = points[0]!
  const cornerAngle = opts.cornerAngleDeg ?? 75
  const tension = opts.tension ?? 1
  const at = (i: number) => points[((i % n) + n) % n]!
  const corner: boolean[] = []
  for (let i = 0; i < n; i++) corner.push(turnDeg(at(i - 1), at(i), at(i + 1)) >= cornerAngle)

  const segs: FitSeg[] = []
  for (let i = 0; i < n; i++) {
    const a = at(i), b = at(i + 1)
    const ca = corner[i]!, cb = corner[((i + 1) % n + n) % n]!
    if (ca && cb) { segs.push({ to: b }); continue } // straight edge between two corners
    // Catmull-Rom tangents: m_i = (P[i+1]-P[i-1]) * tension/6
    const c1 = ca ? a : add(a, mul(sub(at(i + 1), at(i - 1)), tension / 6))
    const c2 = cb ? b : sub(b, mul(sub(at(i + 2), at(i)), tension / 6))
    segs.push({ c1, c2, to: b })
  }
  return { start, segs }
}

/** Sample a cubic Bézier at parameter t∈[0,1]. */
export function cubicAt(p0: Pt, c1: Pt, c2: Pt, p1: Pt, t: number): Pt {
  const u = 1 - t
  const w0 = u * u * u, w1 = 3 * u * u * t, w2 = 3 * u * t * t, w3 = t * t * t
  return { x: w0 * p0.x + w1 * c1.x + w2 * c2.x + w3 * p1.x, y: w0 * p0.y + w1 * c1.y + w2 * c2.y + w3 * p1.y }
}
