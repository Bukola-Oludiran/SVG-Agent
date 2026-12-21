// Construction checks use named pins. A drawing can keep its intended
// clearances, proportions and angles as testable data when the view changes.
import { z } from 'zod'
import { type Board } from './board'
import {
  type V,
  type P,
  placement,
  clamp,
  dist,
  distance2,
  sub,
  dot,
  norm,
  rad,
  vec,
  add,
  cross,
  length,
  mul,
} from './space'

import { pinName } from './keys'
const common = {
  id: placement.id,
  from: pinName,
  to: pinName,
  min: z.number().finite().nonnegative().optional(),
  max: z.number().finite().nonnegative().optional(),
  show: z.boolean().default(false),
}
const plane = z.enum(['world', 'page']).default('world')
export const checkSchema = z.discriminatedUnion('kind', [
  z
    .object({
      ...common,
      kind: z.literal('offset'),
      axis: vec.default([0, 1, 0]),
      space: z.literal('world').default('world'),
      min: z.number().finite().optional(),
      max: z.number().finite().optional(),
    })
    .strict(),
  z
    .object({
      ...common,
      kind: z.literal('cylinder'),
      end: pinName,
      rim: pinName,
      space: z.literal('world').default('world'),
      max: z.number().finite().nonnegative().default(0.0001),
    })
    .strict(),
  z
    .object({
      ...common,
      kind: z.literal('support'),
      adjacent: z.tuple([pinName, pinName]),
      space: z.literal('world').default('world'),
      max: z.number().finite().nonnegative().default(0.0001),
    })
    .strict(),
  z
    .object({
      ...common,
      kind: z.literal('distance'),
      space: z.enum(['world', 'page', 'depth']).default('world'),
    })
    .strict(),
  z.object({ ...common, kind: z.literal('angle'), space: plane, vertex: pinName }).strict(),
  z
    .object({ ...common, kind: z.literal('ratio'), space: plane, reference: z.tuple([pinName, pinName]) })
    .strict(),
])
export type CheckRequest = z.input<typeof checkSchema>
export type CheckResult = {
  cylinder?: ReturnType<typeof cylinderContact>
  support?: ReturnType<typeof supportContact>
  id: string
  kind: CheckRequest['kind']
  space: 'page' | 'world' | 'depth'
  value: number
  unit: 'px' | 'units' | 'degrees' | 'ratio'
  within: boolean | null
  min?: number
  max?: number
  pins: string[]
  worldDistance: number
  pixelDistance: number
  depthDistance: number
}
/** The lateral surface only. Fingers beyond the grip cannot use an
 * imaginary continuation of the shaft or the center of an end cap.
 * Use a rim pin, so the radius follows the drawn part through edits. */
export function cylinderContact(point: V, start: V, end: V, rim: V) {
  const span = dist(start, end)
  if (span < 1e-8) throw Error('Cylinder contact needs two distinct axis pins')
  const axis = mul(sub(end, start), 1 / span)
  const radial = (q: V) => add(q, axis, -dot(q, axis))
  const witness = radial(sub(rim, start))
  const radius = length(witness)
  if (radius < 1e-8) throw Error('Cylinder contact needs a rim pin off the axis')
  const d = sub(point, start)
  const along = dot(d, axis),
    station = clamp(along, 0, span)
  const offset = radial(d),
    extent = length(offset)
  const center = add(start, axis, station)
  const closest = add(center, extent < 1e-12 ? witness : mul(offset, radius / extent))
  const clearance = extent - radius,
    overhang = Math.abs(along - station)
  return {
    radius,
    span,
    along,
    clearance,
    overhang,
    center,
    closest,
    distance: Math.hypot(clearance, overhang),
  }
}

/** Distance to a finite flat support. The foot of a perpendicular can
 * lie outside the four edges. In that case compare all four segments.
 * Clamping the two local coordinates independently fails for skew sides. */
export function supportContact(point: V, corner: V, across: V, along: V) {
  const x = sub(across, corner),
    z = sub(along, corner),
    d = sub(point, corner)
  const normal = cross(z, x),
    area = length(normal)
  if (Math.min(length(x), length(z)) < 1e-8 || area < 1e-7 * length(x) * length(z))
    throw Error('A support requires one corner and two distinct nonparallel edges')
  const n = mul(normal, 1 / area)
  const uv: P = [dot(cross(z, d), n) / area, dot(cross(d, x), n) / area]
  const h = dot(d, n)
  const foot = add(point, n, -h)
  const end = add(across, z)
  const border = [corner, across, end, along, corner]
  let closest = corner,
    edge = Infinity
  for (let i = 1; i < border.length; i++) {
    const tail = border[i - 1]!,
      direction = sub(border[i]!, tail)
    const t = clamp(dot(direction, sub(foot, tail)) / dot(direction, direction))
    const onEdge = add(tail, direction, t)
    const gap = dist(foot, onEdge)
    if (gap < edge) {
      closest = onEdge
      edge = gap
    }
  }
  const inside = uv.every((v) => v >= -1e-10 && v <= 1 + 1e-10)
  if (inside) closest = foot
  return {
    uv,
    inside,
    normalGap: Math.abs(h),
    overhang: inside ? 0 : edge,
    inset: inside ? edge : 0,
    closest,
    distance: dist(point, closest),
  }
}

