// Constructions on an existing drawing. Work in the plane's coordinates first:
// equal steps on the page are almost never equal steps on the object.
import {
  type V,
  type P,
  type Camera,
  X,
  Y,
  add,
  sub,
  mul,
  dot,
  cross,
  norm,
  length,
  det,
  lerp2,
  distance2,
  sample,
  rad,
  tau,
} from './space'

export type Quad = [P, P, P, P]
export type Line = [P, P]
const h = ([x, y]: P): V => [x, y, 1]
const finite = ([x, y, w]: V): P => {
  if (Math.abs(w) < 1e-10) throw Error('Construction falls on the vanishing line')
  const p: P = [x / w, y / w]
  if (!p.every(Number.isFinite)) throw Error('Non-finite projective construction')
  return p
}
export function intersection(a: Line, b: Line) {
  const v = cross(cross(h(a[0]), h(a[1])), cross(h(b[0]), h(b[1])))
  const n = Math.hypot(v[0], v[1])
  if (length(v) < 1e-12) throw Error('Lines must be distinct and nonzero')
  if (Math.abs(v[2]) < 1e-10) return { kind: 'parallel' as const, direction: [v[0] / n, v[1] / n] as P }
  return { kind: 'finite' as const, point: finite(v) }
}
function inverse([a, b, c]: [V, V, V]): [V, V, V] {
  const u = cross(b, c),
    v = cross(c, a),
    w = cross(a, b),
    d = dot(a, u)
  if (Math.abs(d) < 1e-14) throw Error('Singular plane')
  return [
    [u[0] / d, v[0] / d, w[0] / d],
    [u[1] / d, v[1] / d, w[1] / d],
    [u[2] / d, v[2] / d, w[2] / d],
  ]
}
const apply = (rows: [V, V, V], p: P) => finite(rows.map((r) => dot(r, h(p))) as V)
/** Order: (0,0), (1,0), (1,1), (0,1). Either winding works. */
export function planeMap(q: Quad) {
  const sign = Math.sign(det(q[0], q[1], q[2]))
  if (q.some((a, i) => sign * det(a, q[(i + 1) % 4]!, q[(i + 2) % 4]!) <= 1e-12))
    throw Error('Use four convex corners in perimeter order')
  const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = q
  const a = x1 - x2,
    b = x3 - x2,
    c = x0 - x1 + x2 - x3,
    d = y1 - y2,
    e = y3 - y2,
    f = y0 - y1 + y2 - y3
  const g = (c * e - b * f) / (a * e - b * d),
    k = (a * f - c * d) / (a * e - b * d)
  const rows: [V, V, V] = [
    [x1 - x0 + x1 * g, x3 - x0 + x3 * k, x0],
    [y1 - y0 + y1 * g, y3 - y0 + y3 * k, y0],
    [g, k, 1],
  ]
  const inv = inverse(rows)
  function map(p: P) {
    if (dot(rows[2], h(p)) <= 1e-9) throw Error('Repeated rectangle passes the vanishing line')
    return apply(rows, p)
  }
  const fromPage = (p: P) => apply(inv, p)
  const reflect = (p: P, axis: 'u' | 'v', seam = 0): P => {
    const [u, v] = fromPage(p)
    return map(axis === 'u' ? [2 * seam - u, v] : [u, 2 * seam - v])
  }
  return {
    map,
    fromPage,
    reflect,
    rows,
    inv,
    center: map([0.5, 0.5]),
    u: intersection([q[0], q[1]], [q[3], q[2]]),
    v: intersection([q[0], q[3]], [q[1], q[2]]),
  }
}
export function divideRectangle(q: Quad, cols = 3, rows = 2, repeat = 1) {
  if ([cols, rows, repeat].some((n) => !Number.isInteger(n) || n < 1 || n > 128) || cols * repeat > 512)
    throw Error('Invalid subdivision count')
  const f = planeMap(q),
    { map } = f
  const across = sample(cols * repeat, (t) => [map([t * repeat, 0]), map([t * repeat, 1])] as Line)
  const up = sample(rows, (t) => [map([0, t]), map([repeat, t])] as Line)
  return {
    across,
    up,
    center: f.center,
    vanishing: [f.u, f.v],
    diagonal: intersection([q[0], q[2]], [q[1], q[3]]),
  }
}
/** Brewer's off-page construction. A near upright, two right rays sampled
 * on one vertical and one left bottom ray. Close the equal-height rectangle
 * on the left by matching the right base level. Never extend a line to a VP. */
