import { z } from 'zod'
import { type Part } from './board'
import {
  type V,
  type P,
  placement,
  num,
  range,
  sample,
  mul,
  add,
  sub,
  norm,
  lerp,
  mix,
  hinge,
  tau,
  rad,
  X,
  Y,
  Z,
  close,
  O,
} from './space'
import { hex } from '../illustration/art'
import { rod, ring, ellipsoid, oval3 } from './forms'
import { profile, surfacePoint } from './sections'

const position = num.min(0).max(1)
const panel = z
  .object({ part: z.enum(['wing', 'tail', 'fin', 'fuselage']), start: position, end: position, color: hex })
  .strict()
export const aircraftItem = z
  .object({
    ...placement,
    type: z.literal('aircraft'),
    span: num.min(3).max(16).default(7.8),
    length: num.min(3).max(13).default(6.4),
    diameter: num.min(0.48).max(2).default(1.03),
    chord: num.min(0.4).max(3.6).default(1.76),
    taper: num.min(0.18).max(1).default(0.38),
    sweep: num.min(-32).max(48).default(19),
    dihedral: num.min(-16).max(28).default(7),
    wingHeight: num.min(-0.45).max(0.45).default(0.02),
    bands: z.array(panel).max(16).default([]),
    belly: hex.optional(),
    glass: hex.default('#6199a8'),
    engineStation: num.min(0.18).max(0.74).default(0.33),
    engines: z.enum(['glider', 'nose', 'twin']).default('twin'),
    winglets: z.boolean().default(true),
    flap: num.min(-30).max(60).default(12),
    aileron: num.min(-40).max(40).default(0),
    rudder: num.min(-40).max(40).default(0),
    elevator: num.min(-40).max(40).default(0),
    exploded: num.min(0).max(2).default(0),
    paper: z.boolean().default(false),
    color: hex.default('#e9d4aa'),
    trim: hex.default('#ca5433'),
  })
  .strict()
type Craft = z.infer<typeof aircraftItem>
// Use the same station boundaries on the two sides of a moving hinge.
// A stripe follows the flap when its angle changes. Stations always run
// from 0 to 1, aft to nose or inboard to outboard.
function livery(s: Craft, part: z.infer<typeof panel>['part']) {
  const bands = s.bands.filter((b) => b.part === part)
  if (bands.some((b) => b.end <= b.start))
    throw Error('Aircraft bands need increasing start and end stations')
  const stops = (a: number, b: number) =>
    [...new Set([a, b, ...bands.flatMap((b) => [b.start, b.end]).filter((u) => u > a && u < b)])].sort(
      (u, v) => u - v,
    )
  const at = (u: number) => bands.find((b) => u >= b.start && u < b.end)?.color
  return { stops, at }
}
const carbon = '#334354',
  metal = '#a8b8b2'
/** A cambered section with a rounded leading edge, narrow trailing edge
 * and a hinge at a fixed fraction of the local chord. For drawing only. */
