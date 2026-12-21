import { z } from 'zod'
import { bodyFinish, cabinFinish, finishSchema } from './coachwork'
import { wheelEnvelope } from './wheel-envelope'
import { hex } from '../illustration/art'
import {
  type V,
  type P,
  placement,
  num,
  range,
  sample,
  add,
  lerp,
  mul,
  close,
  X,
  Y,
  Z,
  O,
  rad,
} from './space'
import { type Part } from './board'
import { box, ellipsoid, rod, ring, oval3 } from './forms'
import { sectionMesh, profile, surfacePoint, type Cut } from './sections'
import { ellipseInSquare, type Quad } from './draft'
export const vehicleItem = z
  .object({
    ...placement,
    type: z.literal('vehicle'),
    finish: finishSchema.optional(),
    purpose: z.enum(['coupe', 'delivery', 'expedition']).default('coupe'),
    wheelbase: num.min(2.3).max(6).default(3.6),
    track: num.min(1.2).max(3.4).default(2),
    tire: num.min(0.26).max(0.89).default(0.56),
    width: num.min(0.12).max(0.7).default(0.34),
    overhang: num.min(0.45).max(1.8).default(1.08),
    steer: num.min(-45).max(45).default(0),
    travel: num.min(0.015).max(0.3).default(0.08),
    clearance: num.min(0.08).max(0.8).default(0.24),
    spokes: z.number().int().min(3).max(16).default(5),
    tumblehome: num.min(0).max(34).default(18),
    motor: z.enum(['front', 'floor', 'rear']).default('floor'),
    seats: z.number().int().min(1).max(6).default(2),
    exploded: num.min(0).max(2).default(0),
    color: hex.default('#e9823a'),
    trim: hex.default('#314358'),
  })
  .strict()
export type Car = z.infer<typeof vehicleItem>

