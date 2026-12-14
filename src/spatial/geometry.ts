import type { Point } from '../motion/spaces'
import { project, type Lens, type V3 } from '../film/projection'
import { solveTwoBone } from '../motion/ik'
export const rad = Math.PI / 180
export const translate = (p: V3, d: V3, s = 1): V3 => [
  p[0] + d[0] * s,
  p[1] + d[1] * s,
  p[2] + d[2] * s,
]
export const diff = (p: V3, q: V3): V3 => [
  p[0] - q[0],
  p[1] - q[1],
  p[2] - q[2],
]
export const minus = (p: Point, q: Point): Point => [p[0] - q[0], p[1] - q[1]]
export const sum = (p: Point, q: Point): Point => [p[0] + q[0], p[1] + q[1]]
export const angle = ([x, y]: Point) => Math.atan2(y, x) / rad
export function rotate([x, y]: Point, degrees: number, scale = 1): Point {
  const a = degrees * rad
  return [
    (x * Math.cos(a) - y * Math.sin(a)) * scale,
    (x * Math.sin(a) + y * Math.cos(a)) * scale,
  ]
}
export function orient([x, y, z]: V3, yaw: number, roll: number): V3 {
  const c = Math.cos(yaw * rad),
    s = Math.sin(yaw * rad)
  return [...rotate([c * x + s * z, y], roll), -s * x + c * z]
}
export type Placement = {
  point: Point
  sx: number
  sy: number
  rotation: number
  order: number
}
export function card(lens: Lens, world: V3, size = 1, roll = 0): Placement {
  const { point, depth, scale } = project(lens, world)
  return {
    point,
    sx: scale * size,
    sy: scale * size,
    rotation: roll - lens.roll,
    order: -depth,
  }
}
export function onCard(c: Placement, local: Point): Point {
  return sum(c.point, rotate([local[0] * c.sx, local[1] * c.sy], c.rotation))
}

// A rigid SVG face can meet two independently projected handles exactly.
// The line between them determines width, orientation and translation.
// Thickness sections use the same construction at successively greater Z.
export function propFace(
  lens: Lens,
  center: V3,
  yaw: number,
  roll: number,
  handles: Point[],
  offset = 0,
) {
  const world = (p: Point) =>
    translate(center, orient([p[0], p[1], offset], yaw, roll))
  const left = handles[0]!
  const right = handles[1] ?? sum(left, [1, 0])
  const a = project(lens, world(left)),
    b = project(lens, world(right))
  const basis = minus(right, left),
    v = minus(b.point, a.point)
  const x = Math.hypot(...v) / Math.hypot(...basis)
  if (!(x > 1e-5)) throw Error('Prop viewed edge on')
  const y = (a.scale + b.scale) / 2
  // For a diagonal pair, use uniform scaling. For vertical pairs, the
  // height follows the anchors and yaw controls the horizontal extent.
  const upright = Math.abs(basis[0]) < 1e-8
  const sx = upright ? y * Math.cos(yaw * rad) : x,
    sy = !upright && Math.abs(basis[1]) < 1e-8 ? y : x
  const rotation = angle(v) - angle(basis)
  const point = minus(a.point, rotate([left[0] * sx, left[1] * sy], rotation))
  return { point, rotation, sx, sy, order: -project(lens, world([0, 0])).depth }
}

// Solve in the plane spanned by the 3D reach and the actor's screen-side
// bend vector. Both bones keep their physical length through a depth change.
export function solveSpatialChain(
  root: V3,
  target: V3,
  lengths: Point,
  bend: 1 | -1,
  limits?: Point,
) {
  const delta = diff(target, root),
    d = Math.hypot(...delta)
  const axis: V3 = d > 1e-9 ? (delta.map((v) => v / d) as V3) : [0, 1, 0]
  const s = Math.hypot(axis[0], axis[1])
  const side: V3 = s > 1e-8 ? [-axis[1] / s, axis[0] / s, 0] : [-1, 0, 0]
  const [a, b] = lengths
  const result = solveTwoBone(
    { root: [0, 0], joint: [a, 0], tip: [a + b, 0], bend, lowerLimits: limits },
    [d, 0],
  )
  const world = ([x, y]: Point) => translate(translate(root, axis, x), side, y)
  const tip = world(result.tip)
  return {
    joint: world(result.joint),
    tip,
    error: Math.hypot(...diff(target, tip)),
  }
}
export function segment(
  start: Point,
  end: Point,
  restLength: number,
  scale: number,
  order: number,
): Placement {
  const v = minus(end, start)
  const sy = Math.hypot(...v) / restLength
  if (sy < 1e-5) throw Error('End-on segment needs a replacement drawing')
  return { point: start, sx: scale, sy, rotation: angle(v) - 90, order }
}
