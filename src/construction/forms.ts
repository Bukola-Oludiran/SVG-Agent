import { type Part, type Surface, type Pen, type Layer } from './board'
import {
  type V,
  type P,
  X,
  Y,
  Z,
  O,
  add,
  sub,
  mul,
  mix,
  norm,
  dot,
  cross,
  perpendicular,
  dist,
  length,
  sample,
  range,
  tau,
  turn,
  clamp,
  rad,
  close,
  spline,
  rotate,
} from './space'
export const signPow = (x: number, n: number) => Math.sign(x) * Math.pow(Math.abs(x), n)
export function oval3(c: V, u: V, v: V, t: number, power = 1): V {
  return add(add(c, u, signPow(Math.cos(t * tau), power)), v, signPow(Math.sin(t * tau), power))
}
export function ring(c: V, u: V, v: V, n = 32, power = 1) {
  return range(n, (i) => oval3(c, u, v, i / n, power))
}
export function planeAxes(n: V, hint: V = X) {
  const x = perpendicular(n, hint)
  return [x, norm(cross(n, x))] as const
}
export function box(p: Part, id: string, c: V, [w, h, d]: V, o: Surface = {}, angles: V = O) {
  const vs = range(8, (i) =>
    add(c, rotate([i & 1 ? w / 2 : -w / 2, i & 2 ? h / 2 : -h / 2, i & 4 ? d / 2 : -d / 2], angles)),
  )
  p.mesh(
    id,
    vs,
    [
      [0, 2, 3, 1],
      [4, 5, 7, 6],
      [0, 1, 5, 4],
      [2, 6, 7, 3],
      [0, 4, 6, 2],
      [1, 3, 7, 5],
    ],
    { crease: 40, smooth: false, ...o },
  )
  for (const i of [0, 1, 2, 3, 4, 5, 6, 7])
    for (const j of [1, 2, 4]) if (!(i & j)) p.guide(id + '-box', [vs[i]!, vs[i + j]!], 'forms', 'under')
  return vs
}
export function ellipsoid(
  p: Part,
  id: string,
  c: V,
  r: V,
  o: Surface = {},
  angles: V = O,
  n = 24,
  power = 1,
) {
  const [a, b, d] = r
  const at = (s: number, t: number) => {
    const h = (clamp(s, 0.00005, 0.99995) - 0.5) * Math.PI,
      l = signPow(Math.cos(h), power)
    return add(
      c,
      rotate(
        [
          a * l * signPow(Math.cos(t * tau), power),
          b * signPow(Math.sin(h), power),
          d * l * signPow(Math.sin(t * tau), power),
        ],
        angles,
      ),
    )
  }
  const skin = sample(Math.max(6, Math.ceil(n / 2)), (s) => range(n, (j) => at(s, j / n)))
  p.skin(id, skin, o)
  return at
}
export function mass(
  p: Part,
  id: string,
  c: V,
  r: V,
  angles: V = O,
  layer: Layer = 'forms',
  pen: Pen = 'under',
) {
  if (!p.want(layer)) return
  const axes = [mul(X, r[0]), mul(Y, r[1]), mul(Z, r[2])].map((v) => rotate(v, angles))
  for (let i = 0; i < 3; i++)
    p.guide(id + '-wrap', close(ring(c, axes[i]!, axes[(i + 1) % 3]!, 36)), layer, pen)
}
export function rod(p: Part, id: string, a: V, b: V, r: number, end = r, o: Surface = {}, n = 16) {
  const [u, v] = planeAxes(sub(b, a))
  const sections = [ring(a, mul(u, r), mul(v, r), n), ring(b, mul(u, end), mul(v, end), n)]
  p.skin(
    id,
    p.want('values') && p.board.options.light.mode === 'model'
      ? [0, 0.04, 0.14, 0.35, 0.65, 0.86, 0.96, 1].map((t) =>
          sections[0]!.map((q, i) => mix(q, sections[1]![i]!, t)),
        )
      : sections,
    { crease: 50, ...o },
  )
  for (const points of sections) p.guide(id + '-section', close(points))
  p.guide(id + '-axis', [a, b], 'landmarks', 'bone')
}
export type Station = [number, number, number, number?, number?]
/** A local cylinder has an anatomical axis and an independently turning
 * broad side. Offsets move the two bulges out of symmetry. */
