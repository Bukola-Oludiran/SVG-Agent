import { z } from 'zod'
import { hex } from '../illustration/art'
import type { Part } from './board'
import { box, rod } from './forms'
import { blend } from './media'
import { type V, placement, vec, num, positive, xy, O, range, sample, lerp, close } from './space'

// All site parts have a named local frame. The top of a pier is its
// reference plane so a foot or a wheel can be registered directly to it.
export const located = { id: placement.id, at: vec, yaw: num.default(0) }
export const pier = z
  .object({
    ...located,
    kind: z.literal('pier'),
    length: positive.default(12),
    width: positive.default(3),
    thickness: positive.default(0.15),
    boards: z.number().int().min(1).max(96).default(24),
    posts: z.number().int().min(0).max(16).default(4),
    side: z.enum(['both', 'negative', 'positive']).default('both'),
    postHeight: positive.default(0.72),
    drop: positive.default(1.4),
    rails: z.boolean().default(false),
    color: hex.default('#c99564'),
    trim: hex.default('#febb48'),
    edge: hex.default('#604649'),
  })
  .strict()
export const arcade = z
  .object({
    ...located,
    kind: z.literal('arcade'),
    span: positive.default(3.2),
    rise: positive.default(1.6),
    spring: positive.default(1.5),
    depth: positive.default(0.62),
    pier: positive.default(0.42),
    rim: positive.default(0.24),
    bays: z.number().int().min(1).max(16).default(4),
    rail: positive.optional(),
    color: hex.default('#eddec2'),
    trim: hex.default('#b87854'),
  })
  .strict()
export const ridge = z
  .object({
    ...located,
    kind: z.literal('ridge'),
    crest: z.array(xy).min(2).max(96),
    depth: positive.optional(),
    color: hex.default('#759fa2'),
  })
  .strict()

