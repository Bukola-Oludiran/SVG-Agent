// Sunburst — a ring of radial rays, declared as a radial-symmetry node (one ray, N instances) rather
// than N hand-placed lines. Harvested from TREE3's sun. Leans on the symmetry primitive (the thing the
// roadmap noted is underused).

import type { Paint, SymmetryNode, Vec2 } from '../ir/types'

export interface SunburstOpts {
  center?: Vec2
  count: number // number of rays
  innerR: number // ray start radius (from center)
  outerR: number // ray end radius
  paint?: Paint
}

export function sunburst(opts: SunburstOpts): SymmetryNode {
  const c = opts.center ?? { x: 0, y: 0 }
  return {
    kind: 'symmetry',
    symmetry: { op: 'radial', count: opts.count, around: c },
    child: { kind: 'line', a: { x: c.x + opts.innerR, y: c.y }, b: { x: c.x + opts.outerR, y: c.y }, ...(opts.paint ? { paint: opts.paint } : {}) },
  }
}
