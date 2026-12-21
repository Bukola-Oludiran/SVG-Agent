import { type V, type P, clamp, lerp, mix, det, range, sample, tau } from './space'
import { convexHull } from './pose'

/** Intersect a limb or trunk skin with a horizontal station. Include each
 * diagonal used in tessellation. The hull therefore contains the whole
 * section of the piecewise planar body at that height. */
export function sectionBoundary(skins: V[][][], y: number) {
  const points: P[] = []
  for (const rows of skins) {
    const n = rows[0]!.length
    const include = (a: V, b: V) => {
      if (y < Math.min(a[1], b[1]) || y > Math.max(a[1], b[1])) return
      if (a[1] === b[1]) {
        points.push([a[0], a[2]], [b[0], b[2]])
        return
      }
      const q = mix(a, b, (y - a[1]) / (b[1] - a[1]))
      points.push([q[0], q[2]])
    }
    for (const [i, row] of rows.entries()) {
      for (let j = 0; j < n; j++) {
        const k = (j + 1) % n
        include(row[j]!, row[k]!)
        const next = rows[i + 1]
        if (next) {
          include(row[j]!, next[j]!)
          include(row[j]!, next[k]!)
        }
      }
    }
  }
  return convexHull(points)
}

/** Fit the tunic to the moving pair of thighs. The maximum across nearby
 * stations reserves cloth across the stride. Add pleats *outside* the hull
 * and let the hem lift on the leading side. */
export function tailoredHem(
  skins: V[][][],
  waist: (u: number) => V,
  level: number,
  rise: number,
  { flare = 0.134, trail = 0 } = {},
) {
  const low = level - 0.19,
    high = Math.max(...range(36, (i) => waist(i / 36)[1])) + 0.03
  const steps = 38,
    n = 72
  const slices = sample(steps, (t) => sectionBoundary(skins, lerp(low, high, t)))
  const present = slices.find((q) => q.length > 2)
  if (!present) throw Error('No torso section for the tunic')
  const rows = slices.map((h, i) => {
    if (h.length < 3) h = slices.slice(i).find((q) => q.length > 2) ?? present
    const x = h.map((p) => p[0]),
      z = h.map((p) => p[1])
    let center: P = [(Math.min(...x) + Math.max(...x)) * 0.5, (Math.min(...z) + Math.max(...z)) * 0.5]
    if (h.some((p, j) => det(p, h[(j + 1) % h.length]!, center) < 1e-8))
      center = [x.reduce((a, b) => a + b, 0) / x.length, z.reduce((a, b) => a + b, 0) / z.length]
    return range(n, (j) => {
      const t = (j / n) * tau,
        dx = Math.sin(t),
        dz = Math.cos(t)
      let radius = Infinity
      for (const [k, a] of h.entries()) {
        const b = h[(k + 1) % h.length]!,
          cross = dx * (b[1] - a[1]) - dz * (b[0] - a[0])
        if (cross > 1e-10) radius = Math.min(radius, det(center, a, b) / cross)
      }
      if (!Number.isFinite(radius)) throw Error('An empty cross-section cannot support a tunic.')
      return [center[0] + radius * dx, lerp(low, high, i / steps), center[1] + radius * dz] as V
    })
  })
  function at(u: number, y: number): V {
    const a = (u - Math.floor(u)) * n,
      i = Math.floor(a),
      j = (i + 1) % n
    const b = clamp((y - low) / (high - low)) * steps,
      k = Math.min(steps - 1, Math.floor(b))
    const pick = (row: V[]) => mix(row[i]!, row[j]!, a - i)
    return mix(pick(rows[k]!), pick(rows[k + 1]!), b - k)
  }
  return (u: number, t: number): V => {
    const a = tau * u,
      start = waist(u)
    if (t === 0) return start
    const r = rise * Math.cos(a) + 0.046 * Math.sin(3 * a + 0.4) + 0.025 * Math.cos(7 * a + 0.1)
    // Only move the rear and side panels behind the body. Shearing the
    // whole ring backward would cut into the leading thigh.
    const drift = trail * t * t * Math.max(0, 0.14 - 0.86 * Math.cos(a)) ** 0.89
    const y = lerp(start[1], level + r, t) + 0.18 * drift
    const direct = at(u, y),
      adjacent = mix(at(u, y - 0.046), at(u, y + 0.046))
    const base = mix(direct, adjacent, 0.43)
    const fullness =
      0.056 +
      flare * t * t +
      t * t * (0.044 * Math.sin(8 * a + 0.42 * t) + 0.024 * Math.sin(5 * a - 1.12 * t))
    const target: V = [base[0] + Math.sin(a) * fullness, y, base[2] + Math.cos(a) * fullness - drift]
    const k = clamp(t * 5)
    return mix([start[0], y, start[2]], target, k * (2 - k))
  }
}