export function drawPier(p: Part, s: z.infer<typeof pier>, simple: boolean) {
  const { length: l, width: w, thickness: t, posts, boards: n, drop, postHeight: h, color, trim, edge } = s
  const x = w / 2,
    z = l / 2,
    run = l / n
  const sides = s.side === 'both' ? [-1, 1] : s.side === 'negative' ? [-1] : [1]
  const ends: V[] = [
    [-x, 0, -z],
    [x, 0, -z],
    [x, 0, z],
    [-x, 0, z],
  ]
  p.pin('deck', O)
  for (const [i, k] of ['a', 'b', 'c', 'd'].entries()) p.pin('corner-' + k, ends[i]!)
  p.guide('perimeter', close(ends), 'gesture', 'bone')
  p.guide(
    'run',
    [
      [0, 0, -z],
      [0, 0, z],
    ],
    'landmarks',
    'axis',
  )
  p.measure('module', { pitch: run, boards: n, width: w, length: l })
  // One continuous plane, so two neighboring boards cannot hide each
  // other's seam. Paint lives on the top of the solid rather than above it.
  const profile = (v: number): V[] => [
    [-x, 0, v],
    [-x * 0.981, 0, v],
    [-x * 0.935, 0, v],
    [x * 0.935, 0, v],
    [x * 0.981, 0, v],
    [x, 0, v],
    [x, -t, v],
    [-x, -t, v],
  ]
  const tone = [0, 0.047, 0.019, 0, 0.08, 0.038, 0.07]
  p.skin(
    'deck',
    sample(simple ? 1 : n, (t) => profile(lerp(-z, z, t))),
    {
      color,
      weight: 0.8,
      crease: 36,
      cap: false,
      smooth: false,
      band: (i, j) =>
        j >= 5 || simple
          ? undefined
          : j === 1 || j === 3
            ? trim
            : blend(color, '#fff4d8', tone[i % tone.length]!),
    },
  )
  for (const v of [-z, z]) p.mesh('end', profile(v), [[0, 5, 6, 7]], { color, weight: 0.67 })
  if (!simple) {
    const seam = { pen: 'thin' as const, lift: 0.001, weight: 0.89 }
    for (let i = 0; i <= n; i++) {
      const at = i * run - z
      p.guide(
        'plank',
        [
          [-x, 0, at],
          [x, 0, at],
        ],
        'forms',
        'under',
      )
      if (i && i < n)
        p.line(
          'joint',
          [
            [-x, -t, at],
            [-x, 0, at],
            [x, 0, at],
            [x, -t, at],
          ],
          seam,
        )
      if (i === n) continue
      const a = at + (0.18 + 0.5 * (Math.sin(753 * i) + 1) * 0.5) * run
      const u = x * (Math.sin(i * 5.73) * 0.74)
      const length = x * (0.11 + 0.21 * (Math.sin(i * 8.7) + 1) * 0.5)
      const k = Math.max(-0.86 * x, u - length),
        g = Math.min(0.86 * x, u + length)
      p.line(
        'grain',
        [
          [k, 0, a],
          [u, 0, a + 0.044 * run],
          [g, 0, a + 0.004 * run],
        ],
        { ...seam, pigment: edge, weight: 0.7 },
      )
      if (i % 3 === 0)
        p.line(
          'grain',
          [
            [k, 0, a + 0.12 * run],
            [u, 0, a + 0.09 * run],
          ],
          { ...seam, pigment: edge, weight: 0.63 },
        )
      for (const sign of [-1, 1]) {
        const x0 = sign * x * 0.856,
          a0 = at + run / 2,
          dx = Math.min(w * 0.008, run * 0.075)
        p.line(
          'bolt',
          [
            [x0 - dx, 0, a0],
            [x0 + dx, 0, a0],
          ],
          { ...seam, pen: 'line', weight: 1 },
        )
      }
    }
  }
  const r = Math.min(0.075 * w, posts > 1 ? (0.17 * l) / (posts - 1) : 0.08 * l, 0.26 * h)
  for (const sign of [-1, 1]) {
    const side = sign > 0 ? 'positive' : 'negative',
      u = sign * x
    box(p, 'beam', [u * 0.937, -t * 1.68, 0], [w * 0.057, t * 1.36, l], { color: edge, weight: 0.71 })
    if (!simple)
      for (const a of [0.935, 0.981])
        p.line(
          'stripe',
          [
            [u * a, 0, -z],
            [u * a, 0, z],
          ],
          { pen: 'thin', weight: 0.65, lift: 0.001 },
        )
    if (!posts || !sides.includes(sign)) continue
    const centers = range(posts, (i) =>
      posts === 1 ? 0 : lerp(-z + 1.18 * r, z - 1.18 * r, i / (posts - 1)),
    )
    const px = u + sign * r * 0.74
    for (const [i, v] of centers.entries()) {
      const name = side + '-' + i
      const post: V = [px, h, v]
      p.pin(name + '-cap', post)
      p.guide('post', [[px, -drop, v], post], 'landmarks', 'bone')
      const collar = (from: number, to: number, radius: number, pigment: string) => {
        rod(
          p,
          name + '-post',
          [px, from, v],
          [px, to, v],
          radius,
          radius,
          { color: pigment, weight: 0.65 },
          12,
        )
      }
      collar(-drop, h, r, edge)
      if (!simple) {
        collar(h * 0.69, h * 0.87, r * 1.042, trim)
        collar(h * 0.95, h * 1.02, r * 1.13, color)
        collar(0.039 * h, h * 0.17, r * 1.13, trim)
      }
    }
    if (s.rails && posts > 1)
      for (const v of [0.39, 0.825])
        rod(
          p,
          side + '-rail',
          [px, h * v, centers[0]!],
          [px, h * v, centers.at(-1)!],
          r * 0.29,
          r * 0.29,
          { color: edge, weight: 0.63 },
          8,
        )
  }
}

/** Spring points locate each opening. Sweep the intrados in X/Y and
 * carry it through depth, leaving real openings in both elevations. */