export function brewer(front: Line, right: Line, leftBase: P, count = 6) {
  if (!Number.isInteger(count) || count < 1 || count > 200) throw Error('Invalid grid count')
  const [a, b] = front,
    [c, d] = right
  const epsilon = 1e-8
  if (
    Math.abs(a[0] - b[0]) + Math.abs(c[0] - d[0]) > epsilon ||
    Math.abs(a[0] - c[0]) < epsilon ||
    Math.abs(b[1] - a[1]) < epsilon ||
    Math.abs(leftBase[1] - a[1]) < epsilon ||
    Math.abs(leftBase[0] - a[0]) < epsilon
  )
    throw Error('Use distinct uprights and a sloping left ray')
  const ratio = (d[1] - c[1]) / (b[1] - a[1])
  if (ratio <= 0 || Math.abs(1 - ratio) < epsilon)
    throw Error('Two right rays must converge without crossing on the uprights')
  const l = lerp2(a, leftBase, (c[1] - a[1]) / (leftBase[1] - a[1]))
  if ((l[0] - a[0]) * (c[0] - a[0]) >= 0) throw Error('Place the new upright on the opposite side')
  const left: Line = [l, [l[0], d[1]]]
  const rays = sample(count, (t) => [lerp2(...left, t), lerp2(a, b, t), lerp2(c, d, t)] as [P, P, P])
  const horizon = (c[1] - ratio * a[1]) / (1 - ratio)
  return { rays, left, right, front, horizon, ratio }
}
/** Calibrate from two orthogonal vanishing directions. Principal point
 * must be supplied for a shifted crop. No guess when focal length is unobservable. */
export function matchUnderlay(x: [Line, Line], z: [Line, Line], principal: P = [0, 0]) {
  const u = intersection(...x),
    v = intersection(...z)
  if (u.kind !== 'finite' || v.kind !== 'finite')
    throw Error('Choose two finite orthogonal vanishing families')
  const [px, py] = principal,
    [ax, ay] = u.point,
    [bx, by] = v.point
  const f2 = -((ax - px) * (bx - px) + (ay - py) * (by - py))
  if (f2 < 1e-10)
    throw Error('Vanishing points do not support perpendicular directions for this principal point')
  const f = Math.sqrt(f2)
  const rx = norm([ax - px, ay - py, -f]),
    rz = norm([bx - px, by - py, -f])
  let up = norm(cross(rz, rx))
  if (up[1] < 0) up = mul(up, -1)
  const roll = Math.atan2(-up[0], up[1]) / rad
  // Orient X toward screen right along the horizon, with an upright Y.
  // Undirected lines cannot distinguish a simultaneous sign flip of X and Z.
  const right = dot(rx, [up[1], -up[0], 0]) < 0 ? mul(rx, -1) : rx
  const forward = cross(right, up)
  const azimuth = Math.atan2(right[2], forward[2]) / rad
  const view = {
    azimuth,
    elevation: Math.asin(up[2]) / rad,
    roll,
    shift: principal,
    fov: (2 * Math.atan(1 / f)) / rad,
  }
  return {
    vanishing: [u.point, v.point],
    horizon: [u.point, v.point] as Line,
    principal,
    focal: f,
    ...view,
    alternateAzimuth: azimuth + (azimuth <= 0 ? 180 : -180),
    view,
  }
}
/** Exact conic of an inscribed circle. The center of the image ellipse and
 * the projected center of the wheel are different in a perspective drawing. */
