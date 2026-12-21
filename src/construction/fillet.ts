// Tangent transition between two incident planar strips. The corner runs
// perpendicular to the profile. Linear taper preserves both tangencies.
import { z } from 'zod'
import {
  type V,
  placement,
  vec,
  positive,
  num,
  add,
  sub,
  norm,
  cross,
  dist,
  mix,
  mul,
  lerp,
  sample,
  dot,
} from './space'
import { hex } from '../illustration/art'
import type { Part } from './board'
import { fillet } from './forms'

export const blendItem = z
  .object({
    ...placement,
    type: z.literal('fillet'),
    corner: z.tuple([vec, vec, vec]),
    depth: positive.default(2),
    radius: positive.default(0.45),
    endRadius: positive.optional(),
    wall: num.min(0).max(80).default(0),
    divisions: z.number().int().min(1).max(36).default(4),
    steps: z.number().int().min(4).max(90).default(32),
    seams: z.boolean().default(true),
    color: hex.default('#afc8cf'),
  })
  .strict()
type Blend = z.output<typeof blendItem>

export function tangentStrip(
  corner: [V, V, V],
  depth: number,
  radius: number,
  endRadius = radius,
  steps = 32,
) {
  const [a, b, c] = corner
  if (!(depth > 0 && Number.isFinite(depth) && steps > 1 && Number.isInteger(steps) && steps <= 180))
    throw Error('Use positive depth and 2 to 180 arc steps')
  const axis = norm(cross(sub(a, b), sub(c, b)))
  const offset = mul(axis, depth)
  const station = (t: number) => {
    if (!Number.isFinite(t) || t < 0 || t > 1) throw Error('Use a station on the fillet')
    const shift = (p: V) => add(p, offset, t)
    const [first, edge, last] = [shift(a), shift(b), shift(c)]
    const f = fillet(first, edge, last, lerp(radius, endRadius, t), steps)
    const outer = (extra: number): V[] => {
      if (!Number.isFinite(extra) || extra < 0) throw Error('Use a nonnegative wall thickness')
      const move = (p: V, direction: V) => add(p, norm(sub(direction, f.center)), extra)
      return [move(first, f.start), ...f.points.map((p) => move(p, p)), move(last, f.end)]
    }
    return { ...f, first, edge, last, outer }
  }
  const start = station(0),
    end = station(1)
  return { start, end, station, axis }
}

export function drawBlend(p: Part, s: Blend) {
  const { axis, station, start, end } = tangentStrip(s.corner, s.depth, s.radius, s.endRadius, s.steps)
  const inner = [start.outer(0), end.outer(0)]
  if (s.wall > 0) {
    const outer = [start.outer(s.wall), end.outer(s.wall)]
    const len = inner[0]!.length
    const sections = [...inner, ...outer]
    const faces: number[][] = []
    for (const [a, b] of [
      [0, 1],
      [1, 3],
      [3, 2],
      [2, 0],
    ] as const) {
      for (let j = 0; j < len - 1; j++)
        faces.push([a * len + j, a * len + j + 1, b * len + j + 1, b * len + j])
    }
    for (const j of [0, len - 1]) faces.push([j, len + j, len * 3 + j, len * 2 + j])
    p.mesh('shell', sections.flat(), faces, { color: s.color, crease: 58 })
  } else p.skin('sheet', inner, { wrap: false, cap: false, color: s.color })
  for (const [i, r] of sample(s.divisions, station).entries()) {
    p.guide('section', r.outer(0), 'forms', 'under')
    p.guide('corner', [r.first, r.edge, r.last], 'gesture', 'ghost')
    p.guide('radius', [r.start, r.center, r.end], 'landmarks', 'accent')
    p.guide('bisector', [r.edge, r.center], 'landmarks', 'bone')
    p.dot('center', p.plot(r.center), 'landmarks', 'bone', 0.004)
    for (const name of ['start', 'end', 'center', 'edge'] as const) p.pin(name + '-' + i, r[name])
    const k = Math.floor(r.points.length / 2),
      at = r.points[k]!
    const along = sub(end.points[k]!, start.points[k]!)
    const around = cross(axis, sub(at, r.center))
    p.socket('arc-' + i, at, along, cross(norm(around), norm(along)))
  }
  for (const key of ['first', 'last', 'edge', 'center', 'start', 'end'] as const) {
    p.guide(
      key + '-rail',
      [start[key], end[key]],
      key === 'edge' || key === 'center' ? 'gesture' : 'forms',
      key === 'center' ? 'bone' : 'under',
    )
    if (s.seams && (key === 'start' || key === 'end')) {
      p.line(key + '-seam', [start[key], end[key]], { pen: 'thin', lift: 0.0008 })
      if (s.wall) {
        const position = key === 'start' ? 1 : s.steps + 1
        p.line(key + '-outer', [start.outer(s.wall)[position]!, end.outer(s.wall)[position]!], {
          pen: 'crease',
          weight: 0.76,
          lift: 0.0008,
        })
      }
    }
  }
  p.measure('blend', {
    axis: norm(p.vector(axis)),
    radii: [start.radius * p.size, end.radius * p.size],
    wall: s.wall * p.size,
    trim: [start, end].map((r) => dist(r.start, r.edge) * p.size),
    // Analytic tangencies, independent of display tessellation.
    error: Math.max(
      ...[start, end].flatMap((r) =>
        [
          [r.first, r.start],
          [r.last, r.end],
        ].map(([v, u]) => Math.abs(dot(norm(sub(v!, r.edge)), norm(sub(u!, r.center))))),
      ),
    ),
    sagitta: Math.max(
      ...[start, end].map(
        (r) =>
          (((r.radius - dist(mix(r.points[0]!, r.points[1]!), r.center)) * (r.radius + s.wall)) / r.radius) *
          p.size,
      ),
    ),
  })
}