export function airfoil(u: number, upper: boolean): P {
  const thickness = 0.105 * Math.sqrt(Math.max(0, u)) * (1 - u) * 1.68 + 0.003
  const camber = 0.07 * u * (1 - u)
  return [u, camber + (upper ? 1 : -1) * thickness]
}
function nacelle(p: Part, r: number, prop: boolean, trim: string) {
  const stations: P[] = [
    [-2.8, 0.44],
    [-2.4, 0.77],
    [-1, 0.99],
    [0.64, 1],
    [1.28, 0.93],
    [1.42, 0.8],
    [1.37, 0.7],
    [1.1, 0.68],
  ]
  const profile = stations.map(([x, t]) => ring([x * r, 0, 0], mul(Y, r * t), mul(Z, r * t), 24))
  p.skin('shell', profile, { color: trim, crease: 42, contact: true })
  for (const i of [1, 3, 5]) p.line('rim', close(profile[i]!), { pen: 'crease', lift: 0.002 })
  rod(p, 'core', [r, 0, 0], [r * 1.25, 0, 0], r * 0.68, r * 0.66, { color: carbon, weight: 0.5 }, 24)
  for (let i = 0; i < 12; i++) {
    const pt = (a: number, k: number) => oval3([r * 1.26, 0, 0], mul(Y, r * k), mul(Z, r * k), a)
    p.line('fan', [pt(i / 12, 0.2), pt((i + 0.6) / 12, 0.64)], { pen: 'thin' })
  }
  ellipsoid(
    p,
    'boss',
    [r * 1.33, 0, 0],
    [r * 0.56, r * 0.22, r * 0.22],
    { color: metal, weight: 0.65 },
    O,
    12,
  )
  if (prop) {
    for (let i = 0; i < 3; i++) {
      const a = (tau * i) / 3 + 0.22
      const u: V = [0, Math.cos(a), Math.sin(a)],
        v: V = [0, -Math.sin(a), Math.cos(a)]
      const blade = ([t, w]: P) => ring(add([1.64 * r, 0, 0], u, t * r), mul(v, r * w), mul(X, 0.055 * r), 8)
      p.skin(
        'blade',
        (
          [
            [0.15, 0.08],
            [0.89, 0.25],
            [1.72, 0.18],
            [2, 0.05],
          ] as P[]
        ).map(blade),
        { color: carbon, weight: 0.68 },
      )
    }
    p.guide('prop-disc', close(ring([r * 1.64, 0, 0], mul(Y, 2 * r), mul(Z, 2 * r))), 'forms', 'under')
  }
}
function foil(p: Part, s: Craft, sign: number, tail = false, vertical = false) {
  const root: V = vertical
    ? [-s.length * 0.337, 0.09, 0]
    : [
        tail ? -s.length * 0.36 : 0.04 * s.length,
        tail ? 0.13 : s.wingHeight * s.diameter,
        sign * (tail ? 0.045 : s.diameter * 0.22),
      ]
  const reach = vertical ? s.diameter * 1.22 : tail ? s.span * 0.19 : s.span * 0.5 - Math.abs(root[2])
  const run = tail ? s.chord * 0.56 : s.chord
  const slope = Math.tan((tail ? 28 : s.sweep) * rad),
    rise = Math.tan((tail ? 3 : s.dihedral) * rad)
  const start = tail ? 0.27 : 0.4,
    flat = s.paper
  const profile = (t: number, u: number, up = true): V => {
    const c = lerp(run, run * (tail ? 0.48 : s.taper), t)
    const h = flat ? 0 : airfoil(u, up)[1] * c * (tail ? 0.8 : 1)
    const x = root[0] - reach * t * slope + run * start - c * u
    return vertical
      ? [x, root[1] + t * reach, h]
      : [x, root[1] + t * reach * rise + h, root[2] + sign * reach * t]
  }
  const axis = (t: number) => mix(profile(t, 0.73, true), profile(t, 0.73, false))
  const d = sub(axis(1), axis(0))
  const active = (t: number) =>
    vertical ? s.rudder : tail ? s.elevator : t > 0.57 ? s.aileron * sign : s.flap
  const move = (q: V, t: number) => hinge(q, axis(0), d, active(t) * (vertical ? 1 : sign))
  const surface = (t: number, u: number, upper: boolean, aft: boolean, k: number) => {
    const q = profile(t, u, upper)
    return aft ? move(q, k) : q
  }
  const section = (t: number, from: number, to: number, k: number) => {
    const n = from > 0 ? 6 : 12
    const points = sample(n, (v) => lerp(from, to, from > 0 ? v : 1 - Math.cos((v * Math.PI) / 2)))
    return [
      ...points.map((u) => surface(t, u, true, from > 0, k)),
      ...points.reverse().map((u) => surface(t, u, false, from > 0, k)),
    ]
  }
  const paint = livery(s, vertical ? 'fin' : tail ? 'tail' : 'wing')
  const skin = (a: number, b: number, from: number, to: number, id: string, color: string) => {
    const k = (a + b) / 2
    const stops = paint.stops(a, b)
    const band = (i: number) => (i + 1 < stops.length ? paint.at((stops[i]! + stops[i + 1]!) / 2) : undefined)
    if (flat) {
      p.skin(
        id,
        stops.map((t) => [surface(t, from, true, from > 0, k), surface(t, to, true, from > 0, k)]),
        { color, weight: 0.8, wrap: false, cap: false, band },
      )
    } else
      p.skin(
        id,
        stops.map((t) => section(t, from, to, k)),
        { color, crease: 58, weight: 0.86, contact: true, band },
      )
  }
  skin(0, 1, 0, 0.73, 'spar', s.color)
  if (!tail) {
    skin(0, 0.57, 0.73, 1, 'flap', s.color)
    skin(0.57, 1, 0.73, 1, 'aileron', s.trim)
    if (s.winglets) {
      const tip = section(1, 0, 0.733, 1),
        tipCenter = profile(1, 0.4)
      const outer = tip.map((pt) => add(mix(tipCenter, pt, 0.64), [-0.24, 0.43, 0.08 * sign]))
      p.skin('winglet', [tip, outer], { color: s.trim, weight: 0.67 })
    }
  } else skin(0, 1, 0.73, 1, vertical ? 'rudder' : 'elevator', s.trim)
  p.guide('hinge', [axis(0), axis(1)], 'landmarks', 'axis')
  for (const t of [0, 0.35, 0.65, 1]) p.guide('airfoil', close(section(t, 0, 1, t)), 'forms', 'under')
  p.guide('planform', [profile(0, 0), profile(1, 0), profile(1, 1), profile(0, 1)], 'gesture', 'accent')
  p.pin('leading-root', profile(0, 0))
  p.pin('leading-tip', profile(1, 0))
  p.pin('hinge-root', axis(0))
  p.pin('hinge-tip', axis(1))
  if (!flat) {
    for (const t of tail ? [0.76] : [0.18, 0.44, 0.6, 0.82, 0.88])
      p.line(
        'station',
        sample(24, (u) => profile(t, u * 0.724, true)),
        { pen: t === 0.88 ? 'accent' : 'thin', lift: 0.006 },
      )
    p.line('leading-seam', [profile(0, 0.114), profile(1, 0.114)], { pen: 'thin', lift: 0.01 })
    if (!tail && s.engines === 'twin') {
      const mount = profile(s.engineStation, 0.41, false),
        c = add(mount, [0.56, -0.41 - s.exploded * 0.56, 0])
      rod(p, 'pylon', mount, add(c, [-0.2, 0.04, 0]), 0.1, 0.07, { color: metal, contact: true }, 9)
      nacelle(p.child('engine', c), 0.282, false, s.trim)
      p.guide('attachment', [mount, c], 'landmarks', 'bone')
    }
  }
  p.measure('controls', {
    rootChord: run,
    tipChord: run * (tail ? 0.48 : s.taper),
    travel: active(0.8),
    axis: norm(d),
  })
}
export function drawAircraft(p: Part, s: Craft) {
  const L = s.length / 2,
    r = s.diameter / 2,
    E = s.exploded
  if (s.span * s.diameter < 2) p.warn('Check wing clearance against the fuselage')
  const height = profile([
    [-1, 0.18],
    [-0.64, 0.16],
    [-0.16, 0],
    [0.33, -0.02],
    [0.82, -0.03],
    [1, 0.04],
  ])
  const radius = profile([
    [-1, 0.05],
    [-0.78, 0.28],
    [-0.29, 0.76],
    [0.2, 1],
    [0.6, 0.94],
    [0.84, 0.74],
    [1, s.engines === 'nose' ? 0.44 : 0.025],
  ])
  const hull = (u: number, t: number) => {
    const h = radius(u) * r,
      y = height(u)
    return surfacePoint({ x: u * L, low: y - h * 0.93, high: y + h, halfWidth: h, offset: 0, power: 0.88 }, t)
  }
  p.guide(
    'spine',
    [
      [-L, 0, 0],
      [L, 0, 0],
    ],
    'gesture',
    'axis',
  )
  const outline = [...sample(36, (t) => hull(2 * t - 1, 0.25)), ...sample(36, (t) => hull(1 - 2 * t, 0.75))]
  p.guide('elevation', close(outline), 'gesture', 'bone')
  if (s.paper) {
    const upper = sample(30, (t) => hull(2 * t - 1, 0.25)),
      lower = sample(30, (t) => hull(2 * t - 1, 0.75))
    p.skin('paper', [upper, lower], { wrap: false, cap: false, color: s.color })
  } else {
    const paint = livery(s, 'fuselage')
    const stations = [...new Set([...sample(36, (t) => t), ...paint.stops(0, 1)])].sort((a, b) => a - b)
    p.skin(
      'fuselage',
      stations.map((t) => range(32, (i) => hull(2 * t - 1, i / 32))),
      {
        color: s.color,
        band: (i, j) =>
          i + 1 < stations.length
            ? (paint.at((stations[i]! + stations[i + 1]!) / 2) ?? (j >= 16 ? s.belly : undefined))
            : undefined,
      },
    )
    for (const x of [-0.82, -0.61, -0.23, 0, 0.32, 0.68, 0.85]) {
      p.guide('rib', close(range(36, (i) => hull(x, i / 36))))
      if (x !== 0 && x !== 0.32)
        p.line(
          'panel',
          sample(50, (t) => hull(x, t)),
          { pen: 'thin', lift: 0.007 },
        )
    }
    for (const sign of [1, -1]) {
      const t = sign > 0 ? 0 : 0.5
      for (const a of [0.003, 0.022])
        p.line(
          'stripe',
          sample(48, (i) => hull(-0.89 + 1.74 * i, t + sign * (a + 0.065 * i))),
          { pen: a > 0.01 ? 'thin' : 'accent', weight: a > 0.01 ? 1 : 2, lift: 0.007 },
        )
      for (let j = 0; j < 3; j++) {
        const u = -0.28 + 0.116 * j
        const cap = sample(20, (i) =>
          hull(u + Math.cos(tau * i) * 0.031, t + sign * (0.092 + 0.028 * Math.sin(i * tau))),
        )
        p.line('port', cap, { pen: 'line', lift: 0.009 })
      }
    }
    const canopy = p.child('canopy', [L * 0.376, 0.32 * r + 0.05 + E * 0.86, 0])
    const xp = L * 0.302,
      yp = r * 1.3,
      zp = 0.83 * r
    const surface = ellipsoid(
      canopy,
      'windshield',
      O,
      [xp, yp, zp],
      { color: s.glass, contact: true },
      [0, 0, -9],
      28,
      0.87,
    )
    for (const t of [0.25, 0.29, 0.37, 0.42, 0.45])
      canopy.line(
        'frames',
        sample(46, (i) => surface(i, t)),
        { pen: 'crease', lift: 0.01 },
      )
    canopy.guide(
      'arch',
      sample(36, (i) => surface(i, 0.25)),
    )
    if (s.engines === 'nose') nacelle(p.child('nose', [L - 0.32, 0.04, 0]), r * 0.79, true, s.trim)
  }
  for (const sign of [-1, 1]) {
    const shift: V = [0, 0, E * sign]
    foil(p.child(sign === 1 ? 'starboard' : 'port', shift), s, sign)
    foil(p.child(sign === 1 ? 'tail-a' : 'tail-b', mul(shift, 0.6)), s, sign, true)
    if (E) p.guide('assembly', [O, shift], 'landmarks', 'axis')
  }
  foil(p.child('fin', [0, E * 0.65, 0]), s, 1, true, true)
  p.pin('nose', hull(1, 0.25))
  p.pin('tail', hull(-1, 0.25))
  p.measure('envelope', {
    length: s.length,
    span: s.span,
    chord: s.chord,
    engines: s.engines,
    dihedral: s.dihedral,
  })
}
