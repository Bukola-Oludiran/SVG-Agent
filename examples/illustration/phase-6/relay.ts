import { defs, background, coat, path, line, at, dot, ear, fringe, group, many, ink, cream } from './ember'
import { drawingPlan, type DrawingPlan } from '../../../src/characters/drawing-interval'

type Part = DrawingPlan['parts'][number]
type Node = Part['keys'][number]['nodes'][number]
type Point = Node['p']
const frames = [0, 9, 15, 23, 34, 35, 43, 53, 71]
const angle = [0, 0, -0.045, 0.34, 0.72, 0.76, 1, 0.94, 0.96]
const dip = [0, -4, 12, 18, 6, 5, -13, -4, -8]
const sway = [0, 0, -9, -4, 17, 18, 32, 25, 28]
const parts: Part[] = []
const layers: DrawingPlan['sheet']['layers'] = []
const shaded = (name: string) => 'url(#' + name + ')'
const brass = shaded('brass')
function attachment(
  id: string,
  art: string,
  loc: (u: number, f: number) => [number, number, number?, number?],
  spacing: Part['spacing'] = 'smooth',
  fixed = false,
) {
  const keys = frames.map((frame, j) => {
    const [x, y, rotation = 0, width = 1] = loc(angle[j]!, j)
    return {
      frame,
      angle: rotation,
      width,
      nodes: [{ id: 'pivot', role: 'socket', p: [x, y] as Point }],
      view: 'local',
      swap: false,
      arc: [0, 0] as Point,
      ...(frame === 23 && !fixed ? { breakdown: 'pass' } : {}),
    }
  })
  parts.push({ id, kind: 'attachment', keys, tolerance: 0.2, spacing, pins: [], protected: [] })
  return group(id, art)
}
function outline(id: string, fill: string, stroke: number, shape: (u: number, profile: boolean) => Node[]) {
  const keys = frames.map((frame, j) => {
    const shift = ([x, y]: Point): Point => [x + sway[j]! - 89, y + dip[j]!]
    const nodes = shape(angle[j]!, frame >= 35).map((n) => ({
      ...n,
      p: shift(n.p),
      ...(n.i ? { i: shift(n.i) } : {}),
      ...(n.o ? { o: shift(n.o) } : {}),
    }))
    return {
      frame,
      angle: 0,
      width: 1,
      nodes,
      view: frame >= 35 ? 'profile' : 'front',
      swap: frame === 34,
      arc: [0, 0] as Point,
      ...(frame === 23 ? { breakdown: 'pass' } : {}),
    }
  })
  parts.push({ id, kind: 'closed', spacing: 'smooth', pins: [], protected: [], keys, tolerance: 0.15 })
  return group(id, path('M0 0Z', fill, stroke ? ink : 'none', stroke))
}
const knot = (id: string, x: number, y: number, i?: Point, o?: Point): Node => ({
  id,
  role: id,
  p: [x, y],
  ...(i ? { i } : {}),
  ...(o ? { o } : {}),
})
const farEar = attachment('backEar', ear(0, 0, 38, 1), (u, j) => [
  643 - u * 108 + sway[j]!,
  221 + dip[j]!,
  -12 * u,
  1 - 0.42 * u,
])
const nearEar = attachment('frontEar', ear(0, 0, -13, 1.02), (u, j) => [
  340 + u * 22 + sway[j]!,
  216 + dip[j]!,
  -12 * u,
])
const face = outline('face', shaded('fur'), 12, (u, profile) => {
  const x = 790 + 104 * u,
    c = 585 + 103 * u
  return [
    knot('brow', 325, 360, undefined, [339, 224]),
    knot('crown', 550, 154, [445, 158], [x - 146, 128]),
    knot('temple', x - 56, 228, [x - 95, 130], [x - 12 - 84 * u, 245]),
    ...(profile
      ? [knot('bridge', x - 82, 333, [x - 100, 292]), knot('snout', x - 10, 396), knot('lip', x - 28, 435)]
      : [
          knot('ridge', x + 31 - 95 * u, 295, [x + 13 - 93 * u, 262]),
          knot('tuft', x + 11 - 95 * u, 290),
          knot('tip', x + 60 - 119 * u, 369),
          knot('cheek', x + 13 - 90 * u, 365),
          knot('lip', x + 40 - 85 * u, 408),
        ]),
    knot('chin', c, 549, [x - 20, 514], [466, 540]),
    knot('jaw', 311, 438, [394, 506]),
    knot('beard', 343, 434),
    knot('whisker', 283, 383),
    knot('under', 326, 381),
    knot('side', 296, 333),
  ]
})
const muzzle = outline('muzzle', shaded('jaw'), 0, (u, profile) => {
  const x = 585 + 263 * u,
    c = 585 + 103 * u,
    r = 790 + 104 * u
  return [
    knot('fluff', 322, 407, undefined, [376, 358]),
    knot('cheek', x - 127, 403, [x - 184, 385], [x - 73, 427]),
    knot('ridge', x - 27 * u, 387 + 7 * u, [x - 53 * u, 418], [x + 16, 402]),
    knot('edge', profile ? r - 35 : r + 24 - 88 * u, 409, [r - 50, 402], [r - 62, 497]),
    knot('chin', c, 542, [c + 66, 538], [463, 522]),
    knot('jaw', 326, 445, [383, 499]),
    knot('tuft', 361, 439),
  ]
})
function eye(side: 'near' | 'far') {
  const right = side === 'far',
    sign = right ? -1 : 1
  const names = ['open', 'half', 'closed', 'look'].map((x) => side + '-' + x)
  const states = [0, 10, 12, 15, 17, 19, ...(right ? [35] : [])]
  layers.push({
    id: side,
    drawings: names,
    ranges: states.map((start, i) => ({
      start,
      end: states[i + 1] ?? 72,
      drawing: names[[0, 1, 2, 1, 0, 3, -1][i]!] ?? null,
    })),
  })
  const art = names
    .map((id, i) => {
      const top = i === 1 ? 'M-70 0Q-6 -8 72 3' : 'M-70 -8Q-11 -66 72 -12'
      const d = top + 'Q18 66 -70 ' + (i === 1 ? '0' : '-8') + 'Z'
      const brow = path('M-70 -46Q-39 -90 52 -53Q-30 -68 -70 -39Z', '#592038')
      const inner =
        i === 2
          ? line('M-70 3Q-3 42 73 6', ink, 12)
          : `<defs><clipPath id="clip-${id}"><path d="${d}"/></clipPath></defs>` +
            path(d, '#fff9e6') +
            `<g id="${id}-inside" clip-path="url(#clip-${id})">` +
            at(
              i === 3 ? 18 * sign : 0,
              0,
              dot(0, 0, 41, shaded('iris')) +
                dot(0, 0, 25, ink) +
                dot(11 * sign, -15, 10, '#ffffff') +
                dot(-17 * sign, 11, 4, '#83ffdf'),
            ) +
            '</g>' +
            line(d, ink, 7) +
            line(top, ink, 12)
      return group(id, `<g transform="scale(${sign} 1)">` + brow + inner + '</g>', i === 0)
    })
    .join('')
  const g = attachment(side, art, (u, j) => [
    (right ? 699 + 93 * u : 467 + 199 * u) - 89 + sway[j]!,
    330 + dip[j]! + 5 * u,
    right ? 3 * u : -4 * u,
    right ? Math.max(0.17, 1 - 1.13 * u) : 1 - 0.14 * u,
  ])
  parts.at(-1)!.feature = side + 'Eye'
  return g
}
const eyes = eye('near') + eye('far')
layers.push({
  id: 'smile',
  drawings: ['both', 'one'],
  ranges: [
    { start: 0, end: 35, drawing: 'both' },
    { start: 35, end: 72, drawing: 'one' },
  ],
})
const snout =
  attachment(
    'smile',
    group('both', line('M-4 31Q19 62 54 49', '#692338', 7)) +
      group('one', line('M-4 31Q9 46 15 42', '#692338', 7), false),
    (u, j) => [496 + 263 * u + sway[j]!, 400 + dip[j]!, 0, 1 - 0.7 * u],
  ) +
  attachment(
    'nose',
    line('M-4 31Q-34 75 -88 51', '#692338', 7) +
      line('M-105 22l6 1M-88 35l4 1M-68 17l7 1', '#be6347', 6) +
      path('M-59 -3Q-1 -38 43 -4Q34 31 -3 34Q-36 29 -59 -3Z', ink) +
      line('M-33 -3q15 -8 36 -4', '#a66578', 7),
    (u, j) => [496 + 263 * u + sway[j]!, 400 + dip[j]!, -3 * u, 1 - 0.16 * u],
  )
