import { triangulate } from './contour'
import { z } from 'zod'
import { hex } from '../illustration/art'
import {
  type V,
  type P,
  positive,
  num,
  placement,
  vec,
  xy,
  range,
  add,
  sub,
  dist,
  norm,
  cross,
  close,
  lerp,
  rad,
  Y,
  O,
} from './space'
import { type Part } from './board'
import { box, rod, ellipsoid } from './forms'
import { blend } from './media'

import { located, arcade, pier, ridge, drawArcade, drawPier, drawRidge } from './quay'
const qty = z.number().int().min(1).max(16)
const structures = z.discriminatedUnion('kind', [
  arcade,
  pier,
  ridge,
  z
    .object({
      ...located,
      kind: z.literal('house'),
      size: z.tuple([positive, positive, positive]),
      floors: qty.max(8).default(1),
      bays: qty.max(10).default(3),
      roof: num.min(0).max(10).default(0.85),
      open: z.boolean().default(false),
      color: hex.default('#e8d4b0'),
      trim: hex.default('#9f4934'),
    })
    .strict(),
  z
    .object({
      ...located,
      kind: z.literal('stairs'),
      steps: qty.default(6),
      width: positive.default(1.4),
      rise: positive.default(0.18),
      run: positive.default(0.32),
      rail: z.boolean().default(true),
      color: hex.default('#cbac80'),
    })
    .strict(),
  z
    .object({
      ...located,
      kind: z.literal('tree'),
      height: positive.default(3.6),
      seed: z.number().int().min(0).max(9999).default(1),
      color: hex.default('#668474'),
    })
    .strict(),
  z
    .object({
      ...located,
      kind: z.literal('scale'),
      height: positive.default(1.7),
      color: hex.default('#d66133'),
    })
    .strict(),
  z
    .object({
      ...located,
      kind: z.literal('block'),
      size: z.tuple([positive, positive, positive]),
      color: hex.default('#d5c9b2'),
    })
    .strict(),
  z
    .object({
      ...located,
      kind: z.literal('wall'),
      run: positive,
      height: positive,
      depth: positive.default(0.17),
      opening: z.tuple([num, positive, num.min(0), positive]).optional(),
      color: hex.default('#ead6ba'),
    })
    .strict(),
])
type Element = z.infer<typeof structures>
const terrain = z
  .object({ points: z.array(xy).min(3).max(60), height: num.default(0), color: hex.default('#b7bf97') })
  .strict()
const road = z
  .object({
    points: z.array(vec).min(2).max(100),
    width: positive.default(1.6),
    color: hex.default('#c4b196'),
    stripe: z.boolean().default(false),
  })
  .strict()
export const siteItem = z
  .object({
    ...placement,
    type: z.literal('site'),
    ink: hex.optional(),
    weight: positive.max(5).default(1),
    detail: z.enum(['mass', 'facade', 'drawing']).default('drawing'),
    haze: num.min(0).max(1).default(0.24),
    lots: z.array(terrain).max(16).default([]),
    routes: z.array(road).max(20).default([]),
    elements: z.array(structures).max(64).default([]),
  })
  .strict()

