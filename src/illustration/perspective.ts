import { z } from 'zod'
import { cameraAxes, lensSchema, point3Schema as vec, project, type Lens, type V3 } from '../film/projection'
import { translate, diff } from '../spatial/geometry'
import type { Point } from '../motion/spaces'
import { finite } from './art'

const id = z.string().regex(/^[A-Za-z][\w-]{0,62}$/)
const names = z.array(id).max(256)
const positive = finite.positive()
const vector = vec.refine((v) => Math.hypot(...v) > 1e-9, 'Expected a nonzero direction')
const view = lensSchema.extend({ id, order: names.optional(), hide: names.default([]) })
const point = z
  .object({
    id,
    at: vec,
    snap: z.enum(['axis', 'plane', 'surface']).optional(),
    origin: vec.optional(),
    direction: vector.optional(),
    radius: positive.optional(),
  })
  .strict()
  .superRefine((p, c) => {
    if ((p.snap && (!p.origin || !p.direction)) || (p.snap === 'surface' && !p.radius))
      c.addIssue({
        code: 'custom',
        message: 'Specify snap origin, direction and cylinder radius for surface',
      })
  })
const ellipse = z.object({ id, center: vec, u: vector, v: vector }).strict()
const grip = z
  .object({
    wrist: id,
    palm: id,
    across: vector,
    width: positive,
    edges: z.tuple([id, id]),
    inward: vector,
    near: id,
    far: id,
    knuckles: names.min(1),
    tips: names.min(1),
    thumb: id,
  })
  .strict()
const plane = z
  .object({ target: id, origin: vec, right: vector.default([1, 0, 0]), up: vector.default([0, -1, 0]) })
  .strict()
const pin = z.object({ target: id, index: finite.int().nonnegative(), point: id }).strict()
export const perspectiveSchema = z
  .object({
    height: finite.int().min(64).max(8192),
    active: id.optional(),
    ground: finite.default(1),
    step: positive.default(1),
    extent: finite.int().min(1).max(32).default(10),
    directions: z
      .array(vector)
      .min(1)
      .max(3)
      .default([
        [1, 0, 0],
        [0, 0, 1],
      ]),
    views: z.array(view).min(1).max(12),
    points: z.array(point).max(512).default([]),
    ellipses: z.array(ellipse).max(64).default([]),
    planes: z.array(plane).max(256).default([]),
    pins: z.array(pin).max(1024).default([]),
    grip: grip.optional(),
  })
  .strict()
  .superRefine((p, c) => {
    const issue = (message: string) => c.addIssue({ code: 'custom', message })
    for (const list of [
      p.views.map((v) => v.id),
      [...p.points, ...p.ellipses].map((n) => n.id),
      p.planes.map((l) => l.target),
      p.pins.map((b) => b.target + '.' + b.index),
    ])
      if (new Set(list).size !== list.length) issue('Duplicate perspective ID or binding')
    if (p.active && !p.views.some((v) => v.id === p.active)) issue('Unknown active view')
    for (const e of p.ellipses) if (Math.hypot(...cross(e.u, e.v)) < 1e-9) issue('Degenerate ellipse ' + e.id)
    for (const l of p.planes)
      if (Math.hypot(...cross(l.right, l.up)) < 1e-9) issue('Degenerate plane ' + l.target)
  })
