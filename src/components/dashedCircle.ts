// Dashed / dotted ring preset — the clean way to do what TREE3 faked with rings of dots and tangent
// segments, now that Paint carries strokeDasharray + strokeLinecap. 'dotted' = a near-zero dash with a
// round cap (each dash renders as a dot). Dash lengths are normalized (same units as strokeWidth).

import type { CircleShape, Color, Vec2 } from '../ir/types'

export interface DashedCircleOpts {
  center?: Vec2
  r: number
  stroke: Color
  strokeWidth?: number // default 0.008
  style?: 'dashed' | 'dotted' // default 'dashed'
  dash?: number // override on-length
  gap?: number // override off-length
}

export function dashedCircle(opts: DashedCircleOpts): CircleShape {
  const w = opts.strokeWidth ?? 0.008
  const dotted = opts.style === 'dotted'
  const dash = opts.dash ?? (dotted ? 0.0001 : w * 2)
  const gap = opts.gap ?? (dotted ? w * 2 : w * 2)
  return {
    kind: 'circle',
    center: opts.center ?? { x: 0, y: 0 },
    r: opts.r,
    paint: {
      stroke: opts.stroke,
      strokeWidth: w,
      fill: { kind: 'none' },
      strokeDasharray: [dash, gap],
      ...(dotted ? { strokeLinecap: 'round' as const } : {}),
    },
  }
}