export function drawArcade(p: Part, s: z.infer<typeof arcade>, simple: boolean) {
  const { span, rise, spring: h, depth: d, pier: w, bays: n, rim: r, color, trim } = s
  const step = w + span,
    half = (n * step) / 2,
    d2 = d / 2,
    a = span / 2,
    top = h + rise + r * 1.56
  const g = Math.min(r, w * 0.48)
  const supports = range(n + 1, (i) => i * step - half)
  p.measure('module', { width: n * step + w, pitch: step, span, bays: n, spring: h, crown: h + rise })
  p.pin('deck', [0, top + r * 0.45, 0])
  p.guide(
    'pitch',
    [
      [-half, h, 0],
      [half, h, 0],
    ],
    'gesture',
    'axis',
  )
  p.guide(
    'top',
    [
      [-half, top, 0],
      [half, top, 0],
    ],
    'gesture',
    'bone',
  )
  const cap = (
    key: string,
    x: number,
    bottom: number,
    high: number,
    width: number,
    deep: number,
    paint = color,
  ) => {
    box(p, key, [x, (bottom + high) / 2, 0], [width, high - bottom, deep], {
      color: paint,
      weight: 0.67,
      pen: 'line',
    })
  }
  for (const [i, x] of supports.entries()) {
    p.pin('post-' + i, [x, 0, 0])
    cap('pier', x, 0, top, w, d)
    p.guide(
      'column',
      [
        [x, 0, 0],
        [x, top, 0],
      ],
      'landmarks',
      'bone',
    )
    if (!simple) {
      cap('foot', x, 0, Math.min(h * 0.22, r * 1.38), w + g, d + g, trim)
      cap('capital', x, Math.max(0.24 * h, h - g * 0.53), h + g * 0.3, w + g * 0.86, d + 0.64 * g, trim)
      cap('pilaster', x, h + g * 0.3, top, w * 0.61, d + 0.4 * g)
    }
    if (i === n) break
    const center = x + step / 2,
      key = 'bay-' + i
    const curve = (t: number, delta = 0, z = 0): V => [
      center - (a + delta) * Math.cos(t * Math.PI),
      h + (rise + delta) * Math.sin(t * Math.PI),
      z,
    ]
    p.pin(key + '-center', [center, h, 0])
    p.pin(key + '-crown', curve(0.5))
    p.pin(key + '-left', curve(0))
    p.pin(key + '-right', curve(1))
    p.guide(
      'arch',
      sample(24, (t) => curve(t)),
      'forms',
      'bone',
    )
    p.guide(
      'box',
      [
        [center - a, h, 0],
        [center - a, h + rise, 0],
        [center + a, h + rise, 0],
        [center + a, h, 0],
      ],
      'landmarks',
      'under',
    )
    p.skin(
      key,
      sample(simple ? 12 : 24, (t): V[] => {
        const [x, y] = curve(t)
        return [
          [x, y, -d2],
          [x, y, d2],
          [x, top, d2],
          [x, top, -d2],
        ]
      }),
      { color, weight: 0.67, crease: 40, smooth: false },
    )
    if (simple) continue
    // Slightly proud arch ring on each face. Clamping the width keeps
    // adjacent outer curves from overlapping the next opening.
    for (const side of [-1, 1]) {
      const z = d2 * side,
        lip = z + g * 0.15 * side
      p.skin(
        key + '-ring',
        sample(24, (t) => [curve(t, 0, z), curve(t, 0, lip), curve(t, g, lip), curve(t, g, z)]),
        { color: trim, weight: 0.53, crease: 35, smooth: false },
      )
      for (let j = 1; j < 12; j++)
        p.line('voussoir', [curve(j / 12, 0, lip), curve(j / 12, g, lip)], { pen: 'thin', weight: 0.62 })
    }
    cap('keystone', center, h + rise, h + rise + r * 1.17, g * 1.44, d + 0.48 * g, trim)
  }
  cap('course', 0, top, top + r * 0.45, 2 * half + w + g, d + 0.92 * g, trim)
  if (s.rail) {
    const y = top + r * 0.45,
      high = y + s.rail,
      u = Math.min(g * 0.38, s.rail * 0.15)
    for (const side of [-1, 1]) {
      const z = side * d * 0.426
      for (const x of sample(n * (simple ? 1 : 4), (t) => lerp(-half, half, t)))
        box(p, 'picket', [x, (y + high) / 2, z], [u, s.rail, u], { color: trim, weight: 0.51, pen: 'thin' })
      box(p, 'rail', [0, high, z], [half * 2 + w, u, u], { color: trim, weight: 0.65, pen: 'line' })
    }
  }
}

/** An ordered elevation, optionally extruded. Separate strips preserve
 * concave valleys, even where a triangle fan would fill the skyline. */
export function drawRidge(p: Part, s: z.infer<typeof ridge>) {
  const { crest, depth, color } = s
  if (crest.some(([x, y], i) => y <= 0 || (i > 0 && x <= crest[i - 1]![0])))
    throw Error('Raise each crest above its base and order it from left to right')
  const skyline = crest.map(([x, y]): V => [x, y, 0])
  const peak = skyline.reduce((a, b) => (a[1] > b[1] ? a : b))
  p.pin('peak', peak)
  p.guide('crest', skyline, 'gesture', 'bone')
  for (const [x, y] of crest)
    p.guide(
      'lift',
      [
        [x, 0, 0],
        [x, y, 0],
      ],
      'landmarks',
      'under',
    )
  if (depth) {
    p.skin(
      'ridge',
      crest.map(([x, y]): V[] => [
        [x, 0, 0],
        [x, y, 0],
        [x, y, -depth],
        [x, 0, -depth],
      ]),
      { color, weight: 0.6, pen: 'line', crease: 55 },
    )
  } else {
    p.skin(
      'ridge',
      crest.map(([x, y]): V[] => [
        [x, 0, 0],
        [x, y, 0],
      ]),
      { color, pen: false, cap: false, wrap: false },
    )
    p.line('crest', skyline, { pen: 'thin', weight: 0.91 })
  }
}