function wall(p: Part, s: Extract<Element, { kind: 'wall' }>) {
  const { run: w, height: h, depth: d, opening: o, color } = s,
    style = { color, weight: 0.86 }
  if (!o) return box(p, 'wall', [0, h / 2, 0], [w, h, d], style)
  const [x, width, sill, head] = o
  if (Math.abs(x) + width / 2 > w / 2 || head <= sill || head > h) throw Error('Opening must fit the wall')
  const block = (id: string, l: number, r: number, b: number, t: number) => {
    if (r - l > 1e-5 && t - b > 1e-5) box(p, id, [(l + r) / 2, (b + t) / 2, 0], [r - l, t - b, d], style)
  }
  const a = x - width / 2,
    b = x + width / 2
  block('left', -w / 2, a, 0, h)
  block('right', b, w / 2, 0, h)
  block('header', a, b, head, h)
  block('sill', a, b, 0, sill)
  p.measure('opening', { world: [p.world([a, sill, 0]), p.world([b, head, 0])], width, height: head - sill })
}
function house(p: Part, s: Extract<Element, { kind: 'house' }>, detail: z.infer<typeof siteItem>['detail']) {
  const simple = detail !== 'drawing'
  const {
    size: [w, h, d],
    roof: r,
    trim,
    color,
    open,
    floors,
    bays,
  } = s
  const outlines: V[] = [
    [-w / 2, 0, -d / 2],
    [w / 2, 0, -d / 2],
    [w / 2, 0, d / 2],
    [-w / 2, 0, d / 2],
  ]
  for (const pt of outlines) p.guide('lift', [pt, add(pt, Y, h)], 'forms', 'under')
  p.guide('plan', close(outlines), 'landmarks', 'bone')
  p.guide('eave', close(outlines.map((pt) => add(pt, Y, h))), 'gesture', 'accent')
  if (open) {
    box(p, 'floor', [0, 0.05, 0], [w, 0.1, d], { color: '#b9a587' })
    box(p, 'back', [0, h / 2, -d / 2], [w, h, 0.14], { color })
    box(p, 'side', [-w / 2, h / 2, 0], [0.14, h, d], { color })
    box(p, 'cut-lip', [w / 2, 0.17, 0], [0.14, 0.34, d], { color: trim })
    box(p, 'front-lip', [0, 0.17, d / 2], [w, 0.34, 0.14], { color: trim })
    for (let i = 1; i < floors; i++)
      box(p, 'mezzanine', [0, (i * h) / floors, -0.2 * d], [w, 0.1, d * 0.58], { color: '#b9a587' })
  } else {
    box(p, 'mass', [0, h / 2, 0], s.size, { color })
    if (r > 0) {
      const tri = (z: number): V[] => [
        [-w / 2, h, z],
        [0, h + r, z],
        [w / 2, h, z],
      ]
      p.skin('gable', [tri(-d / 2), tri(d / 2)], { color, crease: 45, weight: 0.67 })
      const lip = Math.min(0.2, w * 0.158, (h * w) / (3 * r)),
        eave = (2 * r * lip) / w
      for (const a of [-1, 1]) {
        const panel = (z: number): V[] => [
          [0, h + r + 0.12, z],
          [a * (w * 0.5 + lip), h + 0.06 - eave, z],
          [a * (w * 0.5 + lip), h - 0.06 - eave, z],
          [0, h + r, z],
        ]
        p.skin('roof', [panel(-d / 2 - 0.22), panel(d / 2 + 0.22)], { color: trim, crease: 32, weight: 0.81 })
        if (!simple)
          for (let j = 1; j < 12; j++) {
            const z = lerp(-d / 2 - 0.22, d / 2 + 0.22, j / 12),
              arr = panel(z)
            p.line('roof-seam', [arr[0]!, arr[1]!], { pen: 'thin', weight: 0.61, lift: 0.006 })
          }
      }
    } else box(p, 'cap', [0, h + 0.084, 0], [w + 0.16, 0.168, d + 0.16], { color: trim })
    if (detail === 'mass') return
  }
  const facade = (f: Part, width: number, depth: number, n: number, entry: boolean) => {
    const band = h / floors,
      span = width / n
    for (let i = 0; i < floors; i++)
      for (let j = 0; j < n; j++) {
        const door = entry && i === 0 && j === Math.floor(n / 2)
        const a = (j + 0.5) * span - width / 2,
          z = depth / 2 + Math.min(0.018, 0.024 * Math.min(w, d))
        const y = i * band + (door ? 0.01 : 0.285 * band),
          top = (i + 0.775) * band,
          wide = span * (door ? 0.6 : 0.52)
        const lo = a - wide / 2,
          hi = a + wide / 2
        const corners: V[] = [
          [lo, y, z],
          [hi, y, z],
          [hi, top, z],
          [lo, top, z],
        ]
        f.mesh(door ? 'door' : 'pane', corners, [[0, 1, 2, 3]], {
          color: door ? trim : '#71919b',
          weight: 0.64,
        })
        if (simple) continue
        const mid = y + (top - y) * 0.6
        f.line(
          'transom',
          [
            [lo, mid, z],
            [hi, mid, z],
          ],
          { pen: 'thin' },
        )
        if (!door)
          f.line(
            'sash',
            [
              [a, y, z],
              [a, top, z],
            ],
            { pen: 'thin' },
          )
        else
          f.line(
            'pull',
            [
              [hi - 0.13 * wide, mid - band * 0.23, z],
              [hi - 0.13 * wide, mid - band * 0.07, z],
            ],
            { pen: 'dark' },
          )
        if (!door)
          box(f, 'sill', [a, y - 0.025, z + 0.035], [wide + 0.11, 0.064, 0.11], { color, weight: 0.46 })
      }
  }
  if (open) {
    facade(p, w, -d + 0.14, bays, false)
    return
  }
  for (const side of [0, 1, 2, 3])
    facade(
      p.child('wall-' + side, O, [90 * side, 0, 0]),
      side % 2 ? d : w,
      side % 2 ? w : d,
      side % 2 ? Math.min(48, Math.max(1, Math.round((bays * d) / w))) : bays,
      side === 0,
    )
}
function element(p: Part, s: Element, detail: z.infer<typeof siteItem>['detail']) {
  const simple = detail !== 'drawing'
  switch (s.kind) {
    case 'arcade':
      return drawArcade(p, s, simple)
    case 'pier':
      return drawPier(p, s, simple)
    case 'ridge':
      return drawRidge(p, s)
    case 'house':
      return house(p, s, detail)
    case 'wall':
      return wall(p, s)
    case 'block':
      return box(p, 'block', [0, s.size[1] / 2, 0], s.size, { color: s.color })
    case 'stairs': {
      const { run, rise, width, rail, color, steps } = s
      const point = (i: number, x = 0, y = 0): V => [x, rise * i + y, -run * i]
      for (let i = 0; i < steps; i++)
        box(p, 'step-' + i, [0, ((i + 1) * rise) / 2, -(i + 0.5) * run], [width, (i + 1) * rise, run], {
          color,
          weight: 0.63,
        })
      if (rail)
        for (const x of [-width * 0.46, width * 0.46]) {
          for (const i of [0, steps / 2, steps - 0.1])
            rod(p, 'post', point(i, x), point(i, x, 0.88), 0.03, 0.03, { color: '#655755', weight: 0.5 }, 6)
          rod(
            p,
            'rail',
            point(0, x, 0.88),
            point(steps, x, 0.88),
            0.044,
            0.044,
            { color: '#9a6343', weight: 0.74 },
            7,
          )
        }
      p.guide('pitch', [point(0), point(steps)], 'landmarks', 'axis')
      p.pin('landing', point(steps))
      return
    }
    case 'tree': {
      const { height: h, seed, color } = s
      rod(p, 'trunk', O, [0, h * 0.75, 0], 0.042 * h, 0.021 * h, { color: '#635341', weight: 0.65 }, 7)
      const noise = (i: number) => Math.sin(seed * 1432 + i * 67.15) * 0.5 + 0.5
      for (let i = 0; i < (simple ? 1 : 4); i++) {
        const t = i * 0.18,
          n = simple ? 7 : 13
        const center = ([height, width]: P) =>
          range(n, (j): V => {
            const a = (((j + i * 0.2) * 360) / n) * rad,
              r = width * (0.8 + 0.28 * noise(j + i))
            return [r * Math.cos(a) * h, (t + height + 0.066 * noise(j + 5)) * h, r * Math.sin(a) * h]
          })
        const k = 0.27 - i * 0.03
        const levels: P[] =
          detail === 'facade'
            ? [
                [0.191, k * 0.293],
                [0.42, k * 0.573],
                [0.624, k * 0.547],
                [0.85, k * 0.317],
                [1, 0.01],
              ]
            : [
                [0.155, k * 0.6],
                [0.19, k],
                [simple ? 1 : 0.52, 0.014],
              ]
        p.skin('crown-' + i, levels.map(center), { color: blend(color, '#fddea8', i * 0.07), weight: 0.69 })
      }
      p.guide('axis', [O, [0, h, 0]], 'gesture', 'bone')
      return
    }
    case 'scale': {
      const { height: h, color } = s
      const q = p.child('staff', O, O, h)
      const pelvis: V = [0, 0.5, 0],
        shoulder: V = [0.01, 0.79, 0.012]
      rod(q, 'coat', pelvis, shoulder, 0.101, 0.134, { color }, 10)
      ellipsoid(q, 'head', [0.02, 0.924, 0], [0.06, 0.079, 0.07], { color: '#705a49' }, O, 12)
      for (const side of [-1, 1]) {
        rod(
          q,
          'leg',
          [0.073 * side, 0.01, 0.045 * side],
          add(pelvis, [side * 0.052, 0, 0]),
          0.033,
          0.055,
          { color: '#46454a' },
          8,
        )
        rod(
          q,
          'arm',
          add(shoulder, [side * 0.125, 0, 0]),
          [side * 0.15, 0.42, -side * 0.03],
          0.044,
          0.028,
          { color },
          8,
        )
      }
      q.pin('eye', [0.02, 0.93, 0])
      q.guide('height', [O, Y], 'landmarks', 'accent')
    }
  }
}
export function drawSite(p: Part, s: z.infer<typeof siteItem>) {
  const used = new Set<string>()
  const start = p.board.marks.length
  for (const [i, lot] of s.lots.entries()) {
    const pts = lot.points.map(([x, z]): V => [x, lot.height, z])
    p.mesh('lot-' + i, pts, triangulate(lot.points), { color: lot.color, pen: 'thin' })
    p.guide('plot', close(pts), 'landmarks', 'bone')
  }
  for (const [i, path] of s.routes.entries()) {
    const rows = path.points.map((point, j) => {
      const q = s.lots.some((lot) => Math.abs(lot.height - point[1]) < 1e-6) ? add(point, Y, 0.003) : point
      const v = norm(
        cross(
          Y,
          sub(path.points[Math.min(path.points.length - 1, j + 1)]!, path.points[Math.max(0, j - 1)]!),
        ),
      )
      return [add(q, v, -path.width / 2), add(q, v, path.width / 2)]
    })
    p.skin('route-' + i, rows, { wrap: false, cap: false, color: path.color, weight: 0.71 })
    p.guide('axis', path.points, 'gesture', 'axis')
    if (path.stripe)
      p.line(
        'stripe',
        rows.map(([a, b]) => [(a![0] + b![0]) / 2, (a![1] + b![1]) / 2, (a![2] + b![2]) / 2]),
        { pen: 'axis', lift: 0.013 },
      )
    p.measure(
      'length-' + i,
      path.points.slice(1).reduce((sum, a, j) => sum + dist(a, path.points[j]!), 0),
    )
  }
  const depths = s.elements.map((a) => p.cam.depth(p.world(a.at))),
    min = Math.min(...depths),
    max = Math.max(...depths)
  for (const [i, part] of s.elements.entries()) {
    if (used.has(part.id)) throw Error('Duplicate site element ' + part.id)
    used.add(part.id)
    const q = p.child(part.id, part.at, [part.yaw, 0, 0])
    const air = (s.haze * (depths[i]! - min)) / (max - min || 1)
    const begin = p.board.marks.length
    q.pin('anchor', O)
    element(q, { ...part, color: blend(part.color, '#e0e5e7', air) }, s.detail)
    for (const m of p.board.marks.slice(begin)) if (m.layer === 'ink') m.weight *= 1 - air * 0.68
  }
  for (const m of p.board.marks.slice(start))
    if (m.layer === 'ink') {
      m.weight *= s.weight
      m.pigment ??= s.ink
    }
}
