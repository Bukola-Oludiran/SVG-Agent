import { z } from 'zod'
import { hex } from '../illustration/art'
import type { Part } from './board'
import type { Car } from './vehicle'
import { type V, O, X, Y, Z, add, clamp, mix, lerp, range, sample, close } from './space'
import { ellipsoid, rod, ring } from './forms'
import { blend } from './media'

export const finishSchema = z
  .object({
    roof: hex.optional(),
    panel: hex.optional(),
    glass: hex.default('#306173'),
    bright: hex.default('#ffdc94'),
    fender: hex.optional(),
    lights: z.enum(['round', 'slot']).default('round'),
  })
  .strict()
type Finish = z.output<typeof finishSchema>
export type BodySection = {
  height: (x: number) => number
  floor: (x: number) => number
  breadth: (x: number) => number
  power: number
}
type Profile = { L: number; F: number; w: number; belt: number; front: number; rear: number; lateral: number }
type Cabin = {
  x0: number
  x1: number
  fore: number
  aft: number
  lower: number
  upper: number
  top: number
  belt: number
}

/** Intersect a constant X section of the coachwork with a horizontal.
 * Keep graphics, the wheel brow and the door cut on the same surface. */
export function sidePoint(body: BodySection, x: number, y: number, sign: number, lift = 0): V {
  const lo = body.floor(x),
    hi = body.height(x)
  const v = clamp((y - lo) / (hi - lo), 0, 1) * 2 - 1
  const k = Math.max(0, 1 - Math.abs(v) ** (2 / body.power)) ** (body.power / 2)
  return [x, lerp(lo, hi, 0.5 + 0.5 * v), sign * (body.breadth(x) * k + lift)]
}

function fairing(p: Part, s: Car, d: Finish, g: Profile, body: BodySection, axle: number, sign: number) {
  const r = s.tire,
    well = axle > 0 ? g.front : g.rear
  if (Math.abs(axle) + well + 0.01 >= g.F || r + well <= s.clearance) return
  const trim = d.fender ?? s.trim,
    reach = axle > 0 ? g.lateral : s.width / 2
  const back = Math.max(0.012, s.track / 2 - reach - 0.062)
  const strip = Math.min(0.069, g.F - Math.abs(axle) - well - 0.004)
  const section = (angle: number, u: number, extra: number): V => {
    const x = axle + (well + strip * u) * Math.cos(angle)
    const y = r + (well + strip * u) * Math.sin(angle)
    return sidePoint(body, x, y, sign, extra)
  }
  // Find the lower break of each side on the original rocker. For a raised
  // floor the opening can start above the axle.
  const out = (a: number) => {
    const x = axle + well * Math.cos(a)
    return r + well * Math.sin(a) - lerp(body.floor(x), body.height(x), 0.112)
  }
  if (out(Math.PI / 2) <= 0) return
  const end = (dir: number) => {
    let a = -1.5,
      b = Math.PI / 2
    for (let i = 0; i < 30; i++) {
      const m = (a + b) / 2
      if (out(dir > 0 ? m : Math.PI - m) < 0) a = m
      else b = m
    }
    return dir > 0 ? b : Math.PI - b
  }
  const a = end(1),
    b = end(-1),
    angles = sample(48, (t) => lerp(a, b, t))
  const skin = angles.map((t) => {
    const q = section(t, 0, 0.005)
    const backWall: V = [q[0], q[1], sign * back]
    const fade = clamp(6 * Math.min(t - a, b - t))
    const lip = lerp(Math.abs(q[2]), Math.max(Math.abs(q[2]) + 0.028, g.w - 0.043), fade)
    const ridge: V = [q[0], q[1], sign * lip]
    return [backWall, q, ridge, section(t, 0.28, 0.032), section(t, 0.94, 0.014), section(t, 1, 0.002)]
  })
  const liner = skin.map((row) => row[0]!)
  const center: V = [axle, Math.max(s.clearance, r), back * sign]
  p.skin('wheel-housing', skin, {
    color: trim,
    weight: 0.56,
    wrap: false,
    cap: false,
    band: (_, j) => (j === 0 ? s.trim : j === 1 ? s.color : j === 3 ? trim : d.bright),
    pen: false,
  })
  p.mesh(
    'backing',
    [center, ...liner],
    range(liner.length - 1, (i) => [0, i + 1, i + 2]),
    { color: s.trim, pen: false },
  )
  p.line(
    'wheel-brow',
    skin.map((row) => row[2]!),
    { pen: 'line', weight: 0.91, lift: 0.002 },
  )
  p.line(
    'outer-crease',
    skin.map((row) => row[4]!),
    { pen: 'crease', weight: 0.85, lift: 0.003 },
  )
  p.pin(
    (axle > 0 ? 'front' : 'rear') + (sign > 0 ? '-near' : '-far') + '-crown',
    section(Math.PI / 2, 0, 0.005),
  )
}

