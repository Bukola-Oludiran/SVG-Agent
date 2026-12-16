import { paintAir } from './air'
import type { CourseInput, XY } from '../../src/film/course/plan'
import {
  dot,
  flame,
  fill,
  group,
  line,
  randomSeries,
  rect,
  repeat,
} from './port'
type Prop = NonNullable<CourseInput['props']>[number]
type Key = Prop['keys'][number]
type Knot = [number, number, number]
const n = (x: number) => Number(x.toFixed(3))
const flight: Knot[] = [
  [0, 364, 296],
  [5, 344, 288],
  [12, 319, 269],
  [18, 308, 307],
  [23, 337, 317],
  [26, 383, 303],
  [34, 563, 269],
  [40, 634, 296],
  [48, 765, 257],
  [53, 829, 280],
  [61, 975, 210],
  [67, 1091, 176],
  [72, 1167, 160],
  [77, 1277, 135],
  [83, 1340, 193],
  [88, 1450, 224],
  [96, 1600, 259],
  [104, 1771, 228],
  [110, 1848, 245],
  [116, 1924, 174],
  [121, 2002, 120],
  [129, 2103, 75],
  [134, 2120, 88],
  [142, 2181, 111],
  [147, 2285, 61],
  [155, 2424, 102],
  [161, 2514, 89],
  [170, 2706, 38],
  [174, 2805, 19],
  [182, 2938, -4],
  [186, 3008, 36],
  [191, 3119, 112],
  [197, 3220, 153],
  [205, 3268, 112],
  [212, 3229, 85],
  [216, 3200, 104],
  [221, 3188, 138],
  [229, 3174, 151],
  [236, 3172, 149],
  [242, 3214, 130],
  [248, 3242, 107],
  [253, 3305, 46],
  [262, 3277, -12],
  [271, 3378, -118],
  [287, 3465, -310],
]
function follow(f: number): XY {
  const j = flight.findIndex((k) => k[0] > f)
  if (j <= 0) {
    const k = flight[j < 0 ? flight.length - 1 : 0]!
    return [k[1], k[2]]
  }
  const a = flight[j - 1]!,
    b = flight[j]!,
    c = flight[j - 2] ?? a,
    d = flight[j + 1] ?? b
  const span = b[0] - a[0],
    s = (f - a[0]) / span
  const v = (i: 1 | 2) =>
    n(
      a[i] +
        (b[i] - a[i]) * (s * s * (3 - 2 * s)) +
        (((b[i] - c[i]) * span) / (b[0] - c[0])) * s * (s - 1) ** 2 +
        (((d[i] - a[i]) * span) / (d[0] - a[0])) * s * s * (s - 1),
    )
  return [v(1), v(2)]
}
function insect(phase: number) {
  const w = [1, 0.51, 0.14, 0.56][phase]!
  return `<g transform="scale(.91)"><g transform="rotate(${(1 - w) * 29}) scale(1 ${w})">
 ${fill('#923141', 'M-1 -2C-9 -26 -28 -25 -21 -13Q-19 -7 -1 -2ZM-2 0C-8 -30 6 -35 8 -19Q10 -7 -2 0')}
 ${fill('#ff963a', 'M-1 -2Q-9 -21 -19 -20Q-24 -16 -14 -9L-17 -14Z M0 -3Q-5 -24 4 -25L2 -23L6 -22Q9 -10 0 -3')}
 ${fill('#ffef7e', 'M-2 -3L-16 -16L-13 -14Q-8 -14 -2 -3M1 -5L4 -20Q8 -14 1 -5')}
 ${fill('#b33b34', 'M0 1Q-13 -8 -17 1Q-16 8 -9 5Q-4 3 0 1')}
 ${fill('#ffbd38', 'M-2 1Q-10 -4 -14 1Q-13 4 -2 1')}
 ${dot('#fff4bc', -16, -15, 1.7)}${dot('#fff4bc', 3, -20, 1.5)}
 </g>
 ${line('#78283c', 'M0 -1Q6 -9 11 -6M1 -2Q3 -9 1 -10', 0.86)}
 ${fill('#792040', 'M-8 -1Q0 -4 3 -3Q7 -1 3 2L-6 1Z')}
 ${dot('#fffac4', 1, -0.8, 2.4)}
 </g>`
}
function lamp() {
  return (
    fill('#6f2449', 'M-21 -28Q0 -35 21 -28L16 16Q0 26 -16 16Z') +
    fill('url(#amber)', 'M-20 -26Q0 -32 20 -26L15 17Q0 23 -15 17Z') +
    fill('#fff3ac', 'M-12 -25Q-3 -28 4 -26L5 18Q-4 19 -11 17Z', 0.34) +
    line(
      '#ca5834',
      'M-20 -25Q1 -21 20 -25M-17 13Q-1 19 16 13M10 -28L8 18M-11 -28V17',
      1.2,
      0.76,
    ) +
    fill('#ffc95f', 'M-16 17L16 17Q1 10 -16 17') +
    dot('url(#warmth)', 0, 14, 31, 0.77) +
    flame(0, -4, 1.4) +
    line('#ffdf73', 'M-11 19Q-2 27 8 19M0 23V29', 1.1)
  )
}

