import { stationArt, parcel } from '../body/depot.mts'
import { actor } from '../body/actors.mts'
import { character } from '../body/demo.mts'
import { bank } from '../spatial/demo.mts'
import { shadows } from '../body/acting.mts'
import { turnArt, lips, angles } from '../turn/art.mts'
import type { BodyPlan } from '../../src/characters/body'
import type { PropertyTrack } from '../../src/motion/core'
import type { Layer } from '../../src/spatial/schema'
const {
  layer,
  rect,
  line,
  poly,
  repeat,
  fade,
  at,
  arc,
  m,
  q,
  oval,
  dot,
  star,
  gradient,
  path,
  l,
  part,
} = stationArt
const ink = '#191733',
  navy = '#252351',
  steel = '#484985',
  lilac = '#9294e9',
  mint = '#74ffea',
  gold = '#ffd36c',
  hot = '#fa7060',
  white = '#fffae4'
const r = (
  x: number,
  y: number,
  w: number,
  h: number,
  c: string,
  b = 3,
  t = 0,
) => rect(x, y, w, h, c, b, t, ink)
const loop = (x: number, y: number, radius: number, c: string, width: number) =>
  dot(x, y, radius, 'none', width, c)
const group = (id: string, body: string, attrs = '') =>
  `<g id="${id}" data-motion-units="document" ${attrs}>${body}</g>`
const ring = (n: number, draw: (i: number) => string) =>
  repeat(n, (i) => at(0, 0, draw(i), (360 * i) / n))
