// Parametric spiral — harvested from the TREE3 wave engine. Archimedean (even spacing) or logarithmic
// (nautilus / snail-shell, each whorl wider than the last). Emits a PathShape in normalized y-up space;
// deterministic (fixed sample count). The base primitive a Track-B "wave"/"vortex" component builds on.

import type { PathCmd, Paint, PathShape, Vec2 } from '../ir/types'

export interface SpiralOpts {
  center?: Vec2
  turns?: number // revolutions (default 2.5)
  innerR?: number // start radius (default 0; for 'log' a small floor is used)
  outerR: number // end radius
  growth?: 'archimedean' | 'log' // even spacing vs nautilus widening (default 'archimedean')
  cw?: boolean // clockwise (default false = CCW, y-up)
  startAngleDeg?: number
  samples?: number // polyline resolution (default ⌈turns·48⌉)
  paint?: Paint
}

export function spiral(opts: SpiralOpts): PathShape {
  const center = opts.center ?? { x: 0, y: 0 }
  const turns = opts.turns ?? 2.5
  const inner = opts.innerR ?? 0
  const outer = opts.outerR
  const growth = opts.growth ?? 'archimedean'
  const dir = opts.cw ? -1 : 1
  const a0 = ((opts.startAngleDeg ?? 0) * Math.PI) / 180
  const n = Math.max(2, opts.samples ?? Math.ceil(turns * 48))
  const i0 = Math.max(inner, 1e-4) // log spirals can't start at 0
  const cmds: PathCmd[] = []
  for (let i = 0; i <= n; i++) {
    const t = i / n
    const ang = a0 + dir * t * turns * 2 * Math.PI
    const r = growth === 'log' ? i0 * Math.pow(outer / i0, t) : inner + (outer - inner) * t
    const p = { x: center.x + r * Math.cos(ang), y: center.y + r * Math.sin(ang) }
    cmds.push(i === 0 ? { op: 'M', to: p } : { op: 'L', to: p })
  }
  return { kind: 'path', commands: cmds, ...(opts.paint ? { paint: opts.paint } : {}) }
}
