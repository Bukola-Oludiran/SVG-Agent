// Fringe — leaflets / teeth / hatch marks distributed along a spine, each a small blade hanging in a
// chosen direction. The reusable form of TREE3's frond feathering, sun-ray-style ticks, and horizon
// spines, built on the geometry module's distributeAlong (even arc-length spacing + local tangent).

import type { PathCmd, Paint, Shape, Vec2 } from '../ir/types'
import { distributeAlong } from '../geometry'

export interface FringeOpts {
  count: number
  length: number // blade length
  width?: number // half-width of a leaf blade (default length·0.16); ignored for 'line'
  /** Hang direction per blade: 'normal' (perp to the spine), 'down' (world −y), or a fixed angle°. */
  along?: 'normal' | 'down' | number
  shape?: 'leaf' | 'line' // default 'leaf'
  side?: 1 | -1 // which side of the spine the normal points (default 1 = left)
  startOffset?: number
  endOffset?: number
  endpoints?: boolean // default false → interior placement (a true fringe never sits on the ends)
  paint?: Paint
  tol?: number
}

export function fringe(spine: PathCmd[], opts: FringeOpts): Shape[] {
  const places = distributeAlong(spine, opts.count, {
    startOffset: opts.startOffset,
    endOffset: opts.endOffset,
    endpoints: opts.endpoints ?? false,
    tol: opts.tol,
  })
  const len = opts.length
  const hw = opts.width ?? len * 0.16
  const side = opts.side ?? 1
  const paintProp = opts.paint ? { paint: opts.paint } : {}
  const out: Shape[] = []
  for (const pl of places) {
    let dir: Vec2
    if (opts.along === 'down') dir = { x: 0, y: -1 }
    else if (typeof opts.along === 'number') {
      const a = (opts.along * Math.PI) / 180
      dir = { x: Math.cos(a), y: Math.sin(a) }
    } else {
      const na = (pl.angleDeg * Math.PI) / 180 + (side * Math.PI) / 2 // tangent rotated ±90° = normal
      dir = { x: Math.cos(na), y: Math.sin(na) }
    }
    const root = pl.at
    const tip = { x: root.x + dir.x * len, y: root.y + dir.y * len }
    if (opts.shape === 'line') {
      out.push({ kind: 'line', a: root, b: tip, ...paintProp })
    } else {
      const perp = { x: -dir.y, y: dir.x }
      const m1 = { x: root.x + dir.x * len * 0.42 + perp.x * hw, y: root.y + dir.y * len * 0.42 + perp.y * hw }
      const m2 = { x: root.x + dir.x * len * 0.42 - perp.x * hw, y: root.y + dir.y * len * 0.42 - perp.y * hw }
      const cmds: PathCmd[] = [{ op: 'M', to: root }, { op: 'C', c1: m1, c2: m1, to: tip }, { op: 'C', c1: m2, c2: m2, to: root }, { op: 'Z' }]
      out.push({ kind: 'path', commands: cmds, ...paintProp })
    }
  }
  return out
}