function skyline() {
  const sky =
    r(-220, -160, 1450, 720, 'url(night)') +
    repeat(158, (i) => {
      const x = ((317 * i) % 1091) - 59,
        y = (i * i * 17 + 53 * i) % 275
      return i % 15
        ? dot(x, y, 0.42 + (i % 5) * 0.21, i % 4 ? white : mint)
        : part('glint-' + i, star(x, y, 2.4 + (i % 6), i % 2 ? mint : white))
    })
  const ribbons = repeat(12, (i) =>
    fade(
      0.065,
      path(
        m(-82, 100 + i * 8) +
          q(102, 174 + i * 9, 474, 80 + i * 8) +
          q(771, -36 + i * 7, 1142, 90 + i * 2) +
          l(1110, 114 + i * 2) +
          q(746, 9 + i * 7, 499, 111 + i * 8) +
          q(135, 204 + i * 9, -82, 115 + i * 8),
        '#69f6fa',
      ),
    ),
  )
  const moon = at(
    92,
    105,
    fade(
      0.07,
      dot(0, 0, 123, mint) + dot(0, 0, 105, mint) + dot(0, 0, 91, mint),
    ) +
      dot(0, 0, 81, 'url(ice)', 1.6, '#caffff') +
      path(
        m(-18, -79) +
          q(-86, -25, -43, 31) +
          q(-7, 83, 67, 44) +
          q(104, -26, 36, -72) +
          q(9, -84, -18, -79),
        '#4277b2',
      ) +
      fade(
        0.5,
        dot(14, -34, 15, '#38629c') +
          dot(4, -13, 6, '#376ba1') +
          dot(40, 23, 10, '#356198'),
      ) +
      arc(m(-147, 25) + q(-123, 1, -72, -13), mint, 2) +
      arc(
        m(83, -33) + q(196, -49, 131, -19) + q(2, 34, -147, 25),
        '#c1fff1',
        3,
      ) +
      dot(109, -12, 8, gold, 2, white),
    -18,
    0.79,
  )
  const city = (n: number, seed: number, color: string, windows: string) =>
    repeat(n, (i) => {
      const h = 19 + ((i * 73 + seed) % 85),
        w = 14 + (((i + 27) * 37) % 22)
      return at(
        -92 + (1180 * i) / n,
        382 - h,
        r(-w / 2, 0, w, h + 30, color) +
          r(-w / 3, -5, w * 0.65, 8, color) +
          (i % 4 ? '' : line('0 0,0 -25', color, 2) + dot(0, -26, 2, gold)) +
          repeat(4, (j) =>
            r(
              -w / 2 + 3,
              6 + j * 7,
              2 + ((j + seed + i) % 5) * 1.7,
              2.3,
              windows,
              1,
            ),
          ),
      )
    })
  const tower = (x: number, y: number, s: number) =>
    at(
      x,
      y,
      line('0 0,0 -41', navy, 2) +
        dot(0, -42, 2, hot) +
        poly('-8 0,8 0,20 164,-21 164', navy, 2) +
        r(-4, 7, 3, 129, mint) +
        oval(0, 11, 23, 6, steel, 2) +
        oval(0, 9, 24, 4, mint) +
        oval(0, 0, 36, 7, navy, 2) +
        oval(0, -4, 33, 4, '#ff9d85') +
        r(-13, -20, 26, 16, steel, 6, 2) +
        r(-9, -16, 18, 3, white),
      0,
      s,
    )
  const skyline =
    city(44, 14, '#535397', '#f8b5a8') +
    tower(180, 258, 0.85) +
    tower(677, 277, 0.65) +
    tower(60, 248, 0.61) +
    tower(918, 222, 1.13) +
    city(31, 42, '#323566', '#75cedd')
  const tram = part(
    'night-train',
    at(
      0,
      336,
      r(0, 0, 215, 22, ink, 10, 2) +
        r(8, 2, 199, 6, hot) +
        repeat(12, (i) => r(12 + 16 * i, 10, 12, 5, white, 1)) +
        r(197, 16, 15, 3, gold),
    ),
  )
  return { sky: sky + ribbons + moon, skyline, tram }
}
function launch() {
  const frame =
    poly('-54 47,54 47,80 201,-80 201', navy, 4) +
    r(-63, 113, 126, 60, steel, 11, 4) +
    r(-86, 165, 172, 29, ink, 10, 4) +
    r(-76, 170, 152, 8, steel) +
    r(-20, 116, 40, 37, ink, 6) +
    repeat(3, (i) => r(-12, 123 + 8 * i, 24, 4, hot, 1))
  const turbine =
    dot(0, 0, 108, ink, 4) +
    loop(0, 0, 99, steel, 10) +
    loop(0, 0, 89, '#186289', 10) +
    loop(0, 0, 82, mint, 3) +
    dot(0, 0, 79, 'url(core)') +
    ring(
      12,
      () => r(-8, -106, 16, 16, navy, 4, 2) + r(-4, -103, 8, 4, lilac, 1),
    ) +
    part(
      'rotor',
      ring(
        6,
        () =>
          arc(m(-20, -69) + q(-4, -75, 8, -71), white, 5) +
          dot(19, -69, 2, gold) +
          poly('-7 -60,0 -49,7 -60', mint),
      ),
    ) +
    part(
      'flux',
      fade(0.45, dot(0, 0, 66, mint)) +
        loop(0, 0, 59, white, 4) +
        loop(0, 0, 44, mint, 2),
    ) +
    part(
      'crown',
      at(
        0,
        -112,
        r(-43, -14, 86, 25, navy, 8, 3) +
          repeat(5, (i) =>
            part('charge-' + i, r(13 * i - 31, -7, 10, 11, gold, 2)),
          ),
      ),
    )
  return layer(
    frame + turbine,
    gradient('core', '#192f6c', '#17bbb5', '#1e7bc5'),
  )
}
function floor() {
  const rail =
    r(-130, 359, 1220, 42, navy, 4, 3) +
    r(-130, 365, 1220, 5, lilac) +
    repeat(20, (i) => r(i * 56 - 43, 377, 39, 4, mint))
  const lines =
    repeat(15, (i) =>
      line(`${150 + i * 47} 395,${-890 + i * 196} 630`, '#292652', 2),
    ) +
    [403, 427, 465, 531, 609]
      .map((y) => line(`-160 ${y},1130 ${y}`, '#211e4b', 2))
      .join('')
  const pad =
    oval(408, 466, 263, 44, ink, 3) +
    oval(408, 461, 262, 42, '#35345e', 3) +
    oval(408, 461, 242, 35, 'none', 2, '#767fc1') +
    arc(m(176, 468) + q(232, 495, 377, 494), mint, 3) +
    arc(m(454, 494) + q(587, 492, 638, 471), mint, 3) +
    repeat(7, (i) => at(366 + i * 14, 501, poly('0 0,10 0,6 3,-4 3', gold)))
  return layer(
    rail +
      r(-130, 394, 1220, 266, 'url(deck)', 0, 3) +
      lines +
      pad +
      oval(799, 451, 132, 24, '#1b173f'),
    gradient('deck', '#777bac', '#34345f', '#1a203b'),
  )
}
const speed = () =>
  path(
    m(-10, 11) + q(84, 20, 104, -41) + q(78, 53, -6, 44) + l(-12, 38),
    '#ff9952',
    2.4,
  ) +
  path(m(4, 22) + q(81, 31, 92, -14) + q(69, 39, 25, 38), gold) +
  arc(m(40, 46) + q(88, 37, 100, 2), white, 3) +
  arc(m(37, 16) + q(80, 10, 88, -18), gold, 2)