function wheel(p: Part, s: Car) {
  const r = s.tire,
    w = s.width / 2
  const tireProfile: P[] = [
    [-w, 0.68],
    [-w, 0.84],
    [-0.88 * w, 0.96],
    [-w * 0.59, 1],
    [w * 0.59, 1],
    [0.88 * w, 0.96],
    [w, 0.85],
    [w, 0.68],
    [0.84 * w, 0.62],
    [-0.84 * w, 0.62],
  ]
  const radial = (radius: number, z: number, t: number) =>
    oval3([0, 0, z], mul(X, r * radius), mul(Y, r * radius), t)
  p.skin(
    'tire',
    tireProfile.map(([z, k]) => range(40, (j) => radial(k, z, j / 40))),
    { color: '#39404b', loop: true, crease: 48 },
  )
  for (const y of [-0.48, 0.48])
    p.line(
      'groove',
      sample(52, (t) => radial(1.002, y * w, t)),
      { pen: 'thin', lift: 0.002 },
    )
  p.guide(
    'wheel-square',
    close([
      [-r, -r, w],
      [r, -r, w],
      [r, r, w],
      [-r, r, w],
    ]),
  )
  p.guide(
    'axle',
    [
      [0, 0, -w - 0.2],
      [0, 0, w + 0.2],
    ],
    'landmarks',
    'axis',
  )
  p.guide(
    'diameter',
    [
      [0, -r, w],
      [0, r, w],
    ],
    'landmarks',
    'bone',
  )
  p.guide(
    'rim',
    sample(48, (t) => radial(1, w, t)),
  )
  const q = [
    [-r, -r, w],
    [r, -r, w],
    [r, r, w],
    [-r, r, w],
  ] as V[]
  if (!p.cam.curved) {
    const v = p.vector(Z)
    if (
      Math.abs(
        v[0] * p.cam.toEye(p.world([0, 0, w]))[0] +
          v[1] * p.cam.toEye(p.world([0, 0, w]))[1] +
          v[2] * p.cam.toEye(p.world([0, 0, w]))[2],
      ) > 1e-6
    ) {
      const e = ellipseInSquare(q.map(p.plot) as Quad)
      p.measure('conic', { center: e.center, hub: e.hub, degree: e.degree })
    }
  }
  rod(
    p,
    'brake',
    [0, 0, -w * 0.8],
    [0, 0, w * 0.72],
    r * 0.67,
    r * 0.67,
    { color: s.finish ? s.trim : '#66717a', weight: 0.52 },
    32,
  )
  for (const sign of [-1, 1]) {
    const z = w * sign * 0.85
    const hoop = ([x, t]: P) => range(36, (j) => radial(t, x, j / 36))
    p.skin(
      'alloy',
      (
        [
          [z, 0.58],
          [w * sign, 0.61],
          [w * sign, 0.68],
          [z * 0.78, 0.7],
        ] as P[]
      ).map(hoop),
      { color: '#e4dfc6', loop: true, weight: 0.57 },
    )
    if (s.finish) {
      const edge = w * sign
      p.line(
        'rim-outer',
        sample(52, (t) => radial(0.824, edge, t)),
        { pigment: s.finish.bright, weight: 1.3, lift: 0.0024 },
      )
      p.line(
        'rim-seam',
        sample(52, (t) => radial(0.758, edge, t)),
        { pen: 'thin', lift: 0.0024 },
      )
      p.skin(
        'bearing',
        [hoop([edge * 0.86, 0.238]), hoop([edge * 1.09, 0.217]), hoop([edge * 1.12, 0.177])],
        { color: s.finish.bright, band: (i) => (i === 0 ? s.trim : undefined), weight: 0.74 },
      )
    }
    for (let i = 0; i < s.spokes; i++) {
      const a = i / s.spokes,
        pt = (d: number, t: number) => radial(d, z * 1.04, a + t / s.spokes)
      const vs = s.finish
        ? [pt(0.161, -0.167), pt(0.595, -0.13), pt(0.608, -0.034), pt(0.648, 0.22), pt(0.172, 0.166)]
        : [pt(0.12, -0.14), pt(0.59, -0.05), pt(0.63, 0.08), pt(0.12, 0.22)]
      p.mesh('spoke-' + i, vs, [vs.map((_, k) => k)], { color: '#ebdec3', pen: 'thin' })
    }
  }
  const extension = s.finish ? 1.162 : 1.04,
    size = r * (s.finish ? 0.15 : 0.19)
  rod(
    p,
    'hub',
    [0, 0, -w * extension],
    [0, 0, w * extension],
    size,
    size,
    { color: s.color, weight: 0.68 },
    18,
  )
  p.pin('center', O)
}
export function drawVehicle(p: Part, s: Car) {
  const { track, overhang, tire: r, wheelbase, travel, exploded: e, clearance: base } = s
  const L = wheelbase / 2,
    F = L + overhang,
    w = track / 2 + s.width * 0.49,
    xp = s.purpose === 'expedition',
    van = s.purpose === 'delivery'
  if (wheelbase <= 2 * (r + travel) + 0.35)
    throw Error('Wheel envelopes intersect. Increase wheelbase or reduce the tire.')
  if (overhang < r + travel + 0.02) p.warn('The wheel wells break through the end of the body.')
  const envelope = wheelEnvelope(r, s.width, travel, s.steer),
    rear = wheelEnvelope(r, s.width, travel, 0)
  const cutR = envelope.radius + 0.033,
    rearR = rear.radius + 0.033
  if (cutR + rearR >= wheelbase - 0.12)
    throw Error('Steering and suspension leave no room between the wheel openings.')
  if (overhang < cutR) p.warn('The front wheel well extends past the end of the body.')
  const belt = Math.max(r + cutR + 0.152, base + 0.76) + (xp ? 0.14 : 0)
  const greenhouseHeight = van ? 1.12 : xp ? 0.92 : 0.67
  const { lateral } = envelope
  p.measure('wheel-envelope', {
    front: envelope,
    rear,
    clearance: cutR - envelope.radius,
    between: track - 2 * lateral,
  })
  p.measure('package', {
    wheelbase,
    track,
    groundClearance: base,
    turnHalfWidth: lateral,
    wellRadius: cutR,
    rearRadius: rearR,
    steer: s.steer,
    travel,
    belt,
    roof: belt + greenhouseHeight,
    motor: s.motor,
    seats: s.seats,
  })
  if (track < 2 * lateral + 0.36) p.warn('Steering leaves little room between the front tires.')
  if (base >= r + 0.12) p.warn('High body floor. Check the suspension link to each hub.')
  if ((s.seats > 2 && wheelbase < 3.4) || (s.seats > 4 && !van))
    p.warn('Check passenger knee room against the selected package.')
  const axles = [-L, L]
  for (const x of axles) {
    p.guide(
      'axle',
      [
        [x, r, -w - e],
        [x, r, w + e],
      ],
      'landmarks',
      'axis',
    )
    for (const sign of [-1, 1]) {
      const at: V = [x, r, sign * (track / 2 + e)]
      const child = p.child((x < 0 ? 'rear' : 'front') + (sign < 0 ? '-far' : '-near'), at, [
        x > 0 ? s.steer : 0,
        0,
        0,
      ])
      wheel(child, s)
      p.guide(
        'suspension',
        [
          [x, r, (sign * track) / 2],
          [x, r + travel, (sign * track) / 2],
        ],
        'landmarks',
        'bone',
      )
      const clearance = x < 0 ? rearR : cutR
      p.guide(
        'well',
        sample(32, (t) => [
          x + clearance * Math.cos(t * Math.PI),
          r + clearance * Math.sin(t * Math.PI),
          w * sign,
        ]),
        'forms',
        'under',
      )
      const [dx, dy] = (x < 0 ? rear : envelope).witness
      p.guide(
        'reach',
        [
          [x, r, sign * w],
          [x + dx, r + dy, sign * w],
        ],
        'landmarks',
        'accent',
      )
      child.pin('contact', [0, -r, 0])
      p.pin(child.prefix + 'spring-top', [x, r + travel, sign * (track / 2 + e)])
    }
  }
  const corners: V[] = [
    [-F, 0, -w],
    [F, 0, -w],
    [F, 0, w],
    [-F, 0, w],
  ]
  p.guide('footprint', close(corners), 'forms', 'under')
  p.guide(
    'axis',
    [
      [-F, 0, 0],
      [F, 0, 0],
    ],
    'gesture',
    'axis',
  )
  for (const pt of corners) p.guide('projection', [pt, add(pt, Y, belt)], 'forms', 'ghost')
  // Package volumes are evidence for the silhouette. Leave the driver visible
  // in the construction layer even when the outer shell occludes the seats.
  const seat = van ? L * 0.55 : 0
  for (let i = 0; i < s.seats; i++) {
    const cx = seat - 0.76 * Math.floor(i / 2),
      cz = s.seats === 1 ? 0 : (i % 2 ? 1 : -1) * w * 0.38
    const hip: V = [cx, base + 0.47, cz],
      head: V = [cx - 0.16, belt + greenhouseHeight * 0.51, cz]
    p.pin('hip-' + i, hip)
    p.guide(
      'driver',
      [head, hip, [cx + 0.54, base + 0.6, cz], [cx + 0.81, base + 0.16, cz]],
      'landmarks',
      'bone',
      1.25,
    )
    p.guide('head', close(ring(head, mul(X, 0.155), mul(Y, 0.18), 20)), 'landmarks', 'bone')
  }
  const motor: V = [
    s.motor === 'front' ? L : s.motor === 'rear' ? -L : 0,
    base + (s.motor === 'floor' ? 0.1 : 0.38),
    0,
  ]
  p.pin('motor', motor)
  const hw = s.motor === 'floor' ? L * 0.66 : 0.36,
    hh = s.motor === 'floor' ? 0.09 : 0.26
  p.guide(
    'motor',
    close([
      add(motor, [-hw, -hh, 0]),
      add(motor, [hw, -hh, 0]),
      add(motor, [hw, hh, 0]),
      add(motor, [-hw, hh, 0]),
    ]),
    'landmarks',
    'accent',
  )
  const height = profile([
    [-F, belt * 0.85],
    [-L, belt + 0.04],
    [-0.3 * L, belt],
    [0.55 * L, belt],
    [L, belt + 0.02],
    [F, belt * (van ? 0.92 : 0.74)],
  ])
  const breadth = profile([
    [-F, w * 0.76],
    [-F + 0.27, w * 0.97],
    [-L, w],
    [0, w * 0.96],
    [L, w],
    [F - 0.29, w * 0.96],
    [F, w * 0.65],
  ])
  const floor = (x: number) => base + (Math.abs(x) > L ? 0.15 * Math.pow((Math.abs(x) - L) / overhang, 3) : 0)
  const power = xp || van ? 0.35 : 0.54
  const row = (x: number, t: number) =>
    surfacePoint({ x, high: height(x), low: floor(x), offset: 0, halfWidth: breadth(x), power }, t)
  const skin = sample(52, (t) => range(36, (i) => row(lerp(-F, F, t), i / 36)))
  const cuts: Cut[] = axles.map((x) => ({
    kind: 'bore',
    point: [x, r, 0],
    axis: Z,
    radius: x < 0 ? rearR : cutR,
  }))
  sectionMesh(p, 'coachwork', skin, cuts, { color: s.color, crease: 55 })
  for (const x of [-L, 0, L])
    p.guide(
      'rib',
      sample(40, (t) => row(x, t)),
      'forms',
      'under',
    )
  p.guide(
    'hood',
    sample(40, (t) => row(lerp(-F, F, t), 0.25)),
    'gesture',
    'accent',
  )
  for (const sign of [-1, 1]) {
    const side = (t: number) => (sign > 0 ? t : 0.5 - t)
    const beltLine = sample(72, (t) => row(lerp(-F + 0.17, F - 0.24, t), side(0.095 + 0.032 * t)))
    let run: V[] = []
    for (const q of beltLine) {
      if (axles.some((x) => Math.hypot(q[0] - x, q[1] - r) < cutR)) {
        if (run.length > 1) p.line('beltline', run, { pen: 'crease', lift: 0.012 })
        run = []
      } else run.push(q)
    }
    if (run.length > 1) p.line('beltline', run, { pen: 'crease', lift: 0.012 })
    const end = L - cutR - 0.08
    p.line(
      'rocker',
      sample(24, (t) => row(lerp(-end, end, t), side(-0.105))),
      { pen: 'line', lift: 0.014 },
    )
    const hinge = van ? end * 0.92 : end * 0.7
    for (const x of [hinge, -end * 0.81])
      p.line(
        'door',
        sample(15, (t) => row(x, side(lerp(-0.104, 0.12, t)))),
        { pen: 'thin', lift: 0.012 },
      )
    p.line(
      'handle',
      sample(6, (t) => row(-end * 0.7 + 0.29 * t, side(0.062))),
      { pen: 'dark', lift: 0.018 },
    )
    if (s.finish) continue
    const lamp: V = [F - 0.012, belt * 0.544, sign * w * 0.51]
    ellipsoid(
      p,
      'lamp',
      lamp,
      [0.108, 0.083, w * 0.186],
      { color: '#f9ebbb', weight: 0.72, contact: true },
      [0, 0, 0],
      12,
      0.6,
    )
    box(p, 'tail-light', [-F, belt * 0.56, sign * w * 0.52], [0.045, 0.13, w * 0.3], {
      color: '#b73c2c',
      weight: 0.65,
    })
  }
  if (s.finish)
    bodyFinish(
      p,
      s,
      s.finish,
      { L, F, w, belt, front: cutR, rear: rearR, lateral },
      { height, floor, breadth, power },
    )
  else {
    const grille = add([F, 0, 0], Y, base + 0.22)
    ellipsoid(p, 'intake', grille, [0.045, 0.14, w * 0.42], { color: s.trim, contact: true }, O, 16, 0.51)
    for (const t of [-0.28, -0.14, 0, 0.14, 0.28])
      p.line('grille', [add(grille, [0.046, -0.095, w * t]), add(grille, [0.046, 0.095, w * t])], {
        pen: 'thin',
        lift: 0.012,
      })
  }
  const glass = p.child('greenhouse', [0, e * 0.8, 0])
  const x0 = van ? -F + 0.12 : xp ? -F + 0.38 : -L - 0.18,
    x1 = van ? L + 0.46 : L * 0.75
  const top = greenhouseHeight + belt - 0.04
  const inset = Math.tan(s.tumblehome * rad) * greenhouseHeight
  const lower = w * 0.86,
    upper = lower - inset
  if (upper < 0.21) throw Error('Excessive tumblehome for this track')
  const fore = x1 - (van ? 0.46 : xp ? 0.57 : 0.93),
    aft = x0 + (van ? 0.16 : xp ? 0.26 : 0.95)
  if (fore <= aft + 0.1) throw Error('Adjust the wheelbase to leave room for the roof')
  if (e)
    p.guide(
      'roof-lift',
      [
        [0, belt, 0],
        [0, belt + e * 0.8, 0],
      ],
      'landmarks',
      'axis',
    )
  if (s.finish) {
    cabinFinish(glass, s, s.finish, { x0, x1, fore, aft, lower, upper, top, belt })
    return
  }
  const frame = (t: number, z: number): V => [
    lerp(x0, aft, t),
    lerp(belt - 0.17, top, t),
    z * lerp(lower, upper, t),
  ]
  const roof = (x: number, z: number): V => [x, top + 0.064 * (1 - z * z), z * upper]
  const baseGlass = (a: number, t: number, sign: number): V => [
    lerp(lerp(x0, aft, t), lerp(x1, fore, t), a),
    lerp(belt - 0.17, top, t),
    sign * lerp(lower, upper, t),
  ]
  const rail = (t: number): V[] => [frame(t, -1), baseGlass(1, t, -1), baseGlass(1, t, 1), frame(t, 1)]
  glass.skin('glass', [rail(0), rail(1)], { color: '#6795a1', contact: true, crease: 30 })
  glass.skin(
    'roof',
    [-0.03, 1.03].map((t) => sample(12, (u) => roof(lerp(aft, fore, t), u * 2 - 1))),
    { wrap: false, cap: false, color: s.color, weight: 0.8 },
  )
  for (const sign of [-1, 1]) {
    for (const x of [0, van ? 0.68 : 0.49, 1]) {
      const l = baseGlass(x, 0, sign),
        h = baseGlass(x, 1, sign)
      rod(glass, 'pillar', l, h, x === 0.49 ? 0.037 : 0.052, 0.034, { color: s.color, weight: 0.68 }, 8)
      glass.guide('pillar', [l, h], 'landmarks', 'bone')
    }
    glass.guide(
      'roof',
      [frame(0, sign), frame(1, sign), baseGlass(1, 1, sign), baseGlass(1, 0, sign)],
      'gesture',
      'accent',
    )
    const mount = baseGlass(0.96, 0.27, sign),
      pod = add(mount, [0, 0.08, sign * 0.235])
    rod(glass, 'mirror-stem', mount, pod, 0.025, 0.025, { color: s.trim, weight: 0.5 }, 8)
    ellipsoid(glass, 'mirror', pod, [0.125, 0.066, 0.08], { color: s.trim, weight: 0.6 }, O, 12)
  }
}
