import {anklePoint,handGuides,footGuides} from './extremity-guides'
import { z } from 'zod'
import { drawShoe, shoeStyle } from './footwear'
import { pinName } from './keys'
import { aimDigit, type Contact, type FingerAngles } from './grip'
import { type GraspContact, handleAt, curlAround, fitPad, padGap } from './grasp'
import { hex } from '../illustration/art'
import { type Part } from './board'
import {
  type V,
  type P,
  clamp,
  vec,
  placement,
  num,
  X,
  Y,
  Z,
  O,
  add,
  sub,
  mul,
  norm,
  perpendicular,
  turn,
  mix,
  dist,
  close,
  range,
  sample,
  spline,
  cross,
  lerp,
  tau,
} from './space'
import { ring, mass, ellipsoid, signPow } from './forms'
import { profile } from './sections'

const joint = num.min(-28).max(110),
  flex = z.tuple([joint, joint, joint])
const side = z.enum(['left', 'right']).default('left')
const color = hex.default('#dcaa87')
const goal = z.union([vec, z.object({ pin: pinName, offset: vec.default([0, 0, 0]) }).strict()]).optional()
const touch = z.object({ thumb: goal, index: goal, middle: goal, ring: goal, little: goal }).strict()
type PinTarget = Exclude<z.output<typeof goal>, V | undefined>
export const handStyle = z
  .object({
    side,
    color,
    touch: touch.optional(),
    grasp: z
      .object({ radius: num.min(0.055).max(0.16) })
      .strict()
      .optional(),
    thumbRoll: num.min(-85).max(85).optional(),
    // Optional exposed fingertips on a partial glove. The trim follows
    // the cross-section on the first phalanx of each articulated digit.
    fingertips: z.object({ color: hex, trim: hex }).strict().optional(),
    spread: num.min(-0.3).max(2).default(1),
    cup: num.min(0).max(1).default(0.3),
    bends: z.tuple([flex, flex, flex, flex]).default([
      [8, 14, 6],
      [12, 17, 8],
      [16, 24, 12],
      [21, 27, 14],
    ]),
    thumb: z.tuple([num.min(-12).max(125), num.min(-20).max(70), joint, joint]).default([19, 36, 17, 13]),
  })
  .strict()
export const handItem = z.object({ ...placement, type: z.literal('hand'), ...handStyle.shape }).strict()
export const footStyle = z
  .object({
    side,
    color,
    shoe: shoeStyle.optional(),
    arch: num.min(0).max(1.5).default(1),
    load: num.min(0).max(1).default(0.75),
    toes: z.tuple([joint, joint, joint, joint, joint]).default([0, 9, 12, 15, 19]),
  })
  .strict()
export const footItem = z.object({ ...placement, type: z.literal('foot'), ...footStyle.shape }).strict()
export type HandStyle = z.infer<typeof handStyle>
export type FootStyle = z.infer<typeof footStyle>

function sectionGuide(p: Part, id: string, ps: V[]) {
  p.guide(id, close(ps), 'forms', 'under')
}
// Sample the same two triangles that Part.skin uses. Nail beds and creases
// then remain on the visible face, including extreme bends and side views.
function surfaceLine(rows: V[][], t: number, angle: number) {
  const n = rows[0]!.length,
    u = clamp(t, 0, rows.length - 1),
    i = Math.min(Math.floor(u), rows.length - 2)
  const v = (angle - Math.floor(angle)) * n,
    j = Math.floor(v)
  const a = rows[i]![j]!,
    b = rows[i]![(j + 1) % n]!,
    c = rows[i + 1]![(j + 1) % n]!,
    d = rows[i + 1]![j]!
  const x = v - j,
    y = u - i
  return x > y ? add(add(a, sub(b, a), x - y), sub(c, a), y) : add(add(a, sub(c, a), x), sub(d, a), y - x)
}
function soften(rows: V[][]) {
  const result: V[][] = []
  for (const [i, row] of rows.entries()) {
    const a = rows[i - 1],
      b = rows[i + 1]
    result.push(a && b ? row.map((v, j) => mix(v, mix(a[j]!, b[j]!), 0.36)) : row)
    if (b) result.push(row.map((v, j) => mix(v, b[j]!)))
  }
  return result
}
/** Sweep transverse sections along an articulated digit. Joint sections use
 * the angular bisector. The palm-side pads bulge between knuckles. */
