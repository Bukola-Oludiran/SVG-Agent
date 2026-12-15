import { z } from 'zod'
import { multiPolygonToRings, ringsToCommands, unionRings } from '../compile/booleans'
import { hashId, mulberry32 } from '../compile/prng'
import { sampleArc, type ArcTable } from '../geometry/path'
import type { Vec2 } from '../ir/types'
import type { InkRecipe, PressureCurve } from './brush'

const axis = z.number().finite().min(-2).max(2)
const cross = (a: Vec2, b: Vec2, c: Vec2) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x)
function vertices(v: number[]) {
  const points: Vec2[] = []
  for (let i = 0; i < v.length; i += 2) points.push({ x: v[i]!, y: v[i + 1]! })
  return points
}

// Every non-edge vertex must lie strictly left of each directed edge.
// Checking only consecutive triples would admit self-intersecting stars.
export const nibFields = {
  nib: z
    .array(axis)
    .min(6)
    .max(48)
    .superRefine((v, ctx) => {
      const invalid = (message: string) => ctx.addIssue({ code: 'custom', message: 'Vector nib: ' + message })
      if (v.length % 2 || v.length > 48 || v.length < 6) return invalid('use 3–24 x,y pairs')
      const p = vertices(v)
      const area = p.reduce((sum, a, i) => {
        const b = p[(i + 1) % p.length]!
        return sum + a.x * b.y - a.y * b.x
      }, 0)
      if (Math.abs(area) < 1e-8) return invalid('outline has no usable area')
      if (area < 0) return invalid('use counterclockwise winding in drawing space')
      for (let i = 0; i < p.length; i++) {
        const j = (i + 1) % p.length
        if (p.some((q, k) => k !== i && k !== j && cross(p[i]!, p[j]!, q) <= 1e-10))
          return invalid('use a strictly convex polygon without repeated vertices')
      }
    })
    .optional(),
  pivot: z.tuple([axis, axis]).optional(),
  orientation: z.enum(['fixed', 'tangent']).optional(),
  spacing: z.number().finite().min(0.01).max(32).optional(),
  dry: z.number().finite().min(0).max(0.98).optional(),
  sizeJitter: z.number().finite().min(0).max(0.95).optional(),
  angleJitter: z.number().finite().min(0).max(90).optional(),
}

// Sweeping a convex polygon between two poses gives the hull of their
// vertices for linear travel at constant orientation. Subdivide rotation.
function hull(points: Vec2[]) {
  const sorted = points.sort((a, b) => a.x - b.x || a.y - b.y)
  const chain = (list: Vec2[]) => {
    const half: Vec2[] = []
    for (const p of list) {
      while (half.length > 1 && cross(half.at(-2)!, half.at(-1)!, p) <= 0) half.pop()
      half.push(p)
    }
    half.pop()
    return half
  }
  return [...chain(sorted), ...chain(sorted.reverse())].map((p) => [p.x, p.y])
}

const radians = Math.PI / 180
const turn = (a: number, b: number) => Math.atan2(Math.sin(b - a), Math.cos(b - a))

// Interpolate vertex headings by the short arc through the ±π seam.
function directions(tab: ArcTable) {
  const angles = tab.pts.slice(1).map((p, i) => Math.atan2(p.y - tab.pts[i]!.y, p.x - tab.pts[i]!.x))
  const heading = tab.pts.map((_, i) => {
    const a = angles[i - 1] ?? angles[0]!,
      b = angles[i] ?? a
    return a + turn(a, b) / 2
  })
  return (s: number) => {
    let i = 1
    while (i < tab.cum.length - 1 && tab.cum[i]! < s) i++
    const d = tab.cum[i]! - tab.cum[i - 1]!,
      u = d ? (s - tab.cum[i - 1]!) / d : 0
    return heading[i - 1]! + turn(heading[i - 1]!, heading[i]!) * u
  }
}

