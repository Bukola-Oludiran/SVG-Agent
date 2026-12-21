import { type V, rad, clamp, add, mix, sub } from './space'
import type { FingerAngles } from './grip'

/** All lengths use the hand's own unit. The cylinder runs along the
 * metacarpal arch (X). A hand can carry a prop without depending on a
 * forward reference to that prop. */
export type Handle = { center: V; radius: number }
export type Pad = { point: V; clearance: number }
export type GraspContact = Pad & { finger: string; angles: FingerAngles }

export function handleAt(radius: number, cup: number): Handle {
  return { center: [0, 0.438, 0.082 + 0.03 * cup + radius], radius }
}

/** Work around a succession of support circles. The tangent is only an
 * initial estimate. The palm-side pads are thicker than the joint axes. */
export function curlAround({ center, radius }: Handle, root: V, lengths: V, width: number): FingerAngles {
  const bends: FingerAngles = [0, 0, 0, 0]
  let delta = sub(center, root),
    angle = 0
  for (const [i, length] of lengths.entries()) {
    const reach = Math.hypot(delta[1], delta[2])
    const pad = radius + width * (1.04 - 0.059 * i)
    const travel = Math.atan2(delta[2], delta[1]) - Math.asin(clamp(pad / reach))
    const bend = clamp((((travel - angle) / rad + 540) % 360) - 180, 0, i === 2 ? 82 : 104)
    angle += bend * rad
    bends[1 + i] = bend
    delta = add(delta, [0, Math.cos(angle), Math.sin(angle)], -length)
  }
  return bends
}

/** The closest point on a skin triangle to the infinite handle is the
 * closest point on its YZ projection, lifted back to the triangle. Test
 * the same diagonals and caps as Part.skin, including edge interiors. */
export function padGap({ center: [, y, z], radius }: Handle, rows: V[][], wrap = true): Pad {
  let best = Infinity,
    point = rows[0]![0]!
  function edge(a: V, b: V) {
    const dy = b[1] - a[1],
      dz = b[2] - a[2],
      u = y - a[1],
      v = z - a[2]
    const d = dy * dy + dz * dz
    const t = d === 0 ? 0 : clamp((dy * u + dz * v) / d)
    const q = (u - dy * t) ** 2 + (v - dz * t) ** 2
    if (q < best) {
      best = q
      point = mix(a, b, t)
    }
    return dy * v - dz * u
  }
  function tri(a: V, b: V, c: V) {
    const i = edge(a, b),
      j = edge(b, c),
      k = edge(c, a)
    if ((i > 0 && j > 0 && k > 0) || (i < 0 && j < 0 && k < 0)) {
      best = 0
      point = [(a[0] * j + b[0] * k + c[0] * i) / (i + j + k), y, z]
    }
  }
  const n = rows[0]!.length
  for (let r = 1; r < rows.length; r++) {
    const a = rows[r - 1]!,
      b = rows[r]!
    for (let i = 0; i < (wrap ? n : n - 1); i++) {
      const j = (i + 1) % n
      tri(a[i]!, a[j]!, b[j]!)
      tri(a[i]!, b[j]!, b[i]!)
    }
  }
  if (wrap)
    for (const row of [rows[0]!, rows[rows.length - 1]!]) {
      const mid = row.reduce<V>((q, a) => add(q, a, 1 / n), [0, 0, 0])
      for (let i = 0; i < n; i++) tri(mid, row[i]!, row[(i + 1) % n]!)
    }
  return { point, clearance: Math.sqrt(best) - radius }
}

/** Close at the base until the actual surface first touches the handle.
 * Keep the last non-penetrating pose. The thumb opens in the other direction. */
export function fitPad(
  finger: string,
  seed: FingerAngles,
  probe: (angles: FingerAngles) => Pad,
): GraspContact {
  const thumb = finger === 'thumb',
    sense = thumb ? -1 : 1
  const sample = (offset: number) => {
    const angles: FingerAngles = [...seed]
    angles[1] = clamp(seed[1] + sense * offset, thumb ? -20 : -28, thumb ? 70 : 110)
    return { finger, angles, ...probe(angles) }
  }
  const start = sample(0)
  if (Math.abs(start.clearance) < 1e-8) return start
  const direction = start.clearance < 0 ? -1 : 1
  let last = start
  for (const step of [1, 3, 7, 14, 24, 40, 80, 150]) {
    const next = sample(direction * step)
    if (next.clearance < 0 !== start.clearance < 0) {
      let loose = direction === 1 ? last : next
      let tight = direction === 1 ? next : last
      for (let j = 0; j < 21; j++) {
        const middle = sample(sense * ((loose.angles[1] + tight.angles[1]) / 2 - seed[1]))
        if (middle.clearance >= 0) loose = middle
        else tight = middle
      }
      return loose
    }
    if (next.angles[1] === last.angles[1]) break
    last = next
  }
  return Math.abs(last.clearance) < Math.abs(start.clearance) ? last : start
}
