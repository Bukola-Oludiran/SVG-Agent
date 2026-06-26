// Distribute N placements evenly BY ARC LENGTH along a path, each with the local tangent angle. The
// real implementation of the stubbed 'distribute' constraint and the generalization of type-on-a-path
// placement — this is what authored a frond's feathers, the sun's rays, and the horizon's spines by
// hand in TREE3. Angles are degrees, y-up CCW, ready for an IR Transform.rotate.

import type { PathCmd } from '../ir/types'
import { FLATTEN_TOL } from '../compile/flatten'
import { buildArcTable, sampleArc } from './path'
import * as v from './vec'

export interface Placement {
  at: { x: number; y: number }
  angleDeg: number // tangent angle, degrees, y-up CCW (feeds Transform.rotate)
  t: number // fractional position used, in [0,1]
}

export interface DistributeOpts {
  /** Trim this fraction of arc-length off the START before spacing. Default 0. */
  startOffset?: number
  /** Trim this fraction off the END. Default 0. */
  endOffset?: number
  /** true (default): first & last placements sit at the (offset) ends. false: interior-only, like a
   *  fringe — placements at (i+1)/(n+1), never touching the ends. */
  endpoints?: boolean
  tol?: number
}

/** n placements evenly spaced by arc length along the first subpath. [] if n≤0 or the path is degenerate. */
export function distributeAlong(cmds: PathCmd[], n: number, opts: DistributeOpts = {}): Placement[] {
  const tol = opts.tol ?? FLATTEN_TOL
  const tab = buildArcTable(cmds, tol)
  if (n <= 0 || tab.total <= 0) return []
  const endpoints = opts.endpoints ?? true
  const lo = (opts.startOffset ?? 0) * tab.total
  const hi = (1 - (opts.endOffset ?? 0)) * tab.total
  const span = hi - lo
  const eps = Math.max(1e-4, tab.total * 1e-3)
  const out: Placement[] = []
  for (let i = 0; i < n; i++) {
    const frac = n === 1 ? 0.5 : endpoints ? i / (n - 1) : (i + 1) / (n + 1)
    const s = lo + frac * span
    const at = sampleArc(tab, s)
    if (!at) continue
    const a = sampleArc(tab, Math.max(0, s - eps)) ?? at
    const b = sampleArc(tab, Math.min(tab.total, s + eps)) ?? at
    const dir = v.sub(b, a)
    const angleDeg = dir.x === 0 && dir.y === 0 ? 0 : (Math.atan2(dir.y, dir.x) * 180) / Math.PI
    out.push({ at, angleDeg, t: frac })
  }
  return out
}