export function lights() {
  const r = randomSeries(4901)
  const props: Prop[] = [],
    art: string[] = []
  const put = (p: Prop, svg: string) => {
    props.push(p)
    art.push(`<g id="${p.id}">${svg}</g>`)
  }
  paintAir(put)
  const all = (k: (f: number) => Key) =>
    Array.from({ length: 288 }, (_, i) => k(i))
  const perch = { point: [28, -1] as XY, start: 222, end: 236, blend: 5 }
  // The light settles on the drawn nose. The engine evaluates its tilted
  // position and transfers the prop back to the free flight path afterwards.
  put(
    {
      id: 'halo',
      perch,
      layer: 'front',
      keys: all((frame) => {
        const [x, y] = follow(frame)
        return {
          frame,
          x,
          y,
          scale: n(0.95 + 0.11 * Math.sin(0.63 * frame)),
          opacity: frame > 220 && frame < 239 ? 0.47 : 0.72,
        }
      }),
    },
    dot('url(#warmth)', 0, -4, 45),
  )
  for (let i = 0; i < 4; i++)
    put(
      {
        id: 'wing' + i,
        perch,
        layer: 'front',
        keys: all((frame) => {
          const [x, y] = follow(frame)
          const perched = frame >= 221 && frame <= 237
          const index = perched
            ? Math.floor((frame - 221) * 0.45) % 4
            : Math.floor(frame * 0.78) % 4
          return {
            frame,
            x,
            y,
            angle: n(perched ? -15 : Math.sin(0.25 * frame) * 18),
            scale: n(perched ? 0.74 : 1.05 + 0.1 * Math.sin(frame * 0.13)),
            opacity: index === i ? 1 : 0,
          }
        }),
      },
      insect(i),
    )
  for (let i = 0; i < 5; i++)
    put(
      {
        id: 'dustFire' + i,
        layer: 'front',
        keys: all((frame) => {
          const [x, y] = follow(frame - 1.15 * i)
          const angle = frame * 0.27 + i
          return {
            frame,
            x: n(x - 6 - i * 2.8),
            y: n(y + Math.sin(angle) * i * 2),
            scale: n(0.56 + 0.19 * Math.sin(angle)),
            opacity:
              (frame >= 217 && frame < 242) || frame < 1.2 * i
                ? 0
                : n(1 - 0.14 * i),
          }
        }),
      },
      dot('url(#warmth)', 0, 0, 13) + flame(0, 0, 1) + dot('#fff', 0, 0, 1.64),
    )
  for (const beat of ['river', 'wall', 'channel'])
    for (const at of ['off', 'land'] as const) {
      for (let j = 0; j < 2; j++) {
        const id = beat + at + j,
          keys: Key[] = []
        const color = j ? '#fff2b4' : '#f0844c'
        for (let k = 0; k <= 10; k++) {
          const t = k / 10
          keys.push({
            frame: { beat, at, offset: k },
            x: n(-32 * t * (j + 1)),
            y: n(-38 * t * (1 - t) - 5 * t),
            opacity: t === 0 ? 0 : n(1 - t),
            scale: n(0.18 + 1.13 * t),
            angle: n(t * 15),
          })
        }
        const dust = repeat(12, () =>
          group(
            -r() * 51,
            -r() * 14,
            fill(color, 'M-5 0L1 -1.7L3 1L-4 2Z'),
            n(0.25 + r()),
            r() * 150,
          ),
        )
        put(
          { id, origin: { beat, at }, layer: 'back', keys },
          dust + fill(color, 'M-44 -9Q-19 -2 3 -2Q-28 2 -44 -9Z', 0.76),
        )
      }
    }
  // Gradually switch the port lights on. The first lamps are already
  // burning at the wharf. The high view reveals the lantern procession.
  put(
    {
      id: 'blueHour',
      keys: [
        { frame: 186, x: 2240, y: -530, opacity: 0 },
        { frame: 238, x: 2240, y: -530, opacity: 0.14 },
        { frame: 272, x: 2240, y: -530, opacity: 0.41 },
        { frame: 287, x: 2240, y: -530, opacity: 0.48 },
      ],
    },
    rect('#27164f', 0, 0, 2000, 1560),
  )
  // The tower lights kindle before the first lantern clears the roof.
  const windows = repeat(2, (i) =>
    repeat(3, (j) =>
      group(
        40 + 132 * i + 28 * j,
        342,
        fill('url(#amber)', 'M-7 63V15Q0 1 7 15V63Z') +
          line('#793046', 'M0 8V63M-7 21H7M-7 38H7M-7 46H7', 2.4) +
          line('#351937', 'M-7 40H7M-5 42V62M4 42V62', 3) +
          dot('url(#warmth)', 0, 24, 38, 0.52),
      ),
    ),
  )
  put(
    {
      id: 'towerLight',
      keys: [
        { frame: 240, x: 2999, y: 0, opacity: 0 },
        { frame: 263, x: 2999, y: 0 },
        { frame: 287, x: 2999, y: 0, opacity: 0.9 },
      ],
    },
    windows,
  )
  const sparks = repeat(112, () =>
    group(
      2530 + r() * 1380,
      r() * 697 - 216,
      dot('url(#warmth)', 0, 0, 13) + flame(0, 0, 0.66, '#ffcf5c'),
      n(0.17 + r() * 0.86),
    ),
  )
  put(
    {
      id: 'stardust',
      keys: [
        { frame: 236, x: -38, y: 245, opacity: 0 },
        { frame: 260, x: -22, y: 134, opacity: 0.7 },
        { frame: 287, x: 0, y: 0, opacity: 0.89 },
      ],
    },
    sparks,
  )
  // Arrange the flight to keep the gaze line clear. Near lanterns rise
  // farther and sway more than distant ones over the same span.
  const lamps = [
    [2642, 250, 1.64],
    [2712, 51, 0.47],
    [2757, -204, 0.93],
    [2700, -43, 0.21],
    [2780, 215, 0.27],
    [2835, -93, 0.42],
    [2845, 126, 0.86],
    [2887, 282, 0.62],
    [2927, -137, 0.26],
    [2973, -50, 1.02],
    [2986, 115, 0.29],
    [3029, -194, 0.39],
    [3088, -106, 0.41],
    [3169, -191, 0.74],
    [3197, -31, 0.35],
    [3275, -132, 0.22],
    [3307, 151, 0.54],
    [3363, -48, 0.98],
    [3391, 277, 0.69],
    [3439, -166, 0.62],
    [3456, 111, 0.21],
    [3505, 194, 0.38],
    [3551, 59, 0.81],
    [3541, -74, 0.27],
    [3612, -187, 0.41],
    [3676, 296, 1.89],
    [3717, -16, 1.34],
    [3790, 153, 0.5],
    [3594, 336, 0.24],
  ] as const
  for (const [j, [x, h, depth]] of lamps.entries()) {
    const angle = n(r() * 16 - 8)
    const paths = repeat(5, () =>
      group(r() * 86 - 43, r() * 77 - 36, flame(0, 0, n(r() + 0.15)), 0.69),
    )
    const art = dot('url(#warmth)', 0, -3, 80, 0.86) + lamp() + paths
    const keys: Key[] = []
    const begin = 238 + (j % 5) * 3,
      speed = 2.26 + depth * 4.56
    for (let frame = begin; frame <= 287; frame++) {
      const f = frame - 287
      keys.push({
        frame,
        x: n(x + (depth + 0.42) * 0.8 * f + 4 * Math.sin(f * 0.132 + j)),
        y: n(h - f * speed),
        opacity: n(Math.min(1, (frame - begin) / 14)),
        scale: depth,
        angle: n(angle * 0.77 + 4.31 * Math.sin(j + frame * 0.143)),
      })
    }
    put({ id: 'paper' + j, layer: depth > 1.36 ? 'front' : 'back', keys }, art)
  }
  return { props, svg: art.join('') }
}
