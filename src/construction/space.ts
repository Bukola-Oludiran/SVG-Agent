// Drawing space is right-handed. X right, Y up, Z toward the viewer at zero yaw.
// Convert to the film camera's coordinates at this one boundary.
import { z } from 'zod'
import { cameraAxes, focalFromFov, project, unproject, type Lens, type V3 } from '../film/projection'
import { dot, vanishing } from '../illustration/perspective'
import { translate as add, diff as sub, rad } from '../spatial/geometry'
import type { Point as P } from '../illustration/art'

export type V = V3
export type { P }
export { add, sub, rad, dot }
export const X: V = [1, 0, 0],
  Y: V = [0, 1, 0],
  Z: V = [0, 0, 1],
  O: V = [0, 0, 0]
export const tau = Math.PI * 2
export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x))
export const length = (v: V) => Math.hypot(...v)
export const dist = (a: V, b: V) => length(sub(a, b))
export const mul = ([x, y, z]: V, t: number): V => [x * t, y * t, z * t]
export const mix = (a: V, b: V, t = 0.5): V => add(a, sub(b, a), t)
export const cross = ([x, y, z]: V, [i, j, k]: V): V => [y * k - z * j, z * i - x * k, x * j - y * i]
export function norm(v: V): V {
  const d = length(v)
  if (!Number.isFinite(d) || d < 1e-9)
    throw Error('A direction needs two distinct points or a nonzero vector')
  return mul(v, 1 / d)
}
export function perpendicular(axis: V, prefer: V = Y) {
  const n = norm(axis)
  let q = sub(prefer, mul(n, dot(prefer, n)))
  if (length(q) < 1e-6) {
    const a = Math.abs(n[0]) < 0.8 ? X : Z
    q = sub(a, mul(n, dot(a, n)))
  }
  return norm(q)
}
export const turn = (v: V, axis: V, degrees: number): V => {
  const n = norm(axis),
    a = degrees * rad,
    c = Math.cos(a)
  return add(add(mul(v, c), cross(n, v), Math.sin(a)), n, (1 - c) * dot(n, v))
}
export const hinge = (p: V, origin: V, axis: V, degrees: number): V =>
  add(origin, turn(sub(p, origin), axis, degrees))
export const mirror = (p: V, origin: V, normal: V): V => {
  const n = norm(normal)
  return add(p, n, -2 * dot(sub(p, origin), n))
}
export const rotate = (p: V, [yaw, pitch, roll]: V): V => turn(turn(turn(p, Z, roll), X, pitch), Y, yaw)
export const range = <T>(n: number, f: (i: number) => T): T[] => Array.from({ length: n }, (_, i) => f(i))
export const sample = <T>(n: number, f: (t: number) => T): T[] => range(n + 1, (i) => f(i / n))
export const close = <T>(ps: T[]): T[] => [...ps, ps[0]!]
export const lerp = (x: number, y: number, t: number) => x + (y - x) * t
export const lerp2 = ([x, y]: P, [u, v]: P, t: number): P => [lerp(x, u, t), lerp(y, v, t)]
export const distance2 = ([x, y]: P, [u, v]: P) => Math.hypot(x - u, y - v)
export const det = ([x, y]: P, [a, b]: P, [c, d]: P) => (a - x) * (d - y) - (b - y) * (c - x)
export const mean = (points: V[]): V =>
  mul(
    points.reduce((a, b) => add(a, b), O),
    1 / points.length,
  )
export const cubic = (a: V, b: V, c: V, d: V, t: number): V => {
  const m = mix(b, c, t)
  return mix(mix(mix(a, b, t), m, t), mix(m, mix(c, d, t), t), t)
}
// Interpolating strokes pass through every anatomical / mechanical landmark.
export function spline(ps: V[], steps = 6, closed = false, tension = 1): V[] {
  if (ps.length < 3) return ps
  const n = ps.length,
    get = (i: number) => ps[closed ? (i + n) % n : clamp(i, 0, n - 1)]!
  const out: V[] = []
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const a = get(i),
      d = get(i + 1)
    const b = add(a, sub(d, get(i - 1)), tension / 6),
      c = add(d, sub(a, get(i + 2)), tension / 6)
    for (let j = 0; j < steps; j++) out.push(cubic(a, b, c, d, j / steps))
  }
  return [...out, closed ? ps[0]! : ps[n - 1]!]
}
export function frame(at: V = O, angles: V = O, scale = 1) {
  const x = mul(rotate(X, angles), scale),
    y = mul(rotate(Y, angles), scale),
    z = mul(rotate(Z, angles), scale)
  const vector = ([a, b, c]: V) => add(add(mul(x, a), y, b), z, c)
  return { at, scale, vector, point: (v: V) => add(at, vector(v)) }
}
export type Frame = ReturnType<typeof frame>
const flip = ([x, y, z]: V): V => [x, -y, -z]
export const num = z.number().finite().min(-10000).max(10000)
export const positive = num.min(0.0001)
export const angles = z.tuple([num, num, num])
export const vec = angles
export const xy = z.tuple([num, num])
const itemId = z.string().regex(/^[a-z][a-z0-9-]{0,31}$/)
const pinName = z.string().min(1).max(100)
export const mountSchema = z
  .object({ item: itemId, pin: pinName, toward: pinName.optional(), reference: vec.default([0, 0, 1]) })
  .strict()
