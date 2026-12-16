import type { CourseInput } from '../../src/film/course/plan'
import {
  dot,
  fill,
  flame,
  group,
  line,
  randomSeries,
  rect,
  repeat,
  sailboat,
} from './port'

type Prop = NonNullable<CourseInput['props']>[number]
type Key = Prop['keys'][number]
const rnd = (v: number) => Math.round(v * 1000) / 1000
function track(a: number, b: number, step: number, fn: (f: number) => Key) {
  const keys: Key[] = []
  for (let i = a; i < b; i += step) keys.push(fn(i))
  keys.push(fn(b))
  return keys
}

// An arbour in the opening shot. The leaves and flowers are drawn in three values.
function vine() {
  const r = randomSeries(64102)
  function rosette() {
    return (
      repeat(5, (j) =>
        group(
          0,
          0,
          fill(
            j % 3 ? '#fa5d52' : '#cc404f',
            'M0 0Q-7 -4 -5 -12L-1 -11L1 -15Q8 -11 1 0',
          ) + fill('#ffab59', 'M-4 -8L-5 -12L-2 -11L0 -14Q4 -13 3 -11Z'),
          1,
          j * 72,
        ),
      ) +
      dot('#ffe886', 0, 0, 2.5) +
      dot('#ffaf53', -1, -0.4, 1)
    )
  }
  const spray = (x: number, y: number, angle: number, scale: number) =>
    group(
      x,
      y,
      fill(
        '#251936',
        'M-2 -16Q20 -20 36 -3Q20 -7 13 -4Q34 -3 40 13L24 8L28 15Q10 12 0 4Q7 23 3 27L-9 -2Z',
      ) +
        fill(
          '#56315d',
          'M-5 -14Q19 -20 38 0Q27 -8 3 -9Q22 -1 27 7Q0 0 -5 -14Z',
        ) +
        fill('#ef7a53', 'M6 -14Q24 -15 36 -2Q19 -13 6 -14M30 5Q42 7 41 17Z') +
        group(29, -11, rosette(), 0.57, r() * 130) +
        group(5, 6, rosette(), 0.81, r() * 360),
      scale,
      angle,
    )
  return (
    fill('#251731', 'M-69 -73L140 -44Q56 -16 24 4Q7 18 2 81L-64 90Z') +
    line('#3c1a3d', 'M3 3Q63 -36 153 -10Q188 2 221 -15M-4 6Q-26 43 2 91', 3.4) +
    spray(43, -6, 35, 1.3) +
    spray(83, -23, 15, 1.2) +
    spray(135, -14, 49, 0.66) +
    spray(192, -12, 4, 0.6) +
    spray(1, 35, 58, 1.42) +
    spray(0, 92, 4, 0.87) +
    spray(10, 8, 20, 1.5)
  )
}

