import {isBoot,drawLast} from './boot'
import { z } from 'zod'
import { hex } from '../illustration/art'
import { type Part } from './board'
import { type V, range, num, mul, lerp, close, sample, tau, clamp, X, Z } from './space'
import { profile } from './sections'
import { ring, signPow } from './forms'

export const shoeStyle = z
  .object({
    color: hex.default('#45353b'),
    sole: hex.default('#212838'),
    trim: hex.default('#ecaa4f'),
    cut: z.enum(['field','slim']).optional(),
    ease: num.min(0).max(1).optional(),
    height: num.min(0).max(0.88).default(0.48),
    laces: z.number().int().min(0).max(8).default(3),
  })
  .strict()
type Shoe = z.infer<typeof shoeStyle>

/** Fit footwear over the ankle and both metatarsal pads. Toe spring and
 * the inner waist of the sole use the foot's own side and contact plane. */
export function drawShoe(p: Part, s: Shoe, sign: number, floor: number) {
  if(isBoot(s))return drawLast(p,s,sign,floor)
  const { color, trim, sole } = s
  const breadth = profile([
    [-0.274, 0.041],
    [-0.236, 0.132],
    [-0.119, 0.175],
    [0.081, 0.16],
    [0.268, 0.164],
    [0.446, 0.212],
    [0.57, 0.239],
    [0.712, 0.226],
    [0.811, 0.189],
    [0.867, 0.114],
    [0.89, 0.036],
  ])
  const top = profile([
    [-0.274, -0.131],
    [-0.219, 0.014],
    [-0.116, 0.102],
    [0.04, 0.119],
    [0.136, 0.072],
    [0.24, -0.004],
    [0.376, -0.057],
    [0.516, -0.08],
    [0.669, -0.077],
    [0.774, -0.069],
    [0.854, -0.091],
    [0.89, -0.143],
  ])
  const dir = (z: number, x: number) => z - 0.065 * Math.max(z - 0.39, 0) * x * sign
  const h = (z: number) =>
    0.032 * Math.sin(Math.PI * clamp((z + 0.075) / 0.53)) ** 3 + 0.055 * clamp((z - 0.69) / 0.2) ** 2
  const shift = (z: number) => sign * (0.009 - 0.037 * clamp((z - 0.34) / 0.48))
  const point = (z: number, t: number): V => {
    const x = signPow(Math.cos(tau * t), 0.67),
      v = signPow(Math.sin(tau * t), 0.61),
      w = breadth(z)
    const low = floor + 0.039 + h(z),
      height = top(z)
    const rise = 0.011 * (1 - x * x) * Math.max(0, Math.sin(tau * t))
    return [shift(z) + x * w, lerp(low, height, 0.5 + 0.5 * v) + rise, dir(z, x)]
  }
  const tread = (i: number, z: number, y: number): V => {
    const widen = y > 0.7 ? 0.002 : 0.009
    return [shift(z) + i * (breadth(z) + widen), floor + h(z) + 0.068 * y, dir(z, i)]
  }
  const rows = sample(25, (t) => lerp(-0.274, 0.89, t))
  const outline = (y: number) => [
    ...rows.map((z) => tread(1, z, y)),
    ...rows
      .slice()
      .reverse()
      .map((z) => tread(-1, z, y)),
  ]
  const surface = rows.map((z) => range(20, (i) => point(z, i / 20)))
  p.skin('upper', surface, { color, weight: 1 })
  p.skin('sole', [outline(0), outline(0.15), outline(0.74), outline(1)], {
    color: sole,
    band: (i) => (i === 2 ? trim : sole),
    weight: 0.94,
    crease: 51,
  })
  p.line('welt', close(outline(1)), { pen: 'crease', weight: 0.71, lift: 0.002 })
  p.line(
    'toe-cap',
    sample(24, (u) => point(0.642 + 0.043 * Math.sin(u * Math.PI), u * 0.5)),
    { pen: 'crease', weight: 0.84, lift: 0.003 },
  )
  for (let i = 0; i < s.laces; i++) {
    const z = 0.186 + (0.241 * (i + 0.5)) / s.laces
    const lace = sample(26, (t) => point(z + 0.024 * (t - 0.5), 0.105 + t * 0.29))
    p.line('lace', lace, { pen: 'line', weight: 1.08, pigment: trim, lift: 0.005 })
  }
  const shaft = [
    [0, 0.185, 0.23, -0.012],
    [0.07, 0.187, 0.185, 0],
    [0.156, 0.174, 0.179, -0.01],
    [0.184, 0.181, 0.184, -0.007],
  ] as const
  const loop = shaft.map(([h, w, d, z]) => ring([0, h, z], mul(X, w), mul(Z, d), 24, 0.87))
  p.skin('ankle-collar', loop, { color, band: (i) => (!s.height && i === 2 ? trim : color), weight: 0.9 })
  for (const j of [4, 12, 18, 22]) p.guide('shoe-section', close(surface[j]!), 'forms')
  p.guide('outsole', close(outline(0)), 'forms', 'bone')
  p.pin('toe-cap', point(0.89, 0.25))
  p.pin('front-tread', tread(0, 0.55, 0))
  p.pin('back-tread', tread(0, -0.159, 0))
  for (const [side, edge] of [
    ['inner', -sign],
    ['outer', sign],
  ] as const) {
    p.pin('front-' + side, tread(edge, 0.55, 0))
    p.pin('back-' + side, tread(edge, -0.159, 0))
  }
  p.measure('shoe', {
    ground: floor,
    heel: p.world(tread(0, -0.159, 0)),
    ball: p.world(tread(0, 0.55, 0)),
    width: breadth(0.57) * 2 * p.size,
  })
}