function impact() {
  return (
    part(
      'burst',
      ring(11, (i) =>
        i === 8 || i === 9
          ? ''
          : at(
              0,
              0,
              poly('-5 -78,1 -120,7 -82', i % 2 ? gold : white) +
                star(11, -111, 5, mint),
              (i % 3) * 4,
              0.85 + (i % 4) * 0.08,
            ),
      ),
      true,
    ) +
    part(
      'sparks',
      ring(13, (i) =>
        at(
          0,
          0,
          star(0, -95 - (i % 4) * 11, 5 + (i % 4), i % 2 ? gold : mint),
          -7,
        ),
      ),
      true,
    )
  )
}
const artViews = angles.filter((a) => a >= 30 && a <= 90)
export function artwork(plan: BodyPlan) {
  const { sky, skyline: city, tram } = skyline()
  const layers: Layer[] = []
  function plane(
    target: string,
    svg: string,
    z: number,
    point: [number, number] = [480, 250],
    kind: Layer['kind'] = 'plane',
  ) {
    const scale = z / 900
    layers.push({ target, kind, point: [point[0], point[1], z], scale })
    const art =
      kind === 'plane' ? `<g transform="translate(-480 -250)">${svg}</g>` : svg
    return group(target, art)
  }
  const stage =
    plane(
      'sky',
      layer(
        sky,
        gradient('night', '#151535', '#232257', '#425aa2', '#fb968b') +
          gradient('ice', '#fffde2', '#94fffa'),
      ),
      26000,
    ) +
    plane('city', layer(city), 4600) +
    plane('rail', layer(tram), 2700) +
    plane('deck-art', floor(), 1350) +
    plane('gate', launch(), 1100, [870, 259], 'object')
  // The trail consists of independent, fading sparks left on the flight path.
  const sparks = plan.props[0]!.keys.filter((k) => k.frame > 20 && k.frame < 43)
  const trail = sparks
    .map(({ point, frame }, i) => {
      const name = 'spark-' + frame
      layers.push({
        target: name,
        kind: 'object',
        point: [...point, 929],
        scale: 1,
      })
      const tint = i % 3 ? mint : gold
      return group(
        name,
        layer(
          part(
            name + '-ink',
            fade(0.25, dot(0, 0, 12, tint)) +
              star(0, 0, i % 3 ? 6 : 8, white) +
              dot(-10 + 17 * Math.sin(i * 7), 17 * Math.cos(i * 5), 2.4, tint) +
              dot(20 * Math.cos(i * 4), 19 * Math.sin(i * 5), 1.7, gold),
            true,
          ),
        ),
      )
    })
    .join('')
  const a = turnArt(artViews, [11, 47, 75])
  const carrier = actor('mira')
  const forearm =
    group('cuff-clean', carrier.forearm) +
    group(
      'cuff-streak',
      layer('<Group scale="-.83 1">' + speed() + '</Group>') + carrier.forearm,
      'opacity="0"',
    )
  const mira = character('mira', [380, 310], 1, 1, () => a.head, { forearm })
  const cargo = group(
    'crate',
    layer(impact()) +
      parcel() +
      layer(
        part(
          'thank-you',
          star(0, -59, 11, gold) +
            star(15, -48, 5, mint) +
            star(-17, -49, 4, white),
          true,
        ),
      ),
  )
  const svg = `<svg width="960" height="540" viewBox="0 0 960 540" xmlns="http://www.w3.org/2000/svg">${stage}${trail}${shadows(plan, 0)}${mira.body}${cargo}${bank('mira', 1)}</svg>`
  const tracks: PropertyTrack[] = a.tracks
  const add = (
    target: string,
    property: PropertyTrack['property'],
    values: number[][],
    pivot = false,
  ) => {
    tracks.push({
      id: 'cue:' + target + ':' + property,
      target,
      property,
      steps: 0,
      ...(pivot ? { pivot: { kind: 'root' as const } } : {}),
      keys: values.map(([f, v]) => ({
        time: f! / 24,
        value: v!,
        ease: property === 'visible' ? 'hold' : 'sine.inOut',
      })),
    })
  }
  for (const t of tracks) {
    if (t.property === 'visible') continue
    if (t.target.includes('pupil')) {
      const w = t.keys[0]!.value / 2
      const times =
        t.property === 'x'
          ? [
              [0, 1],
              [10, 2],
              [18, 4],
              [43, 4],
              [50, 3],
              [68, 2],
              [88, 1],
              [97, 0],
              [107, 0],
            ]
          : [
              [0, 2],
              [13, 1],
              [20, 0],
              [33, -4],
              [38, -4],
              [44, 0],
              [53, 2],
              [75, 3],
              [98, 1],
              [107, 1],
            ]
      t.keys = times.map(([f, v]) => ({
        time: f! / 24,
        value: v! * (t.property === 'x' ? w : 1),
        ease: 'sine.inOut',
      }))
    } else
      t.keys = [
        [0, 1],
        [14, 0],
        [21, 5],
        [32, 5],
        [40, -2],
        [47, -3],
        [56, 3],
        [74, 1],
        [83, 5],
        [96, 1],
        [107, 1],
      ].map(([f, v]) => ({ time: f! / 24, value: v!, ease: 'sine.inOut' }))
  }
  for (const { frame: f } of sparks) {
    const id = 'spark-' + f + '-ink'
    add(id, 'visible', [
      [0, 0],
      [f, 1],
      [f + 12, 0],
    ])
    add(id, 'opacity', [
      [0, 1],
      [f + 3, 1],
      [f + 12, 0],
    ])
    add(id, 'y', [
      [0, 0],
      [f, 0],
      [f + 12, -18],
    ])
  }
  add('night-train', 'x', [
    [0, -230],
    [107, 1230],
  ])
  add(
    'rotor',
    'rotation',
    [
      [0, 0],
      [21, 116],
      [61, 174],
      [107, 192],
    ],
    true,
  )
  add('flux', 'opacity', [
    [0, 0.12],
    [17, 0.54],
    [22, 1],
    [30, 0.05],
    [107, 0.13],
  ])
  for (let i = 0; i < 5; i++)
    add('charge-' + i, 'opacity', [
      [0, 0.12],
      [3 * i + 1, 0.12],
      [3 * i + 3, 1],
      [21, 1],
      [23, 0.1],
    ])
  for (let i = 0; i < 158; i += 15)
    add(
      'glint-' + i,
      'opacity',
      Array.from({ length: 6 }, (_, j) => [
        21 * j,
        0.5 + 0.46 * Math.sin(i + 3 * j),
      ]),
    )
  for (const [i, name] of ['burst', 'sparks'].entries()) {
    add(name, 'visible', [
      [0, 0],
      [44 + i, 1],
      [47 + i * 5, 0],
    ])
    for (const prop of ['scaleX', 'scaleY'] as const)
      add(
        name,
        prop,
        [
          [0, 0.6],
          [44 + i, 0.6],
          [48 + i * 4, 1.35],
        ],
        true,
      )
    add(name, 'opacity', [
      [0, 1],
      [45 + i, 1],
      [47 + i * 5, 0],
    ])
  }
  const blink = [
    [0, 0],
    [21, 1],
    [26, 0],
    [42, 1],
    [51, 0],
    [80, 1],
    [83, 0],
  ]
  add(
    'box-awake',
    'visible',
    blink.map(([f, v]) => [f!, 1 - v!]),
  )
  add('box-blink', 'visible', blink)
  add('box-sprout', 'y', [
    [0, 0],
    [22, -2],
    [30, 3],
    [43, 1],
    [46, -3],
    [53, 1],
    [66, 0],
    [79, 0],
    [84, 3],
    [87, -2],
    [90, 0],
    [107, 1],
  ])
  add('thank-you', 'visible', [
    [0, 0],
    [82, 1],
    [95, 0],
  ])
  add('thank-you', 'y', [
    [0, 0],
    [82, -6],
    [95, 12],
  ])
  add('thank-you', 'opacity', [
    [0, 1],
    [90, 1],
    [95, 0],
  ])
  const expressions: [[number, string], ...[number, string][]] = [
    [0, 'rest'],
    [7, 'soft'],
    [9, 'smile'],
    [14, 'soft'],
    [16, 'rest'],
    [17, 'round'],
    [31, 'rest'],
    [33, 'press'],
    [41, 'teeth'],
    [42, 'open'],
    [46, 'teeth'],
    [47, 'press'],
    [56, 'round'],
    [57, 'gasp'],
    [63, 'round'],
    [65, 'rest'],
    [81, 'soft'],
    [84, 'smile'],
  ]
  const turn = {
    version: 1,
    actor: 'mira',
    views: artViews,
    angles: [
      [0, 40],
      [13, 40],
      [24, 68],
      [32, 83],
      [37, 83],
      [47, 60],
      [58, 50],
      [72, 60],
      [87, 50],
      [98, 30],
      [107, 30],
    ],
    mouth: expressions.map(([frame, n]) => ({
      frame,
      value: n === 'press' ? 'seal' : n,
    })),
    drawings: lips.map((value) => ({
      value,
      targets: artViews.map((v) => 'look-' + v + '-' + value),
    })),
  }
  return { svg, tracks, layers, model: mira.model, turn }
}