export type NibBudget = { remaining: number }
export const nibLimit = 2048
export function sweepNib(tab: ArcTable, r: InkRecipe, curve: PressureCurve, id: string, budget?: NibBudget) {
  const step = (r.spacing ?? 0.5) * r.width
  const cells = Math.ceil(tab.total / step)
  const fail = () => {
    throw Error(
      'Vector nib impression limit exceeded on ' +
        (id || 'unnamed stroke') +
        '. Increase spacing or simplify the path.',
    )
  }
  const limit = Math.min(nibLimit, budget?.remaining ?? nibLimit)
  if (!Number.isFinite(cells) || cells < 1 || cells + 1 > limit) fail()
  if (r.cap != null) throw Error('Vector nib ends use the polygon. Remove cap.')
  const angleAt = directions(tab)
  const seed = (r.seed ?? 1) ^ hashId(id)
  // Randomness belongs to rest-distance cells, never to the order of
  // subdivision, frame sampling, sibling strokes or preview resolution.
  function variation(i: number) {
    const next = mulberry32(seed ^ Math.imul(i, 0x9e3779b1))
    return {
      size: (2 * next() - 1) * (r.sizeJitter ?? 0),
      angle: (2 * next() - 1) * (r.angleJitter ?? 0),
      grain: 2 * next() - 1,
    }
  }
  const pose = (t: number) => {
    const s = t * tab.total,
      k = Math.floor(s / step),
      u = s / step - k
    const a = variation(k),
      b = variation(k + 1)
    const tangent = angleAt(s)
    const angle = (r.angle ?? 0) * radians + (r.orientation === 'tangent' ? tangent : 0)
    const noise = a.grain * (1 - u) + b.grain * u
    const size =
      curve.at(t) * r.width * (1 + a.size * (1 - u) + b.size * u) * (1 + noise * (r.texture ?? 0) * 0.3)
    return { t, tangent, angle: angle + (a.angle * (1 - u) + b.angle * u) * radians, size }
  }
  type Pose = ReturnType<typeof pose>
  const spans: [Pose, Pose][] = []
  let count = 0
  function segment(a: Pose, b: Pose, depth = 0) {
    const mid = pose((a.t + b.t) / 2)
    const rotate = Math.abs(turn(a.angle, mid.angle)) + Math.abs(turn(mid.angle, b.angle))
    // Smooth pressure ramps can pass exactly through the midpoint.
    const pressureError = Math.max(
      Math.abs(mid.size - (a.size + b.size) * 0.5),
      Math.abs(pose(0.75 * a.t + 0.25 * b.t).size - (0.75 * a.size + 0.25 * b.size)),
      Math.abs(pose(0.25 * a.t + 0.75 * b.t).size - (0.25 * a.size + 0.75 * b.size)),
    )
    if (depth < 10 && (rotate > Math.PI / 24 || pressureError > r.width / 256)) {
      segment(a, mid, depth + 1)
      segment(mid, b, depth + 1)
      return
    }
    if (++count > limit) fail()
    spans.push([a, b])
  }
  const cuts = new Set([...tab.cum.map((s) => s / tab.total), ...curve.stops])
  const dry = r.dry ?? 0
  for (let i = 0; i < cells; i++) {
    cuts.add((i * step) / tab.total)
    if (dry > 0) cuts.add(Math.min(1, ((i + 1 - dry) * step) / tab.total))
  }
  const sorted = [...cuts].filter((t) => t >= 0 && t <= 1).sort((a, b) => a - b)
  for (let i = 1; i < sorted.length; i++) {
    const a = sorted[i - 1]!,
      b = sorted[i]!
    const cell = ((a + b) * 0.5 * tab.total) / step
    if (b - a < 1e-12 || cell - Math.floor(cell) >= 1 - dry) continue
    if (!spans.length || spans.at(-1)![1].t !== a) count++
    segment(pose(a), pose(b))
  }
  if (budget) budget.remaining -= count
  // Allocate impressions only after accepting the entire sampling plan.
  const polygon = vertices(r.nib!)
  const [px, py] = r.pivot ?? [0, 0]
  function stamp(p: Pose) {
    const center = sampleArc(tab, p.t * tab.total)!
    const cos = Math.cos(p.angle),
      sin = Math.sin(p.angle)
    const offset = ((r.bias ?? 0) * p.size) / 2
    const x = center.x - offset * Math.sin(p.tangent),
      y = center.y + offset * Math.cos(p.tangent)
    if (p.size === 0) return [center]
    return polygon.map((v) => {
      const u = (v.x - px) * p.size,
        w = (v.y - py) * p.size * (r.aspect ?? 1)
      return { x: x + u * cos - w * sin, y: y + u * sin + w * cos }
    })
  }
  const rings: number[][][] = []
  let previous: Vec2[] | undefined,
    last = -1
  for (const [a, b] of spans) {
    const start = previous && last === a.t ? previous : stamp(a)
    previous = stamp(b)
    last = b.t
    if (a.size || b.size) rings.push(hull([...start, ...previous]))
  }
  const outline = ringsToCommands(multiPolygonToRings(unionRings(rings)))
  if (!outline.length) throw Error('Empty vector nib impression on ' + (id || 'unnamed stroke'))
  return outline
}