export const placement = {
  id: itemId,
  mount: mountSchema.optional(),
  at: vec.default([0, 0, 0]),
  rotate: angles.default([0, 0, 0]),
  scale: positive.max(100).default(1),
}
export const viewSchema = z
  .object({
    projection: z.enum(['perspective', 'orthographic', 'curvilinear']).default('perspective'),
    target: vec.default([0, 0, 0]),
    azimuth: num.default(28),
    elevation: num.min(-90).max(90).default(14),
    roll: num.default(0),
    distance: positive.min(0.1).default(12),
    fov: num.min(2).max(160).default(40),
    span: positive.default(9),
    shift: xy.default([0, 0]),
  })
  .strict()
export type View = z.infer<typeof viewSchema>
export type Pixel = { p: P; depth: number; q: number }
export function camera(input: z.input<typeof viewSchema> = {}) {
  const view = viewSchema.parse(input)
  const { projection, azimuth, elevation, distance, roll, shift, target, fov, span } = view
  const ortho = projection === 'orthographic',
    curved = projection === 'curvilinear'
  const toward = rotate(Z, [azimuth, -elevation, 0]),
    eye = add(target, toward, distance)
  const lens: Lens = {
    position: flip(eye),
    yaw: -azimuth,
    pitch: elevation,
    roll,
    principal: [shift[0], -shift[1]],
    focal: focalFromFov(2, fov),
    near: Math.max(1e-6, distance * 1e-5),
  }
  const axes = cameraAxes(lens),
    right = flip(axes.right),
    up = mul(flip(axes.down), -1)
  const toEye = (p: V) => (ortho ? toward : sub(eye, p))
  const depth = (p: V) => dot(sub(eye, p), toward)
  const projectPoint = (p: V): Pixel => {
    if (ortho) {
      const d = sub(p, target),
        z = depth(p)
      return {
        p: [shift[0] + (2 * dot(d, right)) / span, shift[1] + (2 * dot(d, up)) / span],
        depth: z,
        q: -z,
      }
    }
    const {
      point: [x, y],
      depth: z,
    } = project(lens, flip(p))
    if (!curved) return { p: [x, -y], depth: z, q: 1 / z }
    // Equidistant fisheye restricted to the front hemisphere. Straight lines
    // through the optical center stay straight, off-axis parallels bow.
    const dx = x - shift[0],
      dy = -y - shift[1],
      r = Math.hypot(dx, dy)
    const k = r < 1e-10 ? 2 / (fov * rad * lens.focal) : Math.atan(r / lens.focal) / ((r * fov * rad) / 2)
    return { p: [shift[0] + dx * k, shift[1] + dy * k], depth: z, q: 1 / z }
  }
  const atDepth = ([x, y]: P, z: number): V => {
    const dx = x - shift[0],
      dy = y - shift[1]
    if (ortho) return add(add(add(eye, toward, -z), right, (dx * span) / 2), up, (dy * span) / 2)
    let k = 1
    if (curved) {
      const r = Math.hypot(dx, dy),
        a = (r * fov * rad) / 2
      if (a >= Math.PI / 2) throw Error('Ray leaves the forward hemisphere')
      k = r < 1e-10 ? 0 : (lens.focal * Math.tan(a)) / r
    }
    return flip(unproject(lens, [shift[0] + dx * k, -shift[1] - dy * k], z))
  }
  const planePoint = (p: P, origin: V, normal: V): V => {
    const d = ortho ? mul(toward, -1) : sub(atDepth(p, 1), eye)
    const start = ortho ? atDepth(p, 0) : eye,
      n = norm(normal)
    const m = dot(n, d)
    if (Math.abs(m) < 1e-9) throw Error('Ray parallel to plane')
    const result = add(start, d, dot(n, sub(origin, start)) / m)
    if (!ortho && depth(result) <= lens.near) throw Error('Plane intersection behind camera')
    return result
  }
  function vp(v: V) {
    if (ortho) {
      const x = dot(v, right),
        y = dot(v, up),
        r = Math.hypot(x, y)
      return r < 1e-9
        ? { kind: 'end-on' as const }
        : { kind: 'parallel' as const, direction: [x / r, y / r] as P }
    }
    const data = vanishing(lens, flip(v))
    if (data.kind === 'parallel')
      return curved
        ? { kind: 'rim' as const, direction: [data.direction[0], -data.direction[1]] as P }
        : { ...data, direction: [data.direction[0], -data.direction[1]] as P }
    return {
      kind: 'finite' as const,
      point: curved
        ? projectPoint(add(eye, norm(v), dot(v, toward) < 0 ? distance * 100 : -distance * 100)).p
        : ([data.point[0], -data.point[1]] as P),
    }
  }
  return {
    view,
    lens,
    eye,
    right,
    up,
    toward,
    depth,
    toEye,
    ortho,
    curved,
    vp,
    project: projectPoint,
    atDepth,
    planePoint,
    plot: (v: V) => projectPoint(v).p,
  }
}
export type Camera = ReturnType<typeof camera>