const badge = attachment(
  'radio',
  dot(0, 0, 61, ink) +
    dot(0, 0, 51, brass) +
    dot(0, 0, 40, '#303b64') +
    path('M-27 -3L0 -25L27 -3L0 20Z', '#6fdacf') +
    path('M-20 6L0 22L20 6L0 33Z', cream) +
    line('M-32 -31Q0 -56 33 -30', cream, 4),
  (u, j) => [236 + u * 70 + sway[j]!, 318 + dip[j]!, -12 + u * 10],
)
const locks = attachment(
  'locks',
  at(-530, -180, fringe(0)),
  (u, j) => [441 + u * 118 + sway[j]!, 180 + dip[j]!, [0, -1, 1, -3, -6, -6, -1, 2, 0][j]!],
  'late',
)
parts.at(-1)!.keys[3]!.arc = [-6, -12]
parts.at(-1)!.keys[6]!.arc = [8, -9]
const whiskers = attachment('whiskers', line('M0 0L-106 -23M11 15L-94 47', '#702a39', 5), (u, j) => [
  297 + u * 34 + sway[j]!,
  402 + dip[j]!,
])

// The dial and wrist share a contact at the top of the brass rim.
const instrument = group(
  'dial',
  at(
    1060,
    671,
    dot(0, 0, 209, ink) +
      dot(0, 0, 196, brass) +
      dot(0, 0, 174, '#7a3440') +
      dot(0, 0, 164, brass) +
      dot(0, 0, 153, '#15203e') +
      dot(0, 0, 121, '#29556c') +
      dot(0, 0, 114, '#102344') +
      many(48, (i) =>
        at(0, 0, line('M0 -145V' + (i % 4 ? -134 : -122), i % 4 ? '#80bfc9' : cream, i % 4 ? 3 : 6), i * 7.5),
      ) +
      many(8, (i) => at(0, 0, path('M-6 -104L0 -113L6 -104L0 -95Z', cream), 45 * i)) +
      path('M-13 7L83 -91L12 16L-25 36Z', '#ff6245') +
      dot(0, 0, 29, brass) +
      dot(0, 0, 17, ink) +
      dot(0, 0, 9, '#7bede5') +
      many(12, (i) => at(0, 0, dot(0, -184, 7, '#802e3c') + dot(-1, -186, 3, cream), 30 * i)),
  ),
)
const sleeve = group(
  'sleeve',
  path('M681 748Q688 648 783 606L878 490L960 563L871 768Z', '#1d3960', ink, 12) +
    path('M708 720L839 555L915 601L853 725Z', '#33778b') +
    path('M801 579L822 553L909 627L894 658ZM766 619L783 600L882 678L868 707Z', '#f9ae43', ink, 6) +
    line('M730 682L792 620L775 647L811 630', '#142442', 9),
)
const glove = attachment(
  'glove',
  path(
    'M-211 48Q-171 -31 -99 -29L-58 -33Q-37 -35 -19 -27L39 -18Q71 -15 77 11L82 48Q84 77 58 72Q47 69 43 56Q39 88 14 78L4 69Q0 99 -27 90L-39 74Q-69 98 -84 82L-104 59L-164 117Z',
    '#583750',
    ink,
    11,
  ) +
    path('M-201 43Q-156 -30 -98 -25L-48 -29L31 -15L54 -5Q-53 -14 -75 12L-142 71Z', '#b9654f') +
    path('M-147 9L-111 -14L-84 -9L-99 5L-82 20L-117 47Z', '#e99854') +
    line('M-39 74L-49 38Q-52 18 -38 11M4 69L-6 28Q-8 9 4 3M43 56L36 23L28 12', ink, 7) +
    line('M-72 62L-63 71M-32 58L-25 71M12 48L19 61M54 40L62 53', '#d58059', 5) +
    line('M-126 -17Q-49 -45 42 -10', '#ffd784', 6) +
    path('M-240 50L-191 -2L-113 83L-157 139Z', shaded('collar'), ink, 10) +
    line('M-213 27L-147 104', '#ffbd55', 8) +
    dot(-178, 56, 14, ink) +
    dot(-178, 56, 9, brass),
  (_, j) => [1060, 475, [0, 0, -1, -2, -3, -3, -1, 0, 0][j]!],
  'early',
  true,
)
parts.at(-1)!.pins.push({ node: 'pivot', start: 0, end: 72, point: [1060, 475] })
const torso = attachment('torso', at(-855, -570, coat), () => [766, 570], 'linear', true)
parts.at(-1)!.protected = ['pivot']
const seam = attachment('piping', line('M-10 1L-34 30', '#ffba62', 6), () => [766, 570], 'linear', true)
const svg =
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 720" width="1280" height="720">` +
  defs +
  background +
  torso +
  seam +
  farEar +
  nearEar +
  face +
  muzzle +
  snout +
  whiskers +
  eyes +
  badge +
  locks +
  instrument +
  sleeve +
  glove +
  '</svg>'
export const relay = drawingPlan.parse({
  version: 1,
  svg,
  parts,
  sheet: { version: 1, frames: 72, fps: 24, layers },
  seams: [{ a: { part: 'torso', node: 'pivot' }, b: { part: 'piping', node: 'pivot' }, tolerance: 0.1 }],
})
