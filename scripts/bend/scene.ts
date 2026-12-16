import { label } from './labels'
import { z } from 'zod'
import {
  bendSheet,
  bindBend,
  binding,
  poseBend,
  type Binding,
} from '../../src/motion/bend'
import type { Point } from '../../src/illustration/art'
import { replacement } from '../../src/characters/breakdowns'
import { compileExposures, exposureBook } from '../../src/characters/exposures'
import { emptyMotion } from '../../src/motion/core'
import { parseFilm } from '../../src/film/core'

export const plan = z
  .object({
    version: z.literal(1),
    keys: z.array(z.tuple([z.number().int().min(0).max(127), z.number()])),
    overrides: z.array(replacement),
    elbow: binding,
    knee: binding,
    press: z.object({ stretch: z.number().min(0).max(0.3) }).strict(),
  })
  .strict()
  .refine(
    (p) =>
      p.knee.cuff - p.knee.influence <= 32 &&
      p.elbow.cuff - p.elbow.influence <= 26,
    'Guard detached',
  )
  .refine(
    (p) =>
      p.elbow.id !== p.knee.id &&
      p.overrides.every(
        (o) =>
          [p.elbow.id, p.knee.id].includes(o.view) &&
          o.ink.length &&
          o.ink.every((line) => line.length >= 3),
      ),
    'Check limb and replacement fold',
  )
export type Plan = z.infer<typeof plan>
export const points = (line: Point[]) =>
  line.map(([x, y]) => +x.toFixed(3) + ',' + +y.toFixed(3)).join(' ')
const ink = '#14233b'
const path = (d: string, fill: string, width = 0, color = ink) =>
  `<path d="${d}" fill="${fill}" stroke="${width ? color : 'none'}" stroke-width="${width}"/>`
const ring = (line: Point[], fill: string, width = 0) =>
  path('M' + points(line) + 'Z', fill, width)
const armEnd =
  path(
    'M15 -35 Q36 -34 53 -43 L74 -44 Q86 -44 92 -35 L102 -13 Q107 -2 99 6 L78 26 Q72 32 53 25 L14 28Z',
    '#38547b',
    5,
  ) +
  path('M36 -28 L58 -37 78 -38 87 -28 55 -24 47 -10 31 -10Z', '#7695ad') +
  path(
    'M46 26 Q54 10 64 6 L75 -2 Q88 -10 92 -1 L89 16 Q87 26 77 29 Q55 39 39 26Z',
    '#273956',
    4,
  ) +
  path('M96 -15L81 -12M93 -26L76 -22M68 4L78 10', 'none', 3) +
  path('M-32 -37L10 -38 29 -26 31 24 15 35 -28 34Z', '#253752', 5) +
  path('M-22 -36V32H-9V-36Z', '#5aded1') +
  path('M1 -31L18 -22V-8L1 -14Z', '#69839b') +
  path('M-10 -12H12V14H-10Z', '#f8d57f', 4) +
  path('M-5 -6H5V8H-5Z', ink)
const boot =
  path(
    'M10 -32L53 -30Q62 -27 66 -42L75 -71Q80 -90 98 -89L109 -85 Q119 -77 119 -56 L111 -4 114 24Q113 38 97 39L19 35Z',
    '#304662',
    5,
  ) +
  path('M92 -85Q81 -81 78 -64L76 -54Q83 -41 99 -39L103 -73Z', '#5aded1') +
  path('M73 -38L88 -36 M70 -28 L86 -26 M68 -18 L82 -14', 'none', 4, '#fff3c9') +
  path(
    'M99 -86L111 -84 Q121 -83 120 -54L114 -15 117 27 109 37 96 37 98 6 94 -13Z',
    '#192941',
    4,
  ) +
  path('M108 -71L106 -51M105 13V27', 'none', 4, '#668ca1') +
  path('M-39 -38Q-23 -46 -1 -43L31 -37 41 10 30 37 -30 39Z', '#226476', 5) +
  path('M-34 -36L-7 -39 21 -36 27 2 4 16 -22 13Z', '#52cfc3', 3) +
  path('M-21 -22L-6 -30 9 -22 -5 -12Z', '#edffdb') +
  path('M-26 23L33 20 34 29 -26 33Z', '#ffbd58')
