import { z } from 'zod'
import { hex, finite, unit, path, group, oval, star, M, Q, L, C, Z, type Drawing, type Point } from './art'
import { hand, drawHand } from './hand'
import type { Shape } from '../ir/types'

export const accessory = z
  .object({
    type: z.literal('Accessory'),
    preset: z.enum(['earcup', 'badge', 'headset', 'pin']).default('earcup'),
    housing: hex.default('#272c65'),
    ink: hex.default('#151536'),
    accent: hex.default('#ff7619'),
    lamp: hex.default('#6afaff'),
    metal: hex.default('#fff6e2'),
    emblem: z.enum(['star', 'bolt', 'orbit']).default('star'),
    ticks: finite.int().min(0).max(48).default(24),
    level: unit.default(0.62),
    aspect: finite.min(0.38).max(1).default(0.92),
    boom: z.enum(['left', 'right', 'off']).default('off'),
    touch: z.enum(['left', 'right', 'off']).default('off'),
    handScale: finite.min(0.35).max(2).default(1.03),
    handAngle: finite.min(-90).max(90).default(-24),
    skin: hex.default('#ffe0bf'),
  })
  .strict()

type Recipe = z.infer<typeof accessory>
function disc(id: string, r: Recipe, cup: boolean) {
  const { ink: k, housing: h, metal: m, accent: a, lamp: l } = r
  const disk = (name: string, radius: number, fill: string, stroke = k, w = 0.03) =>
    oval(id + '-' + name, 0, 0, radius, radius, fill, stroke, w)
  const parts: Shape[] = []
  if (cup)
    parts.push(
      oval(id + '-cushion', 0.085, -0.025, 1.04, 1.01, k, k, 0.035),
      disk('shell', 1, h),
      disk('bezel', 0.891, a),
      disk('bevel', 0.805, k),
    )
  else parts.push(disk('rim', 0.98, k), disk('setting', 0.923, m), disk('bevel', 0.816, h))
  for (let i = 0; i < r.ticks; i++) {
    const at = (i * 2 * Math.PI) / r.ticks
    const u = Math.cos(at),
      v = Math.sin(at)
    const tick = (n: number): Point => [n * u, n * v]
    parts.push(
      path(
        id + '-tick-' + i,
        [M(...tick(i % 3 ? 0.687 : 0.65)), L(...tick(0.754))],
        'none',
        i < r.ticks * r.level ? l : '#52538a',
        0.034,
      ),
    )
  }
  parts.push(
    disk('face', 0.577, h),
    disk('dial', 0.501, k, a, 0.043),
    path(
      id + '-reflection',
      [M(-0.452, 0.085), Q(-0.396, 0.59, 0.24, 0.39), Q(-0.1, 0.41, -0.452, 0.085), Z],
      h,
    ),
  )
  if (r.emblem === 'star') {
    parts.push(star(id + '-emblem', 0, 0, 0.465, a), star(id + '-spark', 0, 0, 0.283, m))
  } else if (r.emblem === 'orbit') {
    parts.push(
      oval(id + '-planet', 0, 0, 0.262, 0.262, a),
      path(id + '-ring', [M(-0.436, -0.087), C(-0.57, -0.49, 0.67, 0.08, 0.41, 0.17)], 'none', m, 0.047),
      oval(id + '-moon', 0.274, 0.254, 0.059, 0.059, l),
    )
  } else
    parts.push(
      path(
        id + '-bolt',
        [
          M(0.186, 0.415),
          L(-0.31, -0.061),
          L(-0.074, -0.041),
          L(-0.186, -0.42),
          L(0.317, 0.07),
          L(0.076, 0.05),
          Z,
        ],
        a,
        m,
        0.023,
      ),
    )
  parts.push(
    path(
      id + '-specular',
      [M(-0.854, 0.36), Q(-0.685, 0.833, -0.25, 0.88), Q(-0.72, 0.684, -0.854, 0.36), Z],
      m,
    ),
    star(id + '-glint', -0.69, 0.61, 0.141, m),
  )
  return parts
}
export function drawAccessory(id: string, r: Recipe): Drawing {
  const parts: Shape[] = [],
    ports: Record<string, Point> = {}
  const { housing: h, ink: k, accent: a, metal: m, lamp: l } = r
  const pair = r.preset === 'headset',
    cup = pair || r.preset === 'earcup'
  if (!cup && (r.touch !== 'off' || r.boom !== 'off')) throw Error('Only earcups support a hand or boom')
  const radius = pair ? 0.389 : 1
  const sign = (side: string) => (side === 'left' ? -1 : 1)
  const center = (side: string): Point => [pair ? sign(side) * 0.96 : 0, 0]
  if (pair) {
    const bridge = [M(-0.97, 0), C(-1.39, 1.96, 1.39, 1.96, 0.97, 0)]
    for (const [name, width, fill] of [
      ['edge', 0.252, k],
      ['band', 0.196, h],
      ['stripe', 0.062, a],
    ] as const)
      parts.push(path(id + '-' + name, bridge, 'none', fill, width))
  }
  if (r.preset === 'pin') {
    for (const side of [-1, 1]) {
      const pin = group(id + '-wing-' + (side < 0 ? 'a' : 'b'), [
        path(
          id + '-fin-' + (side < 0 ? 'a' : 'b'),
          [M(0.46, 0.46), L(1.96, 0.83), L(1.52, 0.04), L(1.16, -0.24), L(0.51, -0.38), Z],
          m,
          k,
          0.064,
        ),
        path(
          id + '-flash-' + (side < 0 ? 'a' : 'b'),
          [M(0.61, 0.17), L(1.79, 0.675), L(1.34, 0.069), L(0.73, -0.178), Z],
          a,
        ),
      ])
      pin.transform = { scale: { x: side, y: 1 } }
      parts.push(pin)
    }
  }
  if (r.boom !== 'off') {
    const side = sign(r.boom),
      [x, y] = center(r.boom)
    const stem = [M(0, -0.55), Q(-0.78, -1.69, -2.08, -1.27)]
    const g = group(id + '-boom', [
      path(id + '-cable', stem, 'none', k, 0.15),
      path(id + '-wire', stem, 'none', h, 0.08),
      oval(id + '-mic', -2.08, -1.27, 0.38, 0.184, h, k, 0.065),
      oval(id + '-led', -2.25, -1.25, 0.081, 0.066, l),
    ])
    g.transform = { translate: { x, y }, scale: { x: side * radius, y: radius } }
    parts.push(g)
    ports.mic = [x - side * radius * 2.08, y - 1.27 * radius]
  }
  for (const side of pair ? ['left', 'right'] : ['center']) {
    const [x, y] = center(side)
    const layer = group(id + '-' + side, disc(id + '-' + side, r, cup))
    layer.transform = { translate: { x, y }, scale: { x: r.aspect * radius, y: radius } }
    parts.push(layer)
    ports[side] = [x, y]
  }
  let contact
  if (r.touch !== 'off') {
    const side = sign(r.touch),
      [x, y] = center(r.touch)
    const target: Point = [x + side * 0.49 * r.aspect * radius, y + 0.21 * radius]
    const scale = r.handScale * radius,
      angle = -side * r.handAngle,
      theta = (angle * Math.PI) / 180
    // The accessory and the hand share one local frame. Align the measured
    // pad after rotating it so the point stays fixed as the hand size changes.
    const pose = drawHand(
      id + '-hand',
      hand.parse({
        type: 'Hand',
        side: r.touch,
        pose: 'touch-headphone',
        palmRotation: 166 * side,
        skin: r.skin,
        fingerSpread: 0.45,
        thumb: [6, 10, 6],
      }),
    )
    const { pad } = pose.controls as { pad: Point }
    const tx = target[0] - scale * (pad[0] * Math.cos(theta) - pad[1] * Math.sin(theta))
    const ty = target[1] - scale * (pad[0] * Math.sin(theta) + pad[1] * Math.cos(theta))
    const g = group(id + '-hand', pose.parts)
    g.transform = { translate: { x: tx, y: ty }, scale, rotate: angle }
    parts.push(g)
    contact = { target, pad, binding: g.transform }
  }
  return { parts, controls: { ports, contact } }
}