export function bodyFinish(p: Part, s: Car, d: Finish, g: Profile, body: BodySection) {
  const { F, w, L, front, rear } = g
  const cream = d.bright,
    metal = d.fender ?? s.trim
  const a = -L + rear + 0.112,
    b = L - front - 0.112
  for (const sign of [-1, 1]) {
    for (const axle of [-L, L]) fairing(p, s, d, g, body, axle, sign)
    const at = (x: number, h: number, lift = 0.008) =>
      sidePoint(body, x, lerp(body.floor(x), body.height(x), h), sign, lift)
    if (b - a > 0.24) {
      const panels = sample(30, (t) => {
        const x = lerp(a, b, t),
          tilt = 0.063 * (1 - t)
        return [0.145, 0.213, 0.245, 0.351, 0.374].map((h) => at(x, h + tilt, 0.011))
      })
      p.skin('sill', panels, {
        color: cream,
        cap: false,
        wrap: false,
        band: (_, i) => (i ? (i === 2 ? (d.panel ?? s.color) : cream) : metal),
        pen: false,
      })
      p.line(
        'sill-trim',
        panels.map((q) => q[0]!),
        { pen: 'line', lift: 0.006 },
      )
      if (b - a > 0.88) {
        for (let i = 0; i < 4; i++) {
          const x = b - 0.082 - i * 0.072
          p.line('vent', [at(x - 0.016, 0.53), at(x + 0.043, 0.724)], {
            pen: 'dark',
            pigment: s.trim,
            lift: 0.008,
            weight: 0.87,
          })
        }
      }
      p.socket(sign > 0 ? 'near-door' : 'far-door', at((a + b) / 2, 0.597, 0.025), X, [0, 0, sign])
    }
    // Hood accents follow the section shoulder and converge slightly at the nose.
    const seam = sample(36, (t) => {
      const x = lerp(L * 0.41, F - 0.144, t),
        k = 0.4 + 0.13 * (1 - t)
      const v = (1 - k ** (2 / body.power)) ** (body.power / 2)
      return at(x, (1 + v) / 2)
    })
    p.line('hood-edge', seam, { pen: 'crease', lift: 0.016, weight: 0.8 })
    const center: V = [F - 0.006, Math.max(body.floor(F) + 0.195, body.height(F) * 0.67), sign * w * 0.482]
    const radius = Math.min(0.151, 0.148 * w, (body.height(F) - body.floor(F)) * 0.24)
    const scale = d.lights === 'round' ? 1 : 1.25,
      short = d.lights === 'round' ? 1 : 0.54
    const frame = [
      [0, 1.15],
      [0.064, 1.12],
      [0.077, 1.02],
      [0.079, 0.876],
      [0.091, 0.84],
      [0.11, 0.48],
    ] as const
    const points = frame.map(([x, k]) =>
      ring(
        add(center, X, x),
        [0, short * radius * k, 0],
        [0, 0, scale * radius * k],
        26,
        d.lights === 'round' ? 1 : 0.57,
      ),
    )
    p.skin('headlamp', points, {
      color: '#fff4d5',
      band: (i) => (i === 0 ? s.trim : i === 1 || i === 2 ? cream : i === 3 ? '#df872d' : undefined),
      crease: 52,
      weight: 0.8,
    })
    p.line('lamp-ring', close(points[3]!), { pen: 'crease', weight: 0.69, lift: 0.002 })
    const tail: V = [-F, body.height(-F) * 0.69, sign * w * 0.54]
    ellipsoid(p, 'lamp-rear', tail, [0.087, 0.139, 0.102], { color: '#c53f32', weight: 0.72 }, O, 14, 0.64)
    p.pin(sign > 0 ? 'near-lamp' : 'far-lamp', add(center, X, 0.11))
  }
  const bumper = Math.min(body.height(F) - 0.204, body.floor(F) + 0.078)
  for (const sign of [1, -1]) {
    const arc = sample(24, (u) => {
      const t = u * 2 - 1,
        q = Math.abs(t)
      return [sign * (F + 0.116 - 0.207 * q ** 5), bumper + 0.038 * q * q, w * t * 0.905] as V
    })
    const bumperLoops = arc.map(([x, y, z]) => ring([x, y, z], [0.064, 0, 0], [0, 0.082, 0], 12, 0.54))
    p.skin('bumper', bumperLoops, { color: metal, weight: 0.89 })
    p.line(
      'bumper-lip',
      arc.map((q) => add(q, [sign * 0.065, 0.015, 0])),
      { pigment: cream, weight: 1.37, lift: 0.002 },
    )
  }
  const half = Math.min(0.379, w * 0.27),
    center: V = [F + 0.007, (bumper + body.height(F)) * 0.5, 0]
  const grille = (k: number, x: number) =>
    ring(add(center, X, x), [0, 0.141 * k, 0], [0, 0, half * k], 28, 0.54)
  p.skin('grille', [grille(1.13, 0), grille(1.08, 0.067), grille(0.97, 0.075), grille(0.91, 0.069)], {
    color: s.trim,
    band: (i) => (i === 1 ? cream : s.trim),
    crease: 51,
    weight: 0.77,
  })
  for (let i = -2; i <= 2; i++) {
    const dy = i * 0.043,
      z = half * (0.84 - 0.056 * Math.abs(i))
    p.line('intake-bar', [add(center, [0.078, dy, -z]), add(center, [0.078, dy, z])], {
      pigment: cream,
      lift: 0.008,
      weight: 0.77,
    })
  }
  p.pin('bumper', [F + 0.18, bumper, 0])
  const rearPlate: V = [-F - 0.017, lerp(body.floor(-F), body.height(-F), 0.448), 0]
  const plate = (k: number, x: number) =>
    ring(add(rearPlate, X, x), [0, 0.085 * k, 0], [0, 0, w * 0.201 * k], 18, 0.39)
  p.skin('plate', [plate(1.23, 0.032), plate(1.14, -0.044), plate(1, -0.052)], {
    color: cream,
    band: (i) => (i === 0 ? s.trim : undefined),
    weight: 0.74,
  })
  p.line(
    'trunk',
    [
      [-F - 0.002, body.height(-F) * 0.79, -w * 0.58],
      [-F - 0.002, body.height(-F) * 0.79, w * 0.58],
    ],
    { pen: 'crease', lift: 0.009 },
  )
  p.socket('tailgate', [-F - 0.026, body.height(-F) * 0.675, 0], Z, [-1, 0, 0])
}