export function limb(
  b: Binding,
  knee: boolean,
  degrees: number,
  f: number,
  override?: Plan['overrides'][number],
) {
  const rig = bindBend(b),
    p = poseBend(rig, degrees, f),
    base = knee ? '#ce6845' : '#ffa733',
    shade = knee ? '#893e42' : '#e75b2c',
    lit = knee ? '#f39660' : '#ffd566'
  const [x, y] = b.pivot
  const id = (label: string) => 'id="' + b.id + '-' + f + '-' + label + '"'
  const paint = ring(p.paint, knee ? '#ffc484' : '#fff1bb').replace(
    '<path',
    '<path ' + id('stripe'),
  )
  const fold =
    override?.view === b.id
      ? `<defs><clipPath ${id('clip')}>${ring(p.outline, ink)}</clipPath></defs><g clip-path="url(#${b.id}-${f}-clip)">${override.ink.map((poly) => ring(poly, ink)).join('')}</g>`
      : p.fold.length
        ? ring(p.fold, shade, 2)
        : ''
  const shape =
    ring(p.outline, base).replace('<path', '<path ' + id('skin')) +
    ring(p.ribbon(0, 1), lit) +
    ring(p.ribbon(3, 4), shade) +
    (b.foldAbove ? paint + fold : fold + paint) +
    ring(p.outline, 'none', 5)
  const end = `<g ${id('guard')} transform="rotate(${degrees}) translate(${b.cuff} 0)">${knee ? boot : armEnd}</g>`
  const start = knee
    ? path(
        'M-210 -49Q-197 -76 -144 -65L-109 -58 -116 61 -188 70 Q-210 60 -210 33Z',
        '#365570',
        5,
      ) +
      path('M-136 -60L-143 60 -124 61 -118 -59Z', '#5aded1') +
      path('M-198 -36L-173 -56 -151 -51 -163 -29 -197 -16Z', '#6283a0')
    : path(
        'M-195 28Q-204 -23 -175 -44Q-146 -58 -110 -44L-119 51Q-181 61 -195 28Z',
        '#f07625',
        5,
      ) +
      path('M-161 -45L-166 49M-151 -46L-156 49', 'none', 5, '#ffe6a1') +
      path('M-143 -16L-123 -14 -126 17 -146 15Z', ink, 3) +
      path('M-139 -7L-131 0 -140 8Z', '#fff6ca')
  return {
    p,
    art: `<g ${id('joint')} transform="translate(${x} ${y}) scale(${b.mirror ? -1 : 1} 1) rotate(90)">${shape}<g transform="translate(${(knee ? 144 : 130) - b.influence} 0)">${start}</g>${end}</g>`,
  }
}
export function scene(p: Plan, row: ReturnType<typeof bendSheet>[number]) {
  const { frame, angle, override } = row
  const limbs = [
    limb(p.elbow, false, angle, frame, override),
    limb(p.knee, true, angle, frame, override),
  ]
  const a = angle.toFixed(0) + '°'
  const art = limbs.map((l) => l.art).join('') + label(a, 640, 165, 2)
  return { art, limits: limbs.map((l) => l.p.loss) }
}
const field = (x: number, title: string) =>
  `<g transform="translate(${x} 0)"><circle cy="348" r="222" fill="#1e3851" stroke="#34516a" stroke-width="2"/>${Array.from({ length: 60 }, (_, i) => `<path transform="rotate(${i * 6} 0 348)" d="M0 104V${i % 5 ? 110 : 119}" stroke="${i % 5 ? '#37586c' : '#6792a2'}" stroke-width="2"/>`).join('')}${label(title, 0, 661, 1.25)}</g>`
export const backdrop = `<rect width="1280" height="720" fill="#11243a"/>${field(324, '01   SLEEVE') + field(956, '02   KNEE   /   MIRRORED')}<path stroke="#3c596d" d="M640 220V620"/>${label('JOINT STUDIES   /   01', 640, 44, 1.6) + label('BEND', 640, 134, 1.2)}`
export const svg = (body: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="720" viewBox="0 0 1280 720" stroke-linejoin="round" stroke-linecap="round">${backdrop + body}</svg>`
export function sweep(input: unknown) {
  const p = plan.parse(input),
    rows = bendSheet({ keys: p.keys, overrides: p.overrides })
  const cells = rows.map((r) => scene(p, r)),
    frames = rows.length
  const drawings = rows.map((r) => 'pose' + r.frame)
  const source = svg(
    '<g id="sweep">' +
      cells.map((c, i) => `<g id="pose${i}">${c.art}</g>`).join('') +
      '</g>',
  )
  const book = exposureBook(
    {
      version: 1,
      source: { kind: 'svg', text: source },
      asset: { kind: 'svg', source },
      motion: { ...emptyMotion(), previewDuration: frames / 24 },
    },
    {
      version: 1,
      fps: 24,
      frames,
      layers: [
        {
          id: 'sweep',
          drawings,
          ranges: drawings.map((drawing, start) => ({
            start,
            end: start + 1,
            drawing,
          })),
        },
      ],
    },
  )
  const { project } = compileExposures(book)
  const film = parseFilm({
    version: 1,
    id: 'bend',
    title: 'Joint studies',
    fps: 24,
    width: 1280,
    height: 720,
    background: '#11243a',
    projects: { study: project },
    shots: [
      {
        id: 'Bend',
        project: 'study',
        durationFrames: frames,
        camera: [{ frame: 0, x: 640, y: 360, scale: 1 }],
      },
    ],
  })
  return {
    film,
    rows: rows.map((r, i) => ({ ...r, limits: cells[i]!.limits })),
    rest: svg(scene(p, { frame: 0, angle: 0, override: undefined }).art),
  }
}