export type Perspective = z.infer<typeof perspectiveSchema>
export type GuidePoint = Perspective['points'][number]
export const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const cross = (a: V3, b: V3): V3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
]
function unit(v: V3): V3 {
  const n = Math.hypot(...v)
  if (n < 1e-9 || !Number.isFinite(n)) throw Error('Ambiguous direction')
  return [v[0] / n, v[1] / n, v[2] / n]
}
export function snapPoint(input: GuidePoint): V3 {
  const { at, snap, origin, direction, radius } = point.parse(input)
  if (!snap) return [...at]
  const d = unit(direction!),
    t = dot(diff(at, origin!), d)
  if (snap === 'plane') return translate(at, d, -t)
  const foot = translate(origin!, d, t)
  return snap === 'axis' ? foot : translate(foot, unit(diff(at, foot)), radius!)
}
export function drawingPoint([x, y]: Point, width: number, height: number): Point {
  return [(2 * x - width) / width, (height - 2 * y) / width]
}
export function vanishing(lens: Lens, input: V3) {
  const v = unit(input),
    a = cameraAxes(lens),
    x = dot(v, a.right),
    y = dot(v, a.down),
    z = dot(v, a.forward)
  // Treat a nearly parallel family as parallel on the drawing. Keep a unit heading.
  if (Math.abs(z) < 1e-5)
    return { kind: 'parallel' as const, direction: [x / Math.hypot(x, y), y / Math.hypot(x, y)] as Point }
  return {
    kind: 'finite' as const,
    point: [lens.principal[0] + (lens.focal * x) / z, lens.principal[1] + (lens.focal * y) / z] as Point,
  }
}
// Parametric line clipping in screen or homogeneous camera space.
function clip(bounds: [number, number][], lo: number, hi: number) {
  for (const [p, d] of bounds) {
    if (Math.abs(d) < 1e-12) {
      if (p < 0) return
      continue
    }
    if (d > 0) lo = Math.max(lo, -p / d)
    else hi = Math.min(hi, -p / d)
    if (hi <= lo) return
  }
  return [lo, hi] as const
}
type Segment = { role: string; a: Point; b: Point }
export function projectGuides(input: Perspective, width: number, viewId?: string) {
  const p = perspectiveSchema.parse(input),
    height = p.height
  if (!Number.isInteger(width) || width < height || width > 8192)
    throw Error('Use a landscape or square drawing up to 8192 pixels wide')
  const v = p.views.find((v) => v.id === (viewId ?? p.active ?? p.views[0]!.id))
  if (!v) throw Error('Unknown perspective view')
  const { id, order, hide, ...lens } = v
  if (new Set(hide).size !== hide.length) throw Error('Repeated hidden layer')
  const {
      principal: [cx, cy],
      focal: f,
    } = lens,
    axes = cameraAxes(lens)
  const depth = (a: V3) => dot(diff(a, lens.position), axes.forward)
  const warnings = new Set<string>(),
    lines: Segment[] = []
  function line(role: string, a: Point, b: Point, extend = false) {
    const [x, y] = a,
      u = b[0] - x,
      w = b[1] - y
    if (Math.hypot(u, w) < 1e-9) return
    const span = clip(
      [
        [x, u],
        [width - x, -u],
        [y, w],
        [height - y, -w],
      ],
      extend ? -Infinity : 0,
      extend ? Infinity : 1,
    )
    if (span) {
      const at = (t: number): Point => [x + t * u, y + t * w]
      lines.push({ role, a: at(span[0]), b: at(span[1]) })
    }
  }
  function edge(role: string, a: V3, b: V3) {
    const start = diff(a, lens.position),
      d = diff(b, a)
    function bounds(t: V3) {
      const z = dot(t, axes.forward),
        x = dot(t, axes.right) * f + cx * z,
        y = dot(t, axes.down) * f + cy * z
      return [z, x, y, width * z - x, height * z - y]
    }
    const db = bounds(d)
    const span = clip(
      bounds(start).map((x, i) => [x - (i === 0 ? lens.near * 1.00001 : 0), db[i]!]),
      0,
      1,
    )
    if (span) {
      const at = (t: number) => project(lens, translate(a, d, t)).point
      line(role, at(span[0]), at(span[1]))
    }
  }
  const normal: Point = [axes.right[1], axes.down[1]],
    h = normal[0] ** 2 + normal[1] ** 2
  if (h > 1e-12) {
    const t = (f * axes.forward[1]) / h,
      x = cx - normal[0] * t,
      y = cy - normal[1] * t
    line('horizon', [x, y], [x - normal[1] * width, y + normal[0] * width], true)
  }
  const directions = p.directions.map((direction) => vanishing(lens, direction))
  for (const [i, d] of directions.entries())
    for (const ratio of [0.2, 0.5, 0.8]) {
      const a: Point = [ratio * width, height * 0.73]
      line(
        'axis' + i,
        a,
        d.kind === 'finite' ? d.point : [a[0] + width * d.direction[0], a[1] + width * d.direction[1]],
        true,
      )
    }
  const r = p.extent * p.step
  for (let i = -p.extent; i <= p.extent; i++) {
    const q = i * p.step
    edge('grid', [q, p.ground, -r], [q, p.ground, r])
    edge('grid', [-r, p.ground, q], [r, p.ground, q])
  }
  const ellipses = p.ellipses.map((e) => {
    const at = (t: number) => translate(translate(e.center, e.u, Math.cos(t)), e.v, Math.sin(t))
    const samples = Array.from({ length: 128 }, (_, i) => at((i * Math.PI) / 64))
    const dz = Math.hypot(dot(e.u, axes.forward), dot(e.v, axes.forward))
    if (depth(e.center) - dz <= lens.near) warnings.add(e.id + ': ellipse reaches near plane')
    samples.forEach((a, i) => edge('ellipse', a, samples[(i + 1) % 128]!))
    return {
      id: e.id,
      center: e.center,
      edge: samples.map((world) => (depth(world) > lens.near ? project(lens, world).point : null)),
    }
  })
  const points = p.points.map((g) => {
    const world = snapPoint(g)
    if (depth(world) <= lens.near) {
      warnings.add(g.id + ': on or behind near plane')
      return { id: g.id, authored: g.at, world, projection: null, drawing: null }
    }
    const projection = project(lens, world)
    return {
      id: g.id,
      authored: g.at,
      world,
      projection,
      drawing: drawingPoint(projection.point, width, height),
    }
  })
  const lookup = new Map(points.map((q) => [q.id, q]))
  const get = (id: string) => {
    const q = lookup.get(id)
    if (!q) throw Error('Missing point ' + id)
    return q
  }
  for (const pin of p.pins) get(pin.point)
  function hand(g: NonNullable<Perspective['grip']>) {
    const wrist = get(g.wrist).world,
      palm = get(g.palm).world
    const rim = (name: string) => {
      const e = ellipses.find((e) => e.id === name)
      if (!e) throw Error('Missing dial ellipse ' + name)
      return e
    }
    const near = rim(g.near),
      far = rim(g.far)
    const axis = unit(g.across),
      inward = unit(g.inward)
    const alignment = dot(inward, unit(diff(near.center, palm)))
    if (alignment <= 0) warnings.add('Reversed grip direction')
    if (depth(near.center) >= depth(far.center)) warnings.add('Dial faces reversed or edge-on')
    const facing = translate(palm, inward, g.width * 0.64)
    edge('inward', palm, facing)
    const ends = [translate(wrist, axis, -g.width / 2), translate(wrist, axis, g.width / 2)] as const
    edge('width', ...ends)
    const left = get(g.edges[0]),
      right = get(g.edges[1])
    const actual = Math.hypot(...diff(left.world, right.world))
    if (Math.abs(actual / g.width - 1) > 0.15) warnings.add('Inconsistent palm scale')
    const measure = (a: V3, b: V3) => {
      if (Math.min(depth(a), depth(b)) <= lens.near) {
        warnings.add('Hand reference reaches near plane')
        return null
      }
      const [x, y] = project(lens, a).point,
        [u, v] = project(lens, b).point
      return Math.hypot(x - u, y - v)
    }
    if (g.knuckles.length !== g.tips.length) throw Error('Pair every knuckle with a fingertip')
    // Intersect each viewing ray with the actual front disk. Comparing the
    // center depth alone misclassifies points beside the rim in oblique shots.
    const face = p.ellipses.find((e) => e.id === g.near)!
    function occluded(target: V3) {
      const normal = cross(face.u, face.v),
        ray = diff(target, lens.position)
      const t = dot(diff(face.center, lens.position), normal) / dot(ray, normal)
      if (!(t > 0 && t < 1 && depth(target) * t > lens.near)) return false
      const offset = diff(translate(lens.position, ray, t), face.center)
      const u = dot(cross(offset, face.v), normal) / dot(normal, normal)
      const v = dot(cross(face.u, offset), normal) / dot(normal, normal)
      return u * u + v * v <= 1
    }
    const fingers = g.tips.map((name, i) => {
      const a = get(g.knuckles[i]!),
        b = get(name)
      edge('finger', a.world, b.world)
      return { knuckle: a.id, tip: name, behind: occluded(b.world) }
    })
    const thumb = get(g.thumb)
    edge('thumb', palm, thumb.world)
    return {
      alignment,
      referenceWidth: measure(...ends),
      palmWidth: measure(left.world, right.world),
      physicalWidth: actual,
      thumbBehind: occluded(thumb.world),
      thumb: thumb.projection,
      fingers,
    }
  }
  const grip = p.grip ? hand(p.grip) : undefined
  return {
    id,
    lens,
    width,
    height,
    directions,
    lines,
    points,
    ellipses,
    grip,
    warnings: [...warnings],
    order,
    hide,
  }
}
