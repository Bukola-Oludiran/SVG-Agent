import { type V, clamp, sub, dot, norm, rad } from './space'
import type {Planes} from './profile-form'

/** A pair of equal, forward-facing globes in head coordinates. Distance
 * across the bridge is independent of gaze. Intersect each globe with
 * one plane per pigment ring. Free gaze keeps both axes parallel.
 * A shared target instead turns each globe about its own pivot. */
export function eyeGeometry(scale: number, gaze: [number, number], apex=0.326,planes?:Planes) {
  const e=planes?.eyeSpacing ? .156*planes.eyeSpacing : .156
  const y=-.011+(planes?.eyeLevel??0)
  const R = planes? Math.min(.1125 * scale,e-.005,.345-e-.014) : .161 * scale
  const origin = (sign: number): V => [sign * e, y, apex - R]
  const u = 0.452 * gaze[0],
    v = 0.318 * gaze[1],
    w = Math.sqrt(1 - u * u - v * v)
  const direction: V = [u, v, w]
  function aim(sign: number, target?: V) {
    if (!target) return { direction, error: 0 }
    const actual = norm(sub(target, origin(sign)))
    const z = Math.max(0.0001, actual[2])
    const dx = clamp(actual[0] / z, -0.69, 0.69),
      dy = clamp(actual[1] / z, -0.51, 0.51)
    const d = norm([dx, dy, 1])
    const error = Math.acos(clamp(dot(actual, d), -1, 1)) / rad
    return { direction: d, error: error < 0.00001 ? 0 : error }
  }
  function surface(x: number, y: number) {
    const d = Math.hypot(Math.abs(x) - 0.156, y + 0.011) / R
    const depth = apex - R + R * Math.sqrt(Math.max(0, 1 - d * d))
    // Taper into the surrounding planes outside the lid opening. Leave
    // the bridge shared when two large sockets nearly touch.
    const bridge = clamp(Math.abs(x) / 0.166)
    const temple = clamp((0.31 - Math.abs(x)) / 0.136)
    const bone = clamp((0.122 - Math.abs(y + 0.011)) / 0.075)
    const q = clamp((0.985 - d) / 0.358)
    const smooth = (k: number) => k * k * (3 - 2 * k)
    return { depth, weight: smooth(q) * smooth(bridge) * smooth(bone) * smooth(temple) }
  }
  function section(r: number, t: number, [u, v, w]: V = direction) {
    // Ellipse of the circle cut by the gaze plane, as seen along head Z.
    // Its XY covariance is r² (I - g gᵀ) for g=(u,v).
    const distance = Math.sqrt(R * R - r * r),
      k = Math.sqrt(1 - u * u)
    const x = -Math.cos(t * Math.PI),
      half = (r * w * Math.sin(t * Math.PI)) / k
    const center = v * distance - (u * v * r * x) / k
    return { dx: u * distance + r * k * x, lo: center - half, hi: center + half }
  }
  return { R, origin, direction, aim, surface, section, e, y }
}
