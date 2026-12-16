import { readFileSync } from 'node:fs'
import { parseFilm } from '../../src/film/core'
import { emptyMotion, sampleKeys } from '../../src/motion/core'
import { solveTwoBone } from '../../src/motion/ik'
import type { Point } from '../../src/motion/spaces'
import { fixtures, keyTrack } from '../performance/switch.mts'

export function dispatchDemo() {
  const read = (s: string) =>
    readFileSync(new URL('dispatch/' + s, fixtures), 'utf8')
  const svg = read('night.svg')
  const durationFrames = 84
  const motion = { ...emptyMotion(), previewDuration: durationFrames / 24 }
  const { tracks } = motion
  const chain = {
    root: [233, 377] as Point,
    joint: [370, 509] as Point,
    tip: [540, 414] as Point,
    bend: -1 as const,
  }
  const curve = (keys: number[][]) => {
    const t = keyTrack('guide', 'x', keys)
    return (i: number) => sampleKeys(t.keys, i / 24)
  }
  // Hold both sockets together for six frames. The envelope keeps a single owner.
  const x = curve([
    [0, -110],
    [16, -112],
    [23, -138],
    [40, 0],
    [47, 0],
    [61, -141],
    [70, -123],
    [83, -128],
  ])
  const y = curve([
    [0, 28],
    [15, 33],
    [23, 48],
    [33, -17],
    [40, 0],
    [47, 0],
    [53, 24],
    [63, 79],
    [83, 69],
  ])
  const rx = curve([
    [0, 107],
    [18, 71],
    [30, 85],
    [42, 0],
    [49, 0],
    [55, -6],
    [73, 72],
    [83, 78],
  ])
  const ry = curve([
    [0, -70],
    [11, -56],
    [24, -76],
    [34, -49],
    [42, 0],
    [49, 0],
    [55, 12],
    [71, -115],
    [83, -107],
  ])
  const rows = Array.from({ length: durationFrames }, (_, i) => {
    const p = solveTwoBone(chain, [540 + x(i), 414 + y(i)])
    if (p.error > 0.001) throw Error('Unreachable wrist at ' + i)
    return p
  })
  const keys = (fn: (i: number) => number) => rows.map((_, i) => [i, fn(i)])
  tracks.push(
    keyTrack(
      'arm',
      'rotation',
      keys((i) => rows[i]!.upper),
      chain.root,
    ),
    keyTrack(
      'fore',
      'rotation',
      keys((i) => rows[i]!.lower),
      chain.joint,
    ),
    keyTrack(
      'glove',
      'rotation',
      keys((i) => -rows[i]!.upper - rows[i]!.lower),
      chain.tip,
    ),
    keyTrack('pinch', 'x', keys(x)),
    keyTrack('pinch', 'y', keys(y)),
    keyTrack(
      'pinch',
      'rotation',
      [
        [0, 0],
        [47, 0],
        [51, -17],
        [64, -11],
        [73, 0],
      ],
      [561, 407],
    ),
    keyTrack(
      'letter',
      'x',
      keys((i) => (i < 48 ? x(i) : rx(i))),
    ),
    keyTrack(
      'letter',
      'y',
      keys((i) => (i < 48 ? y(i) : ry(i))),
    ),
  )
  for (const part of ['drone', 'clasp']) {
    tracks.push(keyTrack(part, 'x', keys(rx)), keyTrack(part, 'y', keys(ry)))
  }
  tracks.push(
    keyTrack(
      'clasp',
      'rotation',
      [
        [0, 27],
        [37, 27],
        [42, 0],
        [83, 0],
      ],
      [794, 380],
    ),
    keyTrack('head', 'x', [
      [0, -4],
      [10, -7],
      [17, 18],
      [25, 3],
      [41, 14],
      [56, 8],
      [71, 22],
      [83, 19],
    ]),
    keyTrack('head', 'y', [
      [0, 0],
      [9, -9],
      [16, 16],
      [24, -3],
      [42, 1],
      [59, -7],
      [72, -14],
      [83, -11],
    ]),
    keyTrack(
      'head',
      'rotation',
      [
        [0, 0],
        [9, -5],
        [16, 12],
        [24, -2],
        [42, 3],
        [59, -3],
        [71, -9],
        [83, -7],
      ],
      [282, 284],
    ),
    keyTrack('brows', 'y', [
      [0, 0],
      [9, -5],
      [16, 4],
      [25, 0],
      [48, -4],
      [58, 1],
      [70, -6],
    ]),
    keyTrack('gaze', 'x', [
      [0, -9],
      [6, 1],
      [25, 2],
      [31, -4],
      [42, -3],
      [48, 2],
      [83, 3],
    ]),
    keyTrack('gaze', 'y', [
      [0, 12],
      [6, 0],
      [24, 1],
      [30, 10],
      [43, 8],
      [50, 2],
      [68, -3],
    ]),
    keyTrack(
      'smile',
      'scaleY',
      [
        [0, 0.37],
        [11, 0.42],
        [22, 1],
        [48, 0.87],
        [54, 0.48],
        [72, 1],
      ],
      [330, 274],
    ),
    keyTrack(
      'jets',
      'scaleY',
      [
        [0, 0.65],
        [12, 0.85],
        [30, 0.53],
        [42, 0.9],
        [51, 0.7],
        [58, 1.42],
        [74, 0.63],
        [83, 0.83],
      ],
      [910, 427],
    ),
    keyTrack(
      'visor',
      'scaleY',
      [
        [0, 1],
        [21, 1],
        [23, 0.12],
        [25, 1],
        [50, 1],
        [52, 0.1],
        [55, 1],
      ],
      [872, 309],
    ),
  )
  for (const target of ['eyes', 'closed', 'half']) {
    const on = (i: number) => {
      const shut = i === 15 || i === 16 || i === 57
      return target === 'eyes'
        ? !shut
        : target === 'closed'
          ? shut
          : [14, 17, 56, 58].includes(i)
    }
    const t = keyTrack(
      target,
      'visible',
      keys((i) => Number(on(i))),
    )
    for (const k of t.keys) k.ease = 'hold'
    tracks.push(t)
  }
  // The motion player takes positive y upwards. Our chart uses SVG coordinates.
  for (const t of tracks)
    if (t.property === 'y') for (const k of t.keys) k.value = -k.value
  const source = parseFilm({
    version: 1,
    id: 'dispatch',
    title: 'Night post',
    width: 1120,
    height: 630,
    background: '#22253e',
    fps: 24,
    projects: {
      platform: {
        version: 1,
        source: { kind: 'svg', text: svg },
        asset: { kind: 'svg', source: svg },
        motion,
      },
    },
    shots: [
      {
        id: 'Night post',
        project: 'platform',
        durationFrames,
        camera: [{ frame: 0, x: 560, y: 315, scale: 1 }],
      },
    ],
  })
  return { source, recipe: JSON.parse(read('inspection.json')) }
}