/** Form the glass, window surrounds, pillars, roof and attachment
 * points from one set of paired lower and upper rails. All follow
 * the tumblehome angle and a shared exploded-view displacement. */
export function cabinFinish(p: Part, s: Car, d: Finish, g: Cabin) {
  const { lower, upper, top, belt } = g
  const van = s.purpose === 'delivery',
    xp = s.purpose === 'expedition',
    cream = d.bright
  const dark = blend(d.glass, '#17182e', 0.41)
  const surround = d.panel ?? s.color,
    roof = d.roof ?? surround
  const plane = (t: number) => {
    const back = lerp(g.x0 + (van ? 0.196 : 0), g.aft, t) - 0.065 * Math.sin(t * Math.PI)
    const front = lerp(g.x1, g.fore, t) + 0.068 * Math.sin(t * Math.PI)
    const w = lerp(lower, upper, t) + 0.043 * Math.sin(t * Math.PI)
    const y = lerp(belt - 0.24, top, t),
      rx = (front - back) * 0.069,
      rz = w * 0.177
    return { back, front, w, y, rx, rz }
  }
  const side = (t: number, u: number, sign: number): V => {
    const { back, front, w, y, rx } = plane(t)
    return [lerp(back + rx, front - rx, u), y, sign * w]
  }
  const screen = (t: number, u: number, sign: number): V => {
    const { back, front, w, y, rz } = plane(t)
    return [(sign > 0 ? front : back) + sign * 0.037 * 4 * u * (1 - u), y, (w - rz) * (1 - u * 2)]
  }
  const mid = van ? 0.642 : xp ? 0.551 : 0.473
  const near = [0, 0.024, 0.051, mid - 0.033, mid - 0.018, mid + 0.018, mid + 0.033, 0.93, 0.972, 1]
  const across = [0, 0.053, 0.18, 0.329, 0.5, 0.671, 0.82, 0.947, 1]
  const band: number[] = []
  const perimeter = (t: number, record = false) => {
    const { back, front, w, y, rx, rz } = plane(t)
    const list: V[] = []
    const pt = (p: V, f: number) => {
      list.push(p)
      if (record) band.push(f)
    }
    for (const sign of [1, -1]) {
      for (let i = 0; i < near.length - 1; i++) {
        const index = sign > 0 ? i : near.length - 2 - i
        pt(
          side(t, sign > 0 ? near[i]! : near[near.length - 1 - i]!, sign),
          van && index < 4
            ? 4
            : index === 2 || index === 6
              ? 1
              : index === 4 || !index || index === 8
                ? 4
                : 2,
        )
      }
      for (let i = 0; i < 6; i++) {
        const q = ((Math.PI / 2) * i) / 6
        pt(
          [(sign > 0 ? front : back) - sign * rx * (1 - Math.sin(q)), y, sign * (w - rz * (1 - Math.cos(q)))],
          4,
        )
      }
      for (let i = 0; i < across.length - 1; i++)
        pt(
          screen(t, sign > 0 ? across[i]! : across[across.length - 1 - i]!, sign),
          !i || i === across.length - 2 ? 2 : 3,
        )
      for (let i = 0; i < 6; i++) {
        const q = ((Math.PI / 2) * i) / 6
        pt(
          [
            (sign > 0 ? front : back) - sign * rx * (1 - Math.cos(q)),
            y,
            -sign * (w - rz * (1 - Math.sin(q))),
          ],
          4,
        )
      }
    }
    return list
  }
  const marks = [0, 0.146, 0.215, 0.247, 0.27, 0.314, 0.624, 0.812, 0.864, 0.883, 0.922, 1]
  const rails = marks.map((t, i) => perimeter(t, !i))
  const colors = [surround, d.glass, dark, blend(d.glass, '#aed3d3', 0.108), surround]
  const livery = (i: number, j: number) => {
    if (i >= marks.length - 1) return
    if (i === 2 || i === 9) return cream
    if (i < 2 || i > 9) return surround
    const zone = band[j]!
    if (zone === 4) return surround
    if (i === 3 || i === 8 || zone === 2) return dark
    if (i === 4) return blend(colors[zone]!, dark, 0.48)
    return colors[zone]
  }
  p.skin('window', rails, { color: surround, band: livery, crease: 49, weight: 0.91, contact: true })
  for (const k of [2, 3, 9])
    p.line('window-edge', close(rails[k]!), { pen: k === 2 ? 'line' : 'thin', lift: 0.002, weight: 0.77 })
  const edge = rails.at(-1)!
  const center: V = [0.5 * (g.fore + g.aft), top, 0]
  const topEdge = (q: V, k: number, height: number): V => add(mix(center, q, k), Y, height)
  const crossRows = [
    [1, -0.03],
    [1.014, 0.004],
    [1.012, 0.046],
    [0.962, 0.089],
    [0.75, 0.115],
    [0.298, 0.137],
    [0.036, 0.139],
  ] as const
  const covering = crossRows.map(([k, h]) => edge.map((v) => topEdge(v, k, h)))
  p.skin('cap', covering, {
    color: roof,
    band: (i) => (i === 0 ? s.trim : i === 1 ? cream : roof),
    weight: 0.91,
    crease: 59,
  })
  p.line('roof-rail', close(covering[2]!), { pen: 'line', weight: 0.73, lift: 0.002 })
  p.socket('roof', add(center, Y, 0.139), X, Y)
  p.pin('roof-near', add(center, Z, upper))
  p.pin('roof-far', add(center, Z, -upper))
  p.measure('dimensions', { fore: g.fore, aft: g.aft, lower, upper, top: top + 0.139 })
  for (const sign of [1, -1]) {
    const end = sign > 0 ? 'near' : 'far'
    const x = side(0.262, mid, sign)
    p.pin(end + '-pillar', x)
    const pa = side(0.314, mid * 0.48, sign),
      pb = side(0.624, mid * 0.48, sign)
    const normal: V = [0, -sign * (pb[2] - pa[2]), sign * (pb[1] - pa[1])]
    p.socket(end + '-panel', mix(pa, pb, (0.556 - 0.314) / (0.624 - 0.314)), [sign, 0, 0], normal)
    for (const u of van ? [mid + 0.033, 0.93] : [0.051, mid - 0.033, mid + 0.033, 0.93]) {
      const route = marks.slice(3, 10).map((t) => side(t, u, sign))
      p.line('frame', route, { pen: 'line', weight: 0.76, lift: 0.005 })
      p.guide('pillar', route, 'landmarks', 'bone')
    }
    for (const u of [0.053, 0.947])
      p.line(
        'windshield',
        marks.slice(3, 10).map((t) => screen(t, u, sign)),
        { pen: 'line', weight: 0.79, lift: 0.005 },
      )
    p.guide(
      'roof',
      [side(0, 0, sign), side(1, 0, sign), side(1, 1, sign), side(0, 1, sign)],
      'gesture',
      'accent',
    )
    const mount = side(0.241, 0.932, sign),
      pod = add(mount, [-0.079, 0.206, sign * 0.23])
    p.pin(end + '-mirror-pivot', mount)
    p.pin(end + '-mirror-center', pod)
    rod(p, 'mirror-base', mount, pod, 0.042, 0.03, { color: s.trim, weight: 0.61 }, 10)
    ellipsoid(p, 'mirror-shell', pod, [0.093, 0.089, 0.157], { color: roof, weight: 0.71 }, O, 18, 0.76)
    ellipsoid(
      p,
      'mirror-glass',
      add(pod, X, -0.068),
      [0.039, 0.064, 0.119],
      { color: d.glass, weight: 0.6 },
      O,
      16,
    )
  }
}
