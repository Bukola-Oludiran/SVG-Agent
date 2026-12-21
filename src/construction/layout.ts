// Construction witnesses live in the plane of the drawing. Interpolate
// there first, then reproject the complete transfer network.
import { z } from 'zod'
import {
  type P,
  xy,
  placement,
  positive,
  num,
  close,
  add,
  mul,
  norm,
  cross,
  dot,
  Y,
  X,
  sample,
} from './space'
import type { Part } from './board'
import { ellipseInSquare, type Quad, planeMap } from './draft'
import { ring } from './forms'
const count = z.number().int().min(1).max(12)
export const squareItem = z
  .object({
    ...placement,
    type: z.literal('square'),
    along: z.tuple([num, num, num]).default(X),
    normal: z.tuple([num, num, num]).default(Y),
    side: positive.default(1),
    columns: count.default(3),
    rows: count.default(2),
    tangents: z.boolean().default(true),
    diagonal: z.boolean().default(false),
  })
  .strict()
export function drawSquares(p: Part, s: z.infer<typeof squareItem>) {
  const u = mul(norm(s.along), s.side),
    v = mul(norm(cross(s.along, s.normal)), s.side)
  if (Math.abs(dot(norm(s.along), norm(s.normal))) > 1e-6)
    throw Error('The first edge must lie in the square plane')
  const point = (a: number, b: number) => add(mul(u, a - s.columns / 2), v, b - s.rows / 2)
  for (let x = 0; x <= s.columns; x++) p.line('column', [point(x, 0), point(x, s.rows)])
  for (let y = 0; y <= s.rows; y++) p.line('row', [point(0, y), point(s.columns, y)])
  for (let x = 0; x < s.columns; x++)
    for (let y = 0; y < s.rows; y++) {
      const c = point(x + 0.5, y + 0.5)
      const row = [point(x, y), point(x + 1, y), point(x + 1, y + 1), point(x, y + 1)]
      const key = 'cell-' + x + '-' + y
      if (s.diagonal) {
        p.guide('diagonal', [row[0]!, row[2]!], 'forms')
        p.guide('diagonal', [row[1]!, row[3]!], 'forms')
      }
      p.line('tangent-test', close(ring(c, mul(u, 0.5), mul(v, 0.5), 60)), { pen: 'thin' })
      if (s.tangents) {
        for (const q of [u, v]) {
          const edge = [add(c, q, -0.5), add(c, q, 0.5)]
          for (const pt of edge) p.dot('contact', p.plot(pt), 'landmarks', 'accent', 0.0045)
          p.guide('diameter', edge, 'forms')
        }
      }
      if (!p.cam.curved && Math.abs(dot(p.cam.toEye(p.world(c)), norm(p.vector(s.normal)))) > 1e-6) {
        const { hub, degree, touch, center, major, minor } = ellipseInSquare(row.map(p.plot) as Quad)
        p.measure(key, { hub, degree, touch, center, major, minor })
      } else p.pin(key, c)
    }
}
export const transferItem = z
  .object({
    id: placement.id,
    type: z.literal('transfer'),
    corners: z.tuple([xy, xy, xy, xy]),
    curve: z.array(xy).min(2).max(40),
    seam: num.min(0.02).max(0.98).default(0.5),
    method: z.enum(['corner', 'midpoint', 'chosen', 'box']).default('chosen'),
    datum: num.min(0).max(1).default(0),
  })
  .strict()
type Transfer = z.infer<typeof transferItem>
export function transferWitness(point: P, seam: number, method: Transfer['method'], datum: number) {
  const [x, y] = point
  const mate: P = [2 * seam - x, y]
  const move = (a: P): P => [2 * seam - a[0], a[1]]
  const vertical = Math.abs(y - datum) > 0.01 ? datum : 1 - datum
  if (method === 'box') {
    const a: P = [x, vertical],
      b = move(a),
      mid: P = [seam, (vertical + y) / 2]
    return {
      mate,
      lines: [
        [point, a, b, mate],
        [a, mid, mate],
        [point, mid, b],
      ] as P[][],
    }
  }
  // A mirrored pair of rays crosses the seam at exactly the same height.
  // Choose the outer corner, edge midpoint or a free crossing through P.
  const edge = x < seam ? 0 : 1
  const anchor: P =
    method === 'chosen' ? [x + (x - seam) * 0.42, vertical] : [edge, method === 'midpoint' ? 0.5 : vertical]
  const dx = x - anchor[0]
  if (Math.abs(dx) < 0.0001 || Math.abs(seam - x) < 0.001) return { mate, lines: [[point, mate]] }
  // If a nearly parallel ray would miss the paper, use the other
  // corner on the seam and the point as the end of a shorter ray.
  const h = anchor[1] + ((y - anchor[1]) * (seam - anchor[0])) / dx
  const apex: P = [seam, h]
  const rays = h < -0.2 || h > 1.2 ? [[point, [seam, vertical] as P, mate]] : [[anchor, apex, move(anchor)]]
  return { mate, lines: rays }
}
export function drawTransfer(p: Part, s: Transfer) {
  const frame = planeMap(s.corners),
    map = frame.map
  p.page('boundary', close(s.corners))
  p.page('seam', [map([s.seam, 0]), map([s.seam, 1])], { pen: 'axis', layer: 'landmarks' })
  const pts = s.curve.map((point) => transferWitness(point, s.seam, s.method, s.datum))
  for (const [i, { lines, mate }] of pts.entries()) {
    for (const line of lines) p.page('projection', line.map(map), { pen: 'under', layer: 'forms' })
    const x = map(s.curve[i]!),
      y = map(mate)
    p.page('crossing', [x, y], { pen: 'bone', layer: 'landmarks', weight: 0.72 })
    p.dot('mate', y, 'landmarks', 'accent')
    p.dot('datum', x)
  }
  // Catmull-Rom through the actual transferred knots, including endpoints.
  const q = (i: number) => s.curve[Math.max(0, Math.min(s.curve.length - 1, i))]!
  const points = s.curve.slice(1).flatMap((_, i) =>
    sample(
      12,
      (t) =>
        [0, 1].map((k) => {
          const a = q(i - 1)[k]!,
            b = q(i)[k]!,
            c = q(i + 1)[k]!,
            d = q(i + 2)[k]!
          return b + t * 0.5 * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)))
        }) as P,
    ),
  )
  p.page('original', points.map(map), { weight: 1.4 })
  p.page(
    'mirrored',
    points.map(([x, y]) => map([s.seam * 2 - x, y])),
    { pen: 'accent', weight: 1.4 },
  )
  p.measure(
    'transfer',
    pts.map(({ mate }) => map(mate)),
  )
}

export const divisionGuide = (origin: P, along: P, divisions: number, height: number): P[][] => {
  const end: P = [along[0], along[1] + height]
  const points: P[] = sample(divisions, (t) => [
    origin[0] + t * (end[0] - origin[0]),
    origin[1] + t * (end[1] - origin[1]),
  ])
  return [
    [origin, end],
    ...points
      .slice(1)
      .map((p, i) => [p, [p[0], origin[1] + ((along[1] - origin[1]) * (i + 1)) / divisions] as P]),
  ]
}