export function spindle(
  p: Part,
  id: string,
  a: V,
  b: V,
  stations: Station[],
  hint: V = X,
  twist = 0,
  o: Surface = {},
  n = 16,
) {
  const axis = norm(sub(b, a)),
    first = perpendicular(axis, hint)
  const basis = (t: number) => {
    const x = turn(first, axis, t * twist)
    return [x, cross(axis, x)] as const
  }
  const rings = stations.map(([t, w, d, dx = 0, dy = 0]) => {
    const [x, y] = basis(t)
    return ring(add(add(mix(a, b, t), x, dx), y, dy), mul(x, w), mul(y, d), n)
  })
  p.skin(id, rings, o)
  return rings
}
/** Rotation-minimizing frames carry any section along a spatial curve. */
export function sweep(
  p: Part,
  id: string,
  ps: V[],
  radii: (t: number) => P,
  o: Surface = {},
  hint: V = Y,
  n = 12,
  twist = 0,
) {
  let last = perpendicular(sub(ps[1]!, ps[0]!), hint)
  const frames = ps.map((pt, i) => {
    const t = i / (ps.length - 1)
    const tangent = norm(sub(ps[Math.min(ps.length - 1, i + 1)]!, ps[Math.max(0, i - 1)]!))
    last = perpendicular(tangent, last)
    const u = turn(last, tangent, twist * t),
      v = cross(tangent, u)
    const [a, b] = radii(t)
    return ring(pt, mul(u, a), mul(v, b), n)
  })
  p.skin(id, frames, o)
  return frames
}
/** A circular fillet tangent to both runs. Reject a radius that can't fit. */
export function fillet(a: V, b: V, c: V, r: number, steps = 16) {
  const u = norm(sub(a, b)),
    v = norm(sub(c, b)),
    angle = Math.acos(clamp(dot(u, v), -1, 1))
  if (angle < 1e-6 || angle > Math.PI - 1e-6 || r <= 0)
    throw Error('Fillet needs a positive radius and a corner')
  const offset = r / Math.tan(angle / 2)
  if (offset > Math.min(dist(a, b), dist(b, c)) + 1e-9) throw Error('Fillet does not fit on these edges')
  const center = add(b, norm(add(u, v)), r / Math.sin(angle / 2))
  const start = add(b, u, offset),
    end = add(b, v, offset)
  const x = sub(start, center),
    axis = cross(x, sub(end, center))
  const points = sample(steps, (t) => add(center, turn(x, axis, (t * (Math.PI - angle)) / rad)))
  return { center, start, end, points, radius: r }
}
export function roundCorners(ps: V[], r: number, closed = false, steps = 6): V[] {
  const n = ps.length,
    out: V[] = []
  for (let i = 0; i < n; i++) {
    const b = ps[i]!
    if (!closed && (i === 0 || i === n - 1)) {
      out.push(b)
      continue
    }
    const a = ps[(i + n - 1) % n]!,
      c = ps[(i + 1) % n]!
    const angle = Math.acos(clamp(dot(norm(sub(a, b)), norm(sub(c, b))), -1, 1))
    if (length(cross(sub(a, b), sub(c, b))) < 1e-7) {
      out.push(b)
      continue
    }
    out.push(
      ...fillet(a, b, c, Math.min(r, 0.49 * Math.min(dist(a, b), dist(b, c)) * Math.tan(angle / 2)), steps)
        .points,
    )
  }
  return out
}
export function ribbon(p: Part, id: string, ps: V[], r: number, color: string, o: Surface = {}) {
  const line = spline(ps, 4)
  return sweep(
    p,
    id,
    line,
    (t) => [r * (0.04 + 0.96 * Math.sin(t * Math.PI)), r * 0.5],
    { color, ...o },
    Z,
    8,
  )
}