export function paintAir(put: (p: Prop, svg: string) => void) {
  const r = randomSeries(851)
  put(
    { id: 'gardenArch', layer: 'front', keys: [{ frame: 0, x: 14, y: 209 }] },
    vine(),
  )
  for (let i = 0; i < 5; i++) {
    put(
      {
        id: 'petal' + i,
        layer: 'front',
        keys: track(0, 49, 2, (f) => {
          const t = f + i * 6,
            s = Math.sin(t * 0.32)
          return {
            frame: f,
            x: rnd(214 - i * 13 - 2.2 * f + 9 * s),
            y: rnd(203 + t * 2.43 + 3 * Math.cos(t * 0.3)),
            angle: rnd(t * 12),
            opacity: rnd(Math.min(0.95, (49 - f) / 9)),
            scale: rnd(0.45 + 0.28 * Math.cos(0.14 * t)),
          }
        }),
      },
      fill(i % 2 ? '#ec4946' : '#ff8061', 'M-8 1Q-3 -8 8 -1Q6 4 -8 1Z') +
        fill('#ffe386', 'M-8 1Q-2 -4 7 -1Z'),
    )
  }
  // Reflections live with the lagoon. Each of the four sets catches the
  // sun at a different time and drifts independently of the camera.
  for (let j = 0; j < 4; j++) {
    const shards = repeat(61, () => {
      const y = r() * 220,
        x = (r() + r() - 1) * (58 + y * 0.83)
      return group(
        x,
        y,
        fill('#fff4ac', 'M-23 0L7 -2L4 0L30 1L-9 2Z') +
          (r() < 0.075 ? flame(3, 0, 1.2) : ''),
        rnd(0.23 + r() * 0.65),
      )
    })
    put(
      {
        id: 'glare' + j,
        layer: 'far',
        keys: track(0, 112, 2, (f) => {
          const a = f * 0.38 + j * Math.PI * 0.5
          return {
            frame: f,
            x: rnd(297 + 9 * Math.cos(a * 0.51 + j)),
            y: rnd(152 - 1.8 * Math.sin(a)),
            opacity: rnd(
              (0.38 + 0.36 * Math.cos(a)) * Math.min((112 - f) / 14, 1),
            ),
          }
        }),
      },
      shards,
    )
  }
  for (const [i, [px, py, s]] of (
    [
      [523, 299, 0.64],
      [669, 289, 0.43],
      [1876, 263, 0.69],
    ] as const
  ).entries()) {
    put(
      {
        id: 'boat' + i,
        layer: 'mid',
        keys: track(0, 287, 5, (f) => {
          const a = 0.184 * f + i * 2.9
          return {
            frame: f,
            x: rnd(px + (f - 74) * 0.21),
            y: rnd(py + 2.9 * Math.sin(a)),
            angle: rnd(2.1 * Math.cos(a)),
            scale: s,
          }
        }),
      },
      sailboat(0, 0, 1),
    )
  }
  const twilight = [
    { frame: 213, x: 0, y: 0, opacity: 0 },
    { frame: 239, x: 0, y: 0, opacity: 0.12 },
    { frame: 268, x: 0, y: 0, opacity: 0.89 },
    { frame: 281, x: 0, y: 0 },
  ]
  const lights = repeat(830, () =>
    group(
      240 + r() * 1340,
      -335 + 454 * r(),
      dot(r() > 0.78 ? '#ffb047' : '#fff6da', 0, 0, 0.45 + r(), 0.9),
    ),
  )
  put(
    { id: 'nightfall', layer: 'far', keys: twilight },
    rect('url(#afterDark)', 120, -448, 1710, 584) +
      rect('url(#nightSea)', 120, 135, 1710, 376) +
      lights +
      repeat(53, () =>
        flame(r() * 1250 + 300, r() * 342 - 259, rnd(0.15 + r() * 0.64)),
      ) +
      fill(
        '#d06479',
        'M264 67L670 43L613 49L840 44L506 72L560 64L439 66Z M876 32L1244 11L1060 25L1311 22L923 38Z',
        0.43,
      ) +
      fill(
        '#743363',
        'M120 137V127L597 67L688 94L794 88L855 107L985 87L1076 96L1203 57L1266 71L1463 34L1802 133Z',
      ) +
      fill(
        '#4c2d5c',
        'M120 137L710 89L874 112L981 91L1230 119L1413 74L1615 136Z',
      ) +
      rect('#ef956f', 120, 136, 1630, 1.7, 0.6),
  )
  // A small flock leaves the second roof slightly before the pounce.
  for (let j = 0; j < 3; j++) {
    const keys = track(95, 164, 1, (f) => {
      const t = Math.max(0, f - 100)
      return {
        frame: f,
        x: rnd(2022 + 34 * j + t * (5 + j * 1.1)),
        y: rnd(181 - 12 * Math.sin(0.28 * t + j) - t * 4.8),
        angle: rnd(-8 + 7 * Math.sin(t * 0.2 + j)),
        scale: rnd(0.68 + 0.18 * j + 0.15 * Math.cos(0.62 * t + j)),
        opacity: rnd(Math.min((f - 95) / 11, (164 - f) / 15, 0.8)),
      }
    })
    put(
      { id: 'swallow' + j, layer: 'back', keys },
      fill(
        '#673557',
        'M-32 -17Q-4 -12 0 -2Q10 -6 14 -4L16 -1L23 0L3 3L-15 5L-7 1Q-19 -6 -32 -17',
      ) +
        fill('#ffc373', 'M2 1Q14 -2 14 0L6 3L-6 4Z') +
        fill('#99425b', 'M1 1Q3 -7 27 -15Q17 -9 11 0Z'),
    )
  }
}