export function digitGeometry(nodes: V[], hint: V, r: number, small: boolean, toe: boolean) {
  const last = nodes.length - 1,
    dirs = nodes.slice(1).map((q, i) => norm(sub(q, nodes[i]!)))
  const axis = (i: number) =>
    i === 0 ? dirs[0]! : i === last ? dirs[last - 1]! : norm(add(dirs[i - 1]!, dirs[i]!))
  const sections: V[][] = [],
    hinges: number[] = [],
    n = small ? 8 : 16
  function loop(q: V, dir: V, w: number, h: number, pad = 0) {
    const u = perpendicular(dir, hint),
      v = norm(cross(u, dir))
    return ring(add(q, v, pad * r), mul(u, w * r), mul(v, h * r), n, toe ? 0.69 : 0.82)
  }
  for (let i = 0; i < last; i++) {
    const a = nodes[i]!,
      b = nodes[i + 1]!,
      d = dirs[i]!,
      w = 1 - 0.065 * i
    if (i === 0) {
      sections.push(loop(add(a, d, -r * 1.18), d, 0.56, 0.52))
      sections.push(loop(add(a, d, -r * 0.53), d, 0.92, 0.86))
    }
    hinges.push(sections.length)
    sections.push(loop(a, axis(i), w * 1.03, w, 0.01))
    if (!small || i === 0) sections.push(loop(mix(a, b, 0.24), d, w * 0.91, w * 0.92, 0.02))
    sections.push(loop(mix(a, b, 0.58), d, w * 0.96, w * 1.06, 0.07))
    if (i < last - 1) {
      sections.push(loop(mix(a, b, 0.82), d, w * 0.91, w * 0.94, 0.024))
    } else {
      sections.push(loop(mix(a, b, 0.82), d, w * 0.84, w * 0.88, 0.06))
      if (!small) sections.push(loop(mix(a, b, 0.93), d, w * 0.65, w * 0.66, 0.035))
      sections.push(loop(b, d, w * 0.34, w * 0.41, 0.01))
    }
  }
  const skin = small ? sections : soften(sections)
  return { axis, loop, skin, hinges, last }
}
function digit(
  p: Part,
  id: string,
  nodes: V[],
  hint: V,
  r: number,
  color: string,
  small: boolean,
  toe = false,
  tips?: HandStyle['fingertips'],
  covered = false,
) {
  const { axis, loop, skin, hinges, last } = digitGeometry(nodes, hint, r, small, toe)
  p.guide(id + '-bones', nodes, 'landmarks', 'bone')
  p.measure(
    id + '-lengths',
    nodes.slice(1).map((q, i) => dist(q, nodes[i]!) * p.size),
  )
  for (const [i, q] of nodes.entries()) {
    p.pin(id + '-' + i, q)
    if (i < last) {
      if (p.want('landmarks')) p.dot(id + '-joint', p.plot(q), 'landmarks', 'bone', 0.0045)
      sectionGuide(p, id + '-wrap', loop(q, axis(i), 1, 0.96))
    }
  }
  if (covered) {
    p.guide(id + '-flow', spline(nodes), 'gesture', 'bone')
    return
  }
  const edge = small ? 2 : 6,
    hem = small ? 1 : 2
  if (!small) {
    const onSkin = (along: number, turn: number) => surfaceLine(skin, along * 2, turn)
    for (const k of hinges.slice(1)) {
      for (const side of [0.25, 0.75]) {
        const span = side === 0.25 ? 0.22 : 0.18
        for (const end of [0, 1]) {
          const points = sample(26, (t) => {
            const arc = (t - 0.5) * 2
            const shift = end ? -0.52 + 0.066 * arc : 0.12 * arc
            return onSkin(k + shift + 0.25 * arc ** 2, side + arc * span * (end ? 0.64 : 1))
          })
          p.line(id + '-crease', points, {
            pen: end ? 'thin' : 'crease',
            weight: end ? 0.7 : 0.91,
            lift: 0.00058,
          })
        }
      }
    }
    const last = hinges.at(-1)!
    const nail = ([x, y]: P) => onSkin(last + y, 0.75 + x)
    const slit = ([x, y]: V) => nail([x, y])
    const bed = spline(
      [
        [-0.096, 3.32, 0],
        [-0.11, 2.06, 0],
        [-0.083, 1.42, 0],
        [-0.02, 1.27, 0],
        [0.067, 1.33, 0],
        [0.103, 1.79, 0],
        [0.099, 2.65, 0],
        [0.084, 3.22, 0],
        [0.012, 3.38, 0],
        [-0.074, 3.3, 0],
      ],
      6,
      true,
    )
    p.line(id + '-nail', bed.map(slit), { pen: 'crease', weight: 1.06, lift: 0.00064 })
    p.line(
      id + '-bed',
      sample(24, (t) => nail([-0.089 + 0.178 * t, 2.93 + 0.11 * Math.sin(Math.PI * t)])),
      { pen: 'thin', weight: 0.78, lift: 0.00047 },
    )
  }
  p.skin(id, skin, {
    color,
    weight: small ? 0.58 : 0.86,
    band: tips ? (i) => (i < edge ? color : i < edge + hem ? tips.trim : tips.color) : undefined,
  })
  if (tips)
    for (const k of [edge, edge + hem])
      p.line(id + '-hem', close(skin[k]!), { pen: 'crease', lift: 0.0008, weight: 0.8 })
  p.guide(id + '-flow', spline(nodes), 'gesture', 'bone')
  if (p.want('anatomy')) {
    const tendon = nodes.map((q, i) => add(q, norm(cross(perpendicular(axis(i), hint), axis(i))), -r * 0.95))
    p.guide(id + '-extensor', spline(tendon), 'anatomy', 'muscle')
  }
}
export function thumbGeometry(thumb: { root: V; axis: V; joints: V[] }, sign: number, s: HandStyle, small: boolean) {
  const dir = norm(sub(thumb.joints[0]!, thumb.root))
  const x = perpendicular(dir, small && s.thumbRoll === undefined ? mul(thumb.axis, -sign) : thumb.axis),
    v = norm(cross(x, dir))
  const thenar = (
    [
      [0, 0.056],
      [0.24, 0.099],
      [0.62, 0.085],
      [1, 0.058],
    ] as P[]
  ).map(([t, r]) => ring(mix(thumb.root, thumb.joints[0]!, t), mul(x, r), mul(v, r * 0.93), small ? 8 : 14))
  const roll = s.thumbRoll ?? (small ? 0 : 26)
  return { thenar, hint: turn(x, dir, sign * roll) }
}
export function handSkeleton(s: HandStyle, resolve?: (p: PinTarget) => V, small = false, splay?: readonly [number,number,number,number]) {
  if (s.grasp && s.touch) throw Error('Choose a cylindrical grasp or fingertip targets on one hand')
  const handle = s.grasp && handleAt(s.grasp.radius, s.cup)
  const pads: GraspContact[] = []
  const sign = s.side === 'left' ? -1 : 1
  const names = ['index', 'middle', 'ring', 'little'] as const
  const contacts: Contact[] = []
  const target = (id: keyof z.output<typeof touch>) => {
    const t = s.touch?.[id]
    if (!t || Array.isArray(t)) return t
    if (!resolve) throw Error('A target pin needs a drawing frame')
    return resolve(t)
  }
  const report = (finger: string, tip: V, goal: V, angles: FingerAngles) => {
    const error = dist(tip, goal)
    contacts.push({ finger, target: goal, angles, error, within: error < 0.0001 })
  }
  const fingers = range(4, (i) => {
    const root: V = [
      sign * [0.153, 0.048, -0.06, -0.155][i]!,
      [0.484, 0.503, 0.483, 0.448][i]!,
      (handle ? [0.004, -0.014, 0.002, 0.02] : [0.004, -0.014, 0.003, 0.034])[i]! * (1 + s.cup),
    ]
    const total = [0.456, 0.5, 0.465, 0.367][i]!
    const lengths = [9, 6, 4].map((n) => (n * total) / 19) as V
    const seed: FingerAngles = [splay?.[i] ?? sign * [-10, -2, 5, 15][i]! * s.spread, ...s.bends[i]!]
    const id = names[i]!,
      aim = target(id)
    const r = [0.051, 0.053, 0.049, 0.043][i]!
    const chain = (angles: FingerAngles) => {
      const [splay, ...flexion] = angles
      const lateral = turn(X, Z, splay),
        forward = turn(Y, Z, splay)
      const joints = [root]
      let bend = 0
      for (const [k, l] of lengths.entries()) {
        bend += flexion[k]!
        joints.push(add(joints[k]!, turn(forward, lateral, bend), l))
      }
      return { id, joints, lateral, r }
    }
    let angles = aim ? aimDigit(sub(aim, root), lengths, seed) : seed
    if (handle) {
      const pad = fitPad(id, curlAround(handle, root, lengths, r), (a) => {
        const { joints, lateral } = chain(a)
        return padGap(handle, digitGeometry(joints, lateral, r, small, false).skin)
      })
      pads.push(pad)
      angles = pad.angles
    }
    const result = chain(angles)
    if (aim) report(id, result.joints[3]!, aim, angles)
    return result
  })
  const root: V = [0.119 * sign, 0.131, 0.029],
    aim = target('thumb')
  const chain = (angles: FingerAngles) => {
    const [opp, spread, mcp, ip] = angles
    const thumbBase = turn(turn(Y, Z, -sign * (spread + 14)), Y, -sign * opp)
    const axis = turn([0, 0, sign], Y, -sign * opp)
    const m = add(root, thumbBase, 0.213)
    const knuckle = add(m, turn(thumbBase, axis, mcp), 0.154)
    const tip = add(knuckle, turn(thumbBase, axis, mcp + ip), 0.103)
    return { root, axis, joints: [m, knuckle, tip] }
  }
  let angles = aim ? aimDigit(sub(aim, root), [0.213, 0.154, 0.103], s.thumb, true, sign) : s.thumb
  if (handle) {
    const pad = fitPad(
      'thumb',
      [
        51 + 267 * (handle.radius - 0.055) + 545 * Math.max(0, handle.radius - 0.1),
        48,
        clamp(14 - 250 * (handle.radius - 0.09), 0, 19),
        23,
      ],
      (a) => {
        const thumb = chain(a)
        const { thenar, hint } = thumbGeometry(thumb, sign, s, small)
        const bulb = padGap(handle, thenar)
        const pad = padGap(handle, digitGeometry(thumb.joints, hint, 0.066, small, false).skin)
        return bulb.clearance < pad.clearance ? bulb : pad
      },
    )
    pads.push(pad)
    angles = pad.angles
  }
  const thumb = chain(angles)
  if (aim) report('thumb', thumb.joints[2]!, aim, angles)
  return { sign, contacts, fingers, thumb, handle, pads }
}
export function drawHand(p: Part, s: HandStyle, small = false) {
  const model=handSkeleton(
    s,
    ({ pin, offset }) => p.resolvePin(pin, offset, 'Touch'),
    small,
  )
  const { sign, fingers, thumb, contacts, handle, pads }=model
  if (handle) {
    const { center, radius } = handle
    p.pin('grip', center)
    p.child('grip', center, O, radius).pin('axis', O)
    p.guide('grip-span', [add(center, X, -0.34), add(center, X, 0.34)], 'landmarks', 'accent')
    for (const x of [-0.218, 0.218])
      sectionGuide(p, 'grip-cross', ring(add(center, X, x), mul(Y, radius), mul(Z, radius), 32))
    for (const pad of pads) {
      p.pin(pad.finger + '-pad', pad.point)
      p.dot(pad.finger + '-contact', p.plot(pad.point), 'landmarks', 'accent', 0.006)
      if (Math.abs(pad.clearance) > 0.00001)
        p.warn(p.prefix + pad.finger + ' cannot fit the handle with the current grip')
    }
    p.measure('grasp', {
      radius: radius * p.size,
      pads: pads.map(({ finger, angles, clearance }) => ({ finger, angles, clearance: clearance * p.size })),
    })
  }
  for (const c of contacts) {
    const tip = c.finger === 'thumb' ? thumb.joints[2]! : fingers.find((f) => f.id === c.finger)!.joints[3]!
    p.measure(c.finger + '-contact', c)
    p.pin(c.finger + '-target', c.target)
    p.dot(c.finger + '-goal', p.plot(c.target), 'landmarks', 'accent', 0.006)
    if (!c.within) {
      p.guide(c.finger + '-miss', [tip, c.target], 'landmarks', 'accent', 1.32)
      p.warn(
        p.prefix +
          c.finger +
          ' cannot reach the fingertip target. Miss ' +
          c.error.toFixed(5) +
          ' hand lengths.',
      )
    }
  }
  // The metacarpal arch rises behind the middle finger. The finger web
  // advances on the palm side, so the palm and the back have different lengths.
  const row = (y: number, width: number, depth: number, web: number) => {
    const n = small ? 12 : 24
    return range(n, (i) => {
      const t = (i / n) * tau,
        x = signPow(Math.cos(t), 0.72),
        z = signPow(Math.sin(t), 0.76)
      const arch = 0.04 * (x - 0.16 * sign) ** 2 - 0.02 + s.cup * 0.044 * x * x
      return [x * width, y - web * (x - 0.22 * sign) ** 2 + ((0.021 * web) / 0.03) * z, arch + z * depth] as V
    })
  }
  const palm = [
    row(-0.016, 0.139, 0.074, 0),
    row(0.092, 0.154, 0.084, 0.006),
    row(0.189, 0.18, 0.09, 0.008),
    row(0.336, 0.21, 0.087, 0.013),
    row(0.447, 0.212, 0.083, 0.026),
    row(0.492, 0.193, 0.074, 0.027),
    row(0.51, 0.174, 0.052, 0.026),
  ]
  if (!small) palm.unshift(row(-0.136, 0.146, 0.083, 0), row(-0.071, 0.142, 0.076, 0))
  handGuides(p,model,palm)
  p.skin('palm', palm, { color: s.color, weight: small ? 0.63 : 0.94 })
  for (const i of [0, palm.length - 4, palm.length - 1]) sectionGuide(p, 'palm-cross', palm[i]!)
  const carpals: V = [0, 1 / 12, -0.008]
  mass(p, 'carpus', carpals, [0.133, 0.084, 0.079], O, 'forms')
  const arc = fingers.map((f) => f.joints[0]!)
  p.guide('knuckle-arc', spline(arc), 'landmarks', 'accent', 1.3)
  p.guide('finger-arc', spline(fingers.map((f) => f.joints[3]!)), 'gesture', 'accent')
  p.guide(
    'carpal-bridge',
    spline([
      [-0.151, 0.15, 0.025],
      [0, 0.15, -0.081],
      [0.151, 0.15, 0.025],
    ]),
    'landmarks',
    'bone',
  )
  p.pin('wrist', O)
  p.pin('metacarpals', [0, 1 / 6, 0])
  p.measure('division', {
    wristToCarpus: 1 / 6,
    metacarpus: 1 / 3,
    middleFinger: 0.5,
    segmentRatio: [9, 6, 4],
  })
  for (const [i, f] of fingers.entries()) {
    const a: V = [f.joints[0]![0] * 0.6, 0.134, -0.02],
      b = f.joints[0]!
    p.guide(f.id + '-ray', [a, b], 'landmarks', 'bone')
    digit(p, f.id, f.joints, f.lateral, f.r, s.color, small, false, s.fingertips)
    const tendon = [add(a, [0, 0, -0.062]), add(mix(a, b, 0.8), [0, 0, -0.07]), add(b, [0, 0, -0.061])]
    p.guide(f.id + '-tendon', tendon, 'anatomy', 'muscle')
    if (!small) p.line(f.id + '-cord', spline(tendon), { pen: 'thin', weight: 0.73, lift: 0.006 })
    if (i < 3) {
      const c = fingers[i + 1]!.joints[0]!,
        mid = add(mix(b, c), [0, 0.021, 0.031])
      p.guide(f.id + '-web', [b, mid, c], 'forms', 'bone')
    }
  }
  p.pin('thumb-cmc', thumb.root)
  p.guide('thumb-wedge', [thumb.root, thumb.joints[0]!, arc[0]!, thumb.root], 'forms', 'bone')
  const web = sample(8, (t) => {
    const a = mix(thumb.root, thumb.joints[0]!, t),
      b = mix([0.115 * sign, 0.212, 0], arc[0]!, t)
    return sample(8, (u) =>
      add(mix(a, b, u), [
        sign * 0.034 * Math.sin(u * Math.PI),
        -0.061 * Math.sin(u * Math.PI) * t,
        0.043 * Math.sin(t * Math.PI),
      ]),
    )
  })
  if (handle)
    p.measure('grasp-seat', {
      palm: padGap(handle, palm).clearance * p.size,
      web: padGap(handle, web, false).clearance * p.size,
    })
  p.skin('thumb-web', web, { wrap: false, cap: false, color: s.color, weight: 0.71 })
  const { thenar, hint } = thumbGeometry(thumb, sign, s, small)
  p.skin('thenar', thenar, { color: s.color, weight: 0.74 })
  digit(p, 'thumb', thumb.joints, hint, 0.066, s.color, small, false, s.fingertips)
  const trace = (name: string, vs: V[]) => p.guide(name, spline(vs, 6, true), 'anatomy', 'muscle')
  trace('thenar', [
    [0.029 * sign, 0.105, 0.082],
    [0.1 * sign, 0.087, 0.09],
    thumb.joints[0]!,
    [0.09 * sign, 0.313, 0.08],
  ])
  trace('hypothenar', [
    [-0.132 * sign, 0.077, 0.077],
    [-0.06 * sign, 0.149, 0.063],
    [-0.094 * sign, 0.392, 0.093],
    [-0.177 * sign, 0.237, 0.102],
  ])
  trace('first-interosseous', [thumb.joints[0]!, [sign * 0.162, 0.223, -0.051], arc[0]!])
  if (!small) {
    const crease = (points: P[]) =>
      p.line(
        'palm-crease',
        spline(points.map(([x, y]) => [sign * x, y, 0.072 + (((0.053 * x) / 0.3) * x) / 0.3])),
        { pen: 'crease', weight: 0.87, lift: 0.016 },
      )
    crease([
      [0.165, 0.326],
      [0.065, 0.271],
      [0.04, 0.186],
      [0.052, 0.094],
    ])
    crease([
      [0.131, 0.357],
      [0.002, 0.373],
      [-0.14, 0.339],
    ])
    crease([
      [-0.071, 0.43],
      [-0.139, 0.394],
      [-0.169, 0.377],
    ])
  }
}