export function ellipseInSquare(q: Quad) {
  const { inv, map, center: hub } = planeMap(q)
  const a = sub(mul(inv[0], 2), inv[2]),
    b = sub(mul(inv[1], 2), inv[2]),
    c = inv[2]
  const coefficient = (i: number, j: number) => a[i]! * a[j]! + b[i]! * b[j]! - c[i]! * c[j]!
  const A = coefficient(0, 0),
    B = coefficient(0, 1),
    C = coefficient(1, 1),
    D = coefficient(0, 2),
    E = coefficient(1, 2),
    F = coefficient(2, 2)
  const d = A * C - B * B
  if (!(d > 0 && A > 0)) throw Error('Circle is not a bounded ellipse')
  const x = (B * E - C * D) / d,
    y = (B * D - A * E) / d
  const k = -(F + D * x + E * y),
    hi = (A + C + Math.hypot(A - C, 2 * B)) / 2,
    lo = d / hi
  const minor = Math.sqrt(k / hi),
    major = Math.sqrt(k / lo),
    theta = Math.atan2(2 * B, A - C) / 2
  const point = (a: number, r: number): P => [x + Math.cos(a) * r, y + Math.sin(a) * r]
  const axis = (a: number, r: number): Line => [point(a, -r), point(a, r)]
  const angle = (theta + Math.PI / 2) / rad
  const center: P = [x, y]
  const touch = [map([0, 0.5]), map([0.5, 0]), map([1, 0.5]), map([0.5, 1])]
  const at = (t: number) => map([0.5 + 0.5 * Math.cos(t * tau), 0.5 + 0.5 * Math.sin(t * tau)])
  return {
    center,
    hub,
    major,
    minor,
    angle,
    minorAxis: axis(theta, minor),
    majorAxis: axis(theta + Math.PI / 2, major),
    degree: Math.asin(Math.min(1, minor / major)) / rad,
    touch,
    at,
    offset: distance2(center, hub),
  }
}
export function planeSquare(cam: Camera, a: P, b: P, origin: V, normal: V = Y, sign: 1 | -1 = 1): Quad {
  const w = cam.planePoint(a, origin, normal),
    end = cam.planePoint(b, origin, normal)
  const side = mul(cross(norm(normal), sub(end, w)), sign)
  if (length(side) < 1e-8) throw Error('Square needs an edge')
  return [a, b, cam.plot(add(end, side)), cam.plot(add(w, side))]
}
export function transferHeight(cam: Camera, base: P, top: P, to: P, ground: V = [0, 0, 0], up: V = Y) {
  const start = cam.planePoint(base, ground, up),
    end = cam.planePoint(to, ground, up),
    n = norm(up)
  const normal = cross(n, cross(sub(cam.eye, start), n))
  const height = dot(
    sub(cam.planePoint(top, start, cam.ortho ? cross(n, cross(cam.toward, n)) : normal), start),
    n,
  )
  if (distance2(cam.plot(add(start, n, height)), top) > 1e-4)
    throw Error('Reference top is not on the vertical through its base')
  return { height, point: cam.plot(add(end, n, height)) }
}
/** The distance points of the horizontal diagonals are only finite if
 * the corresponding runs have some component in viewing depth. */
export function station(cam: Camera, u: V = X, v: V = [0, 0, 1]) {
  const a = norm(u),
    b = norm(v)
  if (Math.abs(dot(a, b)) > 1e-7) throw Error('Use perpendicular grid directions')
  const axis = [cam.vp(a), cam.vp(b)],
    diagonals = [cam.vp(add(a, b)), cam.vp(sub(a, b))]
  return {
    eye: cam.eye,
    principal: cam.view.shift,
    focal: cam.ortho || cam.curved ? null : cam.lens.focal,
    axes: axis,
    diagonals,
    vertical: cam.vp(cross(b, a)),
    cone: cam.ortho ? null : cam.view.fov,
  }
}
