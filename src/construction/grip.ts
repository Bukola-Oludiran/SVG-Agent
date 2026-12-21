import { type V, clamp, rad } from './space'

export type FingerAngles = [number, number, number, number]
export type Contact = { finger: string; target: V; angles: FingerAngles; error: number; within: boolean }
const angle = (x: number, y: number) => Math.atan2(y, x) / rad
const cos = (a: number) => Math.cos(a * rad)
const sin = (a: number) => Math.sin(a * rad)
const wrap = (a: number, near: number) => a - 360 * Math.round((a - near) / 360)

/** Resolve a fingertip in the digit's bend plane. Hold one hinge, collapse
 * two links to a single chord, then solve the remaining triangle on both
 * branches. Prefer the smallest change from the artist's pose when several
 * solutions reach the point. Never lengthen a phalanx. */
function planar(u: number, v: number, [a, b, c]: V, seed: V, thumb: boolean) {
  const first = thumb ? ([-6, 84] as const) : ([-28, 110] as const)
  const bound = thumb ? ([-110, 28] as const) : ([-28, 110] as const)
  let best = Infinity,
    deviation = Infinity,
    angles: V = seed
  const accept = (x: number, y: number, z: number) => {
    x = clamp(wrap(x, seed[0]), ...first)
    y = clamp(wrap(y, seed[1]), ...bound)
    z = clamp(wrap(z, seed[2]), ...bound)
    const du = a * cos(x) + b * cos(x + y) + c * cos(x + y + z) - u
    const dv = a * sin(x) + b * sin(x + y) + c * sin(x + y + z) - v
    const error = du * du + dv * dv
    const d = (x - seed[0]) ** 2 + (y - seed[1]) ** 2 + (z - seed[2]) ** 2
    if (error + 1e-16 < best || (Math.abs(error - best) <= 1e-16 && d < deviation)) {
      best = error
      deviation = d
      angles = [x, y, z]
    }
  }
  function triangle(x: number, y: number, r: number, s: number, emit: (base: number, turn: number) => void) {
    const apex = Math.acos(clamp((x * x + y * y - r * r - s * s) / (2 * r * s), -1, 1)) / rad
    for (const turn of [apex, -apex]) emit(angle(x, y) - angle(r + s * cos(turn), s * sin(turn)), turn)
  }
  function fixTip(z: number) {
    const p = b + c * cos(z),
      q = c * sin(z)
    triangle(u, v, a, Math.hypot(p, q), (x, t) => accept(x, t - angle(p, q), z))
  }
  function fixRoot(x: number) {
    triangle(u - a * cos(x), v - a * sin(x), b, c, (t, z) => accept(x, t - x, z))
  }
  function fixMiddle(y: number) {
    const p = a + b * cos(y),
      q = b * sin(y),
      shift = angle(p, q)
    triangle(u, v, Math.hypot(p, q), c, (t, z) => accept(t - shift, y, z - y + shift))
  }
  accept(...seed)
  // Include straight and fully bent configurations exactly. A second pass
  // resolves tight constraints and small angular changes between samples.
  for (const v of [bound[0], 0, bound[1], seed[2]]) fixTip(v)
  for (const v of [bound[0], 0, bound[1], seed[1]]) fixMiddle(v)
  for (const v of [first[0], 0, first[1], seed[0]]) fixRoot(v)
  for (let t = bound[0]; t <= bound[1]; t += 3) fixTip(t)
  for (let t = first[0]; t <= first[1]; t += 5) fixRoot(t)
  for (const step of [1, 0.25, 0.0625, 0.015625, 0.00390625, 0.0009765625]) {
    const [x, y, z] = angles
    for (const dt of [-2, -1, 1, 2]) {
      fixTip(clamp(z + step * dt, ...bound))
      fixRoot(clamp(x + step * dt, ...first))
      fixMiddle(clamp(y + step * dt, ...bound))
    }
  }
  return { angles, error: best, deviation }
}

/** Finger angles are splay and three bends. The thumb instead uses
 * opposition, opening, MCP and IP flexion. Coordinates are wrist-local. */
export function aimDigit(delta: V, lengths: V, seed: FingerAngles, thumb = false, sign = 1): FingerAngles {
  const [x, y, z] = delta
  const heading = thumb ? angle(sign * x, z) : angle(y, -x)
  const lo = thumb ? -12 : -30,
    hi = thumb ? 125 : 30
  const initial: V = thumb ? [seed[1] + 14, -seed[2], -seed[3]] : [seed[1], seed[2], seed[3]]
  let best = Infinity,
    pose = Infinity,
    out = seed
  // Both directions of the plane normal are possible with curled fingers.
  const turns = new Set([
    seed[0],
    lo,
    hi,
    clamp(wrap(heading, seed[0]), lo, hi),
    clamp(wrap(heading + 180, seed[0]), lo, hi),
  ])
  for (const h of turns) {
    const radial = thumb ? sign * x * cos(h) + z * sin(h) : y * cos(h) - x * sin(h)
    const lateral = thumb ? -sign * x * sin(h) + z * cos(h) : x * cos(h) + y * sin(h)
    const r = planar(thumb ? y : radial, thumb ? radial : z, lengths, initial, thumb)
    const error = r.error + lateral * lateral,
      d = r.deviation + (h - seed[0]) ** 2
    const [a, b, c] = r.angles
    if (error + 1e-16 < best || (Math.abs(error - best) <= 1e-16 && d < pose)) {
      best = error
      pose = d
      out = thumb ? [h, a - 14, -b, -c] : [h, a, b, c]
    }
  }
  return out
}