/** Foot in ankle space. Local +Z goes to the toes, -Y goes to the sole.
 * The inner longitudinal arch rises further and the ankle knobs are offset. */
export function footSkeleton(s: FootStyle) {
  const sign = s.side === 'left' ? 1 : -1,
    floor = -0.255
  const pad = 1 + 0.085 * s.load
  const toes = range(5, (i) => {
    const x = sign * [-0.143, -0.042, 0.032, 0.101, 0.161][i]! * pad
    const root: V = [x, i ? -0.151 : -0.163, [0.572, 0.595, 0.58, 0.553, 0.507][i]!]
    const big = i === 0,
      total = [0.251, 0.239, 0.212, 0.18, 0.145][i]!
    const fractions = big ? [0.56, 0.44] : [0.45, 0.32, 0.23]
    const joints: V[] = [root]
    const r = [0.063, 0.043, 0.038, 0.034, 0.029][i]! * pad
    for (const [j, f] of fractions.entries()) {
      // Toe spring remains on the medial pad. Shorter toes break downward.
      const bend = (big ? [11, -12][j]! : [-3, 16, 11][j]!) + (s.toes[i]! * (j + 1)) / fractions.length
      const last = joints[j]!,
        dir = turn(turn(Z, X, bend), Y, sign * (i - 1.5) * 2)
      const q = add(last, dir, total * f)
      q[1] = Math.max(q[1], floor + r * 0.9)
      joints.push(q)
    }
    return { id: i === 0 ? 'hallux' : 'toe-' + (i + 1), joints, r }
  })
  const heel: V = [0, floor, -0.109],
    inner: V = [-0.138 * sign, floor, 0.575],
    outer: V = [0.154 * sign, floor, 0.501]
  return { sign, toes, floor, heel, outer, inner }
}
export function drawFoot(p: Part, s: FootStyle, small = false) {
  const model=footSkeleton(s)
  const { sign, toes, floor, heel, outer, inner } = model
  const w = profile([
    [-0.245, 0.027],
    [-0.199, 0.106],
    [-0.09, 0.14],
    [0.05, 0.135],
    [0.24, 0.157],
    [0.444, 0.21],
    [0.536, 0.213],
    [0.61, 0.153],
  ])
  const top = profile([
    [-0.245, -0.135],
    [-0.158, 0.012],
    [0, 0.081],
    [0.106, 0.025],
    [0.32, -0.052],
    [0.49, -0.094],
    [0.61, -0.126],
  ])
  const arch = (z: number, x: number) =>
    0.098 * s.arch * (1 - 0.3 * s.load) * Math.exp(-(((z - 0.204) / 0.149) ** 2)) * (0.6 - 0.4 * x * sign)
  const at = (z: number, t: number): V => {
    const x = signPow(Math.cos(t * tau), 0.8),
      h = signPow(Math.sin(t * tau), 0.75)
    const y0 =
      floor + arch(z, x) + 0.029 * Math.pow(x, 2) + 0.026 * Math.pow(Math.max(0, (-z - 0.17) / 0.075), 2)
    const y1 = top(z) - 0.038 * x * x
    const width = w(z) * (1 + 0.067 * s.load)
    return [x * width - 0.009 * sign, lerp(y0, y1, (h + 1) / 2), z - 0.067 * Math.max(0, z - 0.29) * sign * x]
  }
  footGuides(p,model,at)
  if (!small && !s.shoe) {
    const shaft = (y: number, w: number, d: number, z: number) =>
      ring([0, y, z], mul(X, w), mul(Z, d), 20, 0.92)
    const skin = [
      shaft(-0.11, 0.104, 0.128, -0.041),
      shaft(-0.005, 0.132, 0.146, -0.034),
      shaft(0.072, 0.116, 0.13, -0.046),
      shaft(0.18, 0.118, 0.146, -0.059),
      shaft(0.33, 0.139, 0.158, -0.077),
    ]
    p.skin('ankle', skin, { color: s.color, weight: 0.81 })
    p.guide(
      'talus-pin',
      [
        [-0.158, 0.015, 0.017],
        [0.155, -0.035, -0.01],
      ],
      'forms',
      'bone',
    )
    for (const i of [0, 2, 4]) sectionGuide(p, 'shin', skin[i]!)
    for (const k of [-1, 1])
      p.line(
        'ankle-ridge',
        spline([
          [0.036 * k, 0.272, 0.082],
          [0.057 * k, 0.106, 0.083],
          [0.081 * k, 0.036, 0.118],
          [0.109 * k, -0.041, 0.26],
        ]),
        { pen: 'thin', lift: 0.006 },
      )
  }
  const n = small ? 12 : 24
  const skin = sample(small ? 10 : 24, (t) => range(n, (i) => at(lerp(-0.245, 0.61, t), i / n)))
  if (s.shoe) drawShoe(p, s.shoe, sign, floor)
  else p.skin('instep', skin, { color: s.color, weight: small ? 0.67 : 1 })
  for (const side of [-1, 1]) {
    const medial = side === -sign
    const q=anklePoint(sign,medial)
    p.pin(medial ? 'medial-ankle' : 'lateral-ankle', q)
    if (!s.shoe)
      ellipsoid(
        p,
        medial ? 'inner-knob' : 'outer-knob',
        q,
        [0.046, 0.064, 0.059],
        { color: s.color, weight: 0.65 },
        O,
        small ? 8 : 12,
      )
  }
  const fore = toes.map((t) => t.joints[0]!)
  p.guide(
    'arch-longitudinal',
    spline([heel, [-sign * 0.12, -0.158, 0.188], inner]),
    'landmarks',
    'accent',
    1.2,
  )
  p.guide('arch-transverse', spline([inner, [0, -0.16, 0.561], outer]), 'landmarks', 'accent', 1.2)
  p.guide('support', close([heel, outer, inner]), 'landmarks', 'bone')
  p.guide(
    'axis',
    [
      [-0.18, 0.025, 0.035],
      [0.18, -0.041, -0.007],
    ],
    'landmarks',
    'bone',
  )
  p.guide(
    'envelope',
    close([
      [-0.142, 0.096, 0],
      [-0.139, -0.145, -0.23],
      [0, floor, -0.22],
      [0, floor, 0.831],
      [-0.066, -0.12, 0.641],
      [0, 0.026, 0.1],
    ]),
    'gesture',
    'accent',
  )
  p.guide('toe-line', spline(fore), 'gesture', 'bone')
  for (const z of [-0.189, 0.008, 0.23, 0.51])
    sectionGuide(
      p,
      'arch',
      range(n, (i) => at(z, i / n)),
    )
  mass(p, 'talus', O, [0.127, 0.11, 0.127], O, 'forms')
  for (const x of [-0.113, 0.113]) {
    p.guide(
      'heel-block',
      close([
        [x, -0.064, -0.206],
        [x, -0.064, 0.078],
        [x, floor, 0.078],
        [x, floor, -0.206],
      ]),
      'forms',
      'bone',
    )
    p.guide(
      'wedge',
      close([
        [x, -0.011, 0.029],
        [x, -0.149, 0.585],
        [x, floor, 0.585],
        [x, -0.179, 0.051],
      ]),
      'forms',
      'bone',
    )
  }
  for (const [i, a] of toes.entries()) {
    // With forward along Z and X as the lateral axis, the nail is on +Y.
    digit(p, a.id, a.joints, X, a.r, s.color, small, true, undefined, !!s.shoe)
    const root = a.joints[0]!,
      b: V = [root[0] * 0.27, -0.021, 0.062]
    p.guide(a.id + '-metatarsal', [b, root], 'landmarks', 'bone')
    if (!small && !s.shoe && i < 4) {
      const ps = sample(15, (t) => {
        const z = lerp(0.092, 0.539, t),
          x = lerp(b[0], root[0], t)
        return [x, top(z) - 0.034 * (x / w(z)) ** 2 + 0.002, z] as V
      })
      p.line('extensor', ps, { pen: 'thin', lift: 0.012 })
    }
  }
  for (const [name, q] of [
    ['heel', heel],
    ['first-pad', inner],
    ['fifth-pad', outer],
  ] as const) {
    p.pin(name, q)
    p.guide(
      name + '-cushion',
      close(ring(q, mul(X, name === 'heel' ? 0.11 : 0.077), mul(Z, 0.11), 18)),
      'anatomy',
      'muscle',
    )
  }
  p.pin('ankle', O)
  p.measure('arches', { archLift: arch(0.204, -sign), floor, load: s.load })
}