type Point = { world: V; page: P; depth: number }
function angle(a: V, o: V, b: V) {
  return Math.acos(clamp(dot(norm(sub(a, o)), norm(sub(b, o))), -1, 1)) / rad
}
export function checkDrawing(board: Board, tests: z.output<typeof checkSchema>[], placed: Set<string>) {
  const ids = new Set<string>()
  const pin = (name: string): Point => {
    const [owner, key] = name.split('/')
    const frame = board.attachments.get(owner!)?.get(key!)
    if (!frame || !placed.has(owner!)) throw Error('Missing world pin ' + name)
    const { p, depth } = board.cam.project(frame.at)
    return { world: frame.at, page: p, depth }
  }
  for (const s of tests) {
    if (ids.has(s.id)) throw Error('Repeated check ' + s.id)
    ids.add(s.id)
    if (s.min !== undefined && s.max !== undefined && s.max < s.min)
      throw Error('Reversed check interval ' + s.id)
    const { id, kind, space, min, max } = s
    const pins = [s.from, s.to]
    const a = pin(s.from),
      b = pin(s.to)
    const worldDistance = dist(a.world, b.world)
    const pixelDistance = (distance2(a.page, b.page) * board.options.size) / 2
    const depthDistance = Math.abs(a.depth - b.depth)
    const separation = (a: Point, b: Point) =>
      space === 'world' ? dist(a.world, b.world) : (distance2(a.page, b.page) * board.options.size) / 2
    const q = (a: Point): V => (space === 'world' ? a.world : [a.page[0], a.page[1], 0])
    const lines: Point[][] = []
    let value: number,
      unit: CheckResult['unit'],
      support: CheckResult['support'],
      cylinder: CheckResult['cylinder']
    const project = (world: V) => {
      const { p: page, depth } = board.cam.project(world)
      return { world, page, depth }
    }
    if (s.kind === 'angle') {
      const v = pin(s.vertex)
      pins.push(s.vertex)
      value = angle(q(a), q(v), q(b))
      unit = 'degrees'
      lines.push([a, v, b])
    } else if (s.kind === 'ratio') {
      const [u, v] = s.reference.map(pin) as [Point, Point]
      const length = separation(u, v)
      if (length < 1e-8) throw Error('Reference distance is zero in ' + s.id)
      value = separation(a, b) / length
      unit = 'ratio'
      pins.push(...s.reference)
      lines.push([a, b], [u, v])
    } else if (s.kind === 'cylinder') {
      const end = pin(s.end),
        rim = pin(s.rim)
      pins.push(s.end, s.rim)
      cylinder = cylinderContact(a.world, b.world, end.world, rim.world)
      value = cylinder.distance
      unit = 'units'
      if (s.show && board.want('landmarks'))
        lines.push([b, end], [project(cylinder.center), project(cylinder.closest), a])
    } else if (s.kind === 'support') {
      const [x, z] = s.adjacent.map(pin) as [Point, Point]
      pins.push(...s.adjacent)
      support = supportContact(a.world, b.world, x.world, z.world)
      value = support.distance
      unit = 'units'
      if (s.show && board.want('landmarks')) {
        lines.push([b, x, project(add(x.world, sub(z.world, b.world))), z, b], [a, project(support.closest)])
      }
    } else if (s.kind === 'offset') {
      const direction = norm(s.axis)
      value = dot(sub(b.world, a.world), direction)
      unit = 'units'
      const world: V = [
        a.world[0] + value * direction[0],
        a.world[1] + value * direction[1],
        a.world[2] + value * direction[2],
      ]
      if (s.show && board.want('landmarks')) {
        const projection = board.cam.project(world)
        lines.push([a, { world, page: projection.p, depth: projection.depth }, b])
      }
    } else {
      value = space === 'depth' ? depthDistance : separation(a, b)
      unit = space === 'page' ? 'px' : 'units'
      lines.push([a, b])
    }
    const within =
      min === undefined && max === undefined
        ? null
        : value >= (min ?? (kind === 'offset' ? -Infinity : 0)) - 1e-8 && value <= (max ?? Infinity) + 1e-8
    board.report.checks.push({
      id,
      kind,
      space,
      value,
      unit,
      within,
      min,
      max,
      pins,
      ...(support ? { support } : {}),
      ...(cylinder ? { cylinder } : {}),
      worldDistance,
      pixelDistance,
      depthDistance,
    })
    if (s.show && board.want('landmarks')) {
      const owner = s.from.split('/')[0]!
      for (const line of lines) {
        const points = line.map((o) => o.page)
        board.spend(points.length * 16)
        const m = {
          owner,
          layer: 'landmarks' as const,
          pen: within === false ? ('muscle' as const) : ('accent' as const),
          weight: 1.2,
          bias: 0,
        }
        board.marks.push({ ...m, id: 'check-' + id, page: points })
        for (const [x, y] of points) {
          const r = 0.008
          board.marks.push({
            ...m,
            id: 'check-pin-' + id,
            page: Array.from({ length: 17 }, (_, i) => [
              x + r * Math.cos((i * Math.PI) / 8),
              y + r * Math.sin((i * Math.PI) / 8),
            ]),
          })
        }
      }
    }
  }
}
