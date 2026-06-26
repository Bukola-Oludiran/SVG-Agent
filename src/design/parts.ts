// B1 — Part builders. Each wraps a low-level component (Track A) and attaches its semantic anchors:
// generic box flanks/corners + shape-specific landmarks (a spiral's apex & outerEnd-with-frame, a ring's
// cardinals, a fringe's start/end roots). These are what the B2 vocabulary joins, nests, and echoes.

import type { PathCmd, Vec2 } from '../ir/types'
import { spiral, type SpiralOpts } from '../components/spiral'
import { dashedCircle, type DashedCircleOpts } from '../components/dashedCircle'
import { sunburst, type SunburstOpts } from '../components/sunburst'
import { fringe, type FringeOpts } from '../components/fringe'
import { bbox, bboxOfPoints, pointTangentNormal } from '../geometry'
import { boxAnchors, circleAnchors, type AnchorMap, type Part } from './anchors'

/** Spiral as a Part: box flanks + center/apex + start (inner) + outerEnd (with its tangent/normal
 *  frame — the natural tail-root / "mouth" the bell sprang from in TREE3). */
export function spiralPart(opts: SpiralOpts): Part {
  const shape = spiral(opts)
  const b = bbox(shape.commands)
  const anchors: AnchorMap = b ? boxAnchors(b) : {}
  const center = opts.center ?? { x: 0, y: 0 }
  anchors.center = { point: center }
  anchors.apex = { point: center }
  const first = shape.commands[0]
  if (first && first.op === 'M') anchors.start = { point: first.to }
  const end = pointTangentNormal(shape.commands, 1)
  if (end) anchors.outerEnd = { point: end.point, tangent: end.tangent, normal: end.normal }
  return { shapes: [shape], anchors }
}

/** Dashed/dotted ring as a Part: exact on-circle cardinals + corners (each with a radial normal). */
export function dashedRingPart(opts: DashedCircleOpts): Part {
  const shape = dashedCircle(opts)
  return { shapes: [shape], anchors: circleAnchors(opts.center ?? { x: 0, y: 0 }, opts.r) }
}

/** Sunburst as a Part: center + box flanks/corners spanning the ray tips. */
export function sunburstPart(opts: SunburstOpts): Part {
  const shape = sunburst(opts)
  const c = opts.center ?? { x: 0, y: 0 }
  const r = opts.outerR
  const anchors = boxAnchors({ minX: c.x - r, minY: c.y - r, maxX: c.x + r, maxY: c.y + r, width: 2 * r, height: 2 * r, cx: c.x, cy: c.y })
  anchors.center = { point: c }
  return { shapes: [shape], anchors }
}

/** Fringe as a Part: box over all blades + start/end roots (each with the spine's frame there). */
export function fringePart(spine: PathCmd[], opts: FringeOpts): Part {
  const shapes = fringe(spine, opts)
  const pts: Vec2[] = []
  for (const s of shapes) {
    if (s.kind === 'path') {
      for (const cmd of s.commands) {
        if (cmd.op === 'M' || cmd.op === 'L') pts.push(cmd.to)
        else if (cmd.op === 'C') pts.push(cmd.c1, cmd.c2, cmd.to)
        else if (cmd.op === 'Q') pts.push(cmd.c, cmd.to)
      }
    } else if (s.kind === 'line') {
      pts.push(s.a, s.b)
    }
  }
  const b = bboxOfPoints(pts)
  const anchors: AnchorMap = b ? boxAnchors(b) : {}
  const sf = pointTangentNormal(spine, 0)
  const ef = pointTangentNormal(spine, 1)
  if (sf) anchors.start = { point: sf.point, tangent: sf.tangent, normal: sf.normal }
  if (ef) anchors.end = { point: ef.point, tangent: ef.tangent, normal: ef.normal }
  return { shapes, anchors }
}
