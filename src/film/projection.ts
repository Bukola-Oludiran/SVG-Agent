import { z } from 'zod'
import type { Point } from '../motion/spaces'

const finite = z.number().finite()
export const point3Schema = z.tuple([finite, finite, finite])
export type V3 = z.infer<typeof point3Schema>
export const lensSchema = z
  .object({
    position: point3Schema,
    yaw: finite,
    pitch: finite,
    roll: finite,
    focal: finite.positive(),
    principal: z.tuple([finite, finite]),
    near: finite.positive(),
  })
  .strict()
export type Lens = z.infer<typeof lensSchema>

const rad = Math.PI / 180
function positive(x: number) {
  if (!Number.isFinite(x) || x <= 0)
    throw Error('Expected a positive finite dimension')
  return x
}

export function focalFromFov(width: number, degrees: number) {
  if (!(degrees > 0 && degrees < 180))
    throw Error('Horizontal field of view must be between 0 and 180 degrees')
  return positive(positive(width) / 2 / Math.tan((degrees * rad) / 2))
}
export function fovFromFocal(width: number, focal: number) {
  return (2 * Math.atan2(positive(width) / 2, positive(focal))) / rad
}

// X right, Y down, Z away. Each rotation uses the current camera axes.
// Positive yaw looks right, pitch looks down and roll tilts the camera clockwise.
export function cameraAxes(lens: Lens): { right: V3; down: V3; forward: V3 } {
  const y = (lens.yaw % 360) * rad
  const p = (lens.pitch % 360) * rad
  const r = (lens.roll % 360) * rad
  const cy = Math.cos(y),
    sy = Math.sin(y)
  const cp = Math.cos(p),
    sp = Math.sin(p)
  const cr = Math.cos(r),
    sr = Math.sin(r)
  return {
    right: [cy * cr - sy * sp * sr, cp * sr, -sy * cr - cy * sp * sr],
    down: [-cy * sr - sy * sp * cr, cp * cr, sy * sr - cy * sp * cr],
    forward: [sy * cp, sp, cy * cp],
  }
}

function magnification(lens: Lens, depth: number) {
  if (!Number.isFinite(depth) || depth <= positive(lens.near))
    throw Error('Point is on or behind the camera near plane')
  return positive(positive(lens.focal) / depth)
}

/** Offscreen points in front of the near plane are valid. Depth is axial, not radial. */
export function project(lens: Lens, world: V3) {
  const { right, down, forward } = cameraAxes(lens)
  const dx = world[0] - lens.position[0],
    dy = world[1] - lens.position[1],
    dz = world[2] - lens.position[2]
  const along = ([x, y, z]: V3) => dx * x + dy * y + dz * z
  const depth = along(forward)
  const scale = magnification(lens, depth)
  const point: Point = [
    lens.principal[0] + along(right) * scale,
    lens.principal[1] + along(down) * scale,
  ]
  if (!point.every(Number.isFinite)) throw Error('Non-finite projected point')
  return { point, depth, scale }
}

// A step along this ray of length t in camera Z reaches axial depth t.
function ray(lens: Lens, [u, v]: Point): V3 {
  const { right, down, forward } = cameraAxes(lens)
  const dx = (u - lens.principal[0]) / positive(lens.focal)
  const dy = (v - lens.principal[1]) / lens.focal
  return [0, 1, 2].map(
    (i) => forward[i]! + dx * right[i]! + dy * down[i]!,
  ) as V3
}

function onRay(lens: Lens, direction: V3, depth: number): V3 {
  magnification(lens, depth)
  const point = lens.position.map((x, i) => x + direction[i]! * depth) as V3
  if (!point.every(Number.isFinite)) throw Error('Non-finite world point')
  return point
}

export function unproject(lens: Lens, screen: Point, depth: number): V3 {
  return onRay(lens, ray(lens, screen), depth)
}

/** Place a boot at the pixel's intersection with the plane y = groundY. */
export function groundPoint(lens: Lens, screen: Point, groundY: number): V3 {
  const direction = ray(lens, screen)
  if (Math.abs(direction[1]) < 1e-12)
    throw Error('Ray is parallel to the ground')
  const depth = (groundY - lens.position[1]) / direction[1]
  return onRay(lens, direction, depth)
}
