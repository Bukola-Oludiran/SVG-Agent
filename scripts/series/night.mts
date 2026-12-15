import { readFileSync } from 'node:fs'
import { inspectSvg } from '../../src/project/artwork'
import { fingerprint } from '../../src/film/continuity/schema'
import { importTake } from '../../src/film/voice'
import type { courier } from '../hybrid/demo.mts'
import type { Setup } from '../hybrid/compose'

export const voices = {
  mira: 'Kokoro v1.0 int8 · af_heart 1.01',
  pip: 'Kokoro v1.0 int8 · am_puck 0.96',
}
export const nightJacket = {
  '#ff7023': '#7764e9',
  '#ff772c': '#8c76ff',
  '#d53a38': '#4b40b4',
  '#da3a2c': '#463694',
  '#d54a25': '#5141a2',
  '#aa3229': '#302864',
  '#ffb92f': '#60f7ed',
  '#ffd598': '#b9fff8',
}
export const sleeves = [
  'mira-torso',
  'mira-near-arm',
  'mira-near-fore',
  'mira-far-arm',
  'mira-far-fore',
]
const lights = {
  '#292654': '#100f31',
  '#8874bc': '#1b2157',
  '#ffad93': '#3962aa',
  '#ffc991': '#8877d0',
  '#cf859f': '#383a83',
  '#966893': '#20255f',
  '#5e5988': '#101541',
  '#ffc6a0': '#71dfed',
  '#edb197': '#ffcc85',
  '#e3ae9d': '#55cbe7',
  '#ffe1a2': '#a8ffee',
  '#ff9e6c': '#48b8df',
  '#dd6085': '#8263e5',
  '#e96785': '#9368c5',
  '#bc557b': '#564792',
  '#ff8b74': '#86d6f4',
}
export function paint(
  setup: Setup,
  targets: string[],
  palette: Record<string, string>,
) {
  const { base, rig, turn } = setup
  if (base.asset.kind !== 'svg') throw Error('Expected SVG artwork')
  const { byId, serialize } = inspectSvg(base.asset.source)
  const seen = new Set<string>()
  for (const id of targets) {
    const node = byId.get(id)
    if (!node) throw Error('Missing paint layer ' + id)
    for (const el of [node, ...Array.from(node.getElementsByTagName('*'))]) {
      for (const k of ['fill', 'stroke', 'stop-color']) {
        const color = el.getAttribute(k)?.toLowerCase()
        if (color && Object.hasOwn(palette, color)) {
          el.setAttribute(k, palette[color]!)
          seen.add(color)
        }
      }
    }
  }
  if (Object.keys(palette).some((c) => !seen.has(c)))
    throw Error('Stale palette binding')
  base.asset.source = base.source.text = serialize()
  rig.artHash = turn.artHash = fingerprint(base.asset.source)
}
type Pair = [number, number]
export function night(day: ReturnType<typeof courier>) {
  const { base, rig, plan, turn, stage, set } = structuredClone(day)
  const setup = { base, rig, plan, turn, stage, set }
  paint(
    setup,
    ['bay-sky', 'bay-planet', 'bay-horizon', 'bay-towers', 'bay-roofs'],
    lights,
  )
  const frames = 168
  plan.frames = turn.frames = frames
  const end = frames - 1
  const [mira, sol] = plan.actors
  const crate = plan.props[0]!
  for (const [i, a] of plan.actors.entries()) {
    const spatial = stage.actors[i]!
    spatial.depth = [{ ...spatial.depth.at(-1)!, frame: 0 }]
    for (const foot of a.feet) {
      foot.plant = foot.steps.at(-1)?.to ?? foot.plant
      foot.steps = []
      const pin = spatial.feet.find((p) => p.socket === foot.socket)!
      pin.plant = pin.landings.at(-1) ?? pin.plant
      pin.landings = []
    }
    for (const hand of a.hands) {
      hand.free = [{ ...hand.free.at(-1)!, frame: 0 }]
      hand.grips = hand.grips
        .filter((g) => g.end === day.plan.frames)
        .map((g) => ({ ...g, start: 0, end: frames, reach: 0, release: 0 }))
    }
  }
  crate.owners = [{ ...crate.owners.at(-1)!, frame: 0 }]
  type Beat = [number, number, number, number, number]
  const poses = (keys: Beat[]) =>
    keys.map(([frame, x, y, angle, head]) => ({
      frame,
      point: [x, y] as [number, number],
      angle,
      head,
      ease: 'sine.inOut' as const,
    }))
  mira!.root = poses([
    [0, 367, 299, 0, -6],
    [10, 367, 299, 0, -9],
    [20, 369, 300, 5, 4],
    [32, 369, 300, 4, 9],
    [44, 369, 300, 3, 5],
    [75, 367, 299, 0, 4],
    [84, 367, 301, 4, -4],
    [92, 367, 299, 2, 3],
    [111, 367, 299, 1, 2],
    [134, 367, 299, 1, 3],
    [141, 365, 299, -5, -6],
    [158, 367, 301, 0, 9],
    [end, 367, 301, 0, 10],
  ])
  sol!.root = poses([
    [0, 665, 333, 0, 2],
    [21, 665, 333, 0, 9],
    [45, 665, 333, 0, 1],
    [51, 665, 331, -1, -3],
    [72, 665, 333, 0, 5],
    [106, 665, 333, 0, 7],
    [118, 665, 332, -2, -2],
    [136, 665, 333, 0, 3],
    [148, 665, 333, 0, -9],
    [end, 665, 333, 0, -7],
  ])
  const free = mira!.hands.find((h) => h.socket === 'carry')!
  free.free = poses([
    [0, 21, 126, 72, 0],
    [15, 21, 126, 72, 0],
    [25, 57, 92, 35, 0],
    [38, 59, 91, 32, 0],
    [55, 26, 120, 67, 0],
    [77, 22, 124, 72, 0],
    [86, 78, 67, -12, 0],
    [97, 79, 71, -6, 0],
    [115, 29, 117, 63, 0],
    [136, 26, 122, 70, 0],
    [145, 17, 126, 76, 0],
    [end, 22, 123, 70, 0],
  ]).map(({ head: _, ...k }) => k)
  crate.keys = poses([
    [0, 560, 289, 0, 0],
    [39, 560, 293, 1, 0],
    [48, 557, 279, -5, 0],
    [55, 556, 285, -2, 0],
    [67, 559, 280, 2, 0],
    [77, 560, 290, 1, 0],
    [107, 560, 293, 3, 0],
    [114, 561, 281, -3, 0],
    [123, 558, 286, 1, 0],
    [133, 561, 279, 3, 0],
    [142, 560, 292, 1, 0],
    [end, 560, 290, 0, 0],
  ]).map(({ head: _, ...k }) => k)
  const prop = stage.props[0]!
  prop.depth = [{ ...prop.depth.at(-1)!, frame: 0 }]
  const yaw: Pair[] = [
    [0, 12],
    [9, 16],
    [20, 73],
    [30, 82],
    [42, 70],
    [69, 65],
    [79, 53],
    [88, 80],
    [99, 76],
    [137, 69],
    [145, 35],
    [160, 13],
    [end, 14],
  ]
  for (const a of turn.axes) {
    const moves: Pair[] =
      a.id === 'head'
        ? yaw
        : a.id === 'shoulders'
          ? [
              [0, 23],
              [22, 63],
              [74, 49],
              [94, 61],
              [137, 54],
              [158, 25],
            ]
          : [[0, a.keys.at(-1)!.yaw]]
    a.keys = moves.map(([frame, yaw]) => ({ frame, yaw, ease: 'sine.inOut' }))
  }
  const baseLens = stage.camera.at(-1)!
  stage.camera = (
    [
      [0, 487, 36, 857, 498, 220],
      [25, 513, 135, 963, 498, 194],
      [72, 540, 162, 964, 518, 193],
      [102, 507, 159, 991, 522, 191],
      [end, 511, 157, 964, 517, 192],
    ] as const
  ).map(([frame, x, z, focal, cx, cy]) => ({
    ...baseLens,
    frame,
    position: [x, 173, z],
    focal,
    principal: [cx, cy],
  }))
  const lines = [18, 46, 84, 114].map((frame, i) => {
    const id = 'night' + i
    const file = (ext: string) =>
      readFileSync(
        new URL('../../examples/series/' + id + ext, import.meta.url),
      )
    const { speaker, words, tokens } = JSON.parse(file('.json').toString())
    const source = i % 2 ? voices.pip : voices.mira
    const take = importTake(
      {
        id,
        source,
        words,
        speaker,
        terms:
          'Original synthetic dialogue. ' +
          source +
          '. See examples/series/README.md.',
      },
      file('.wav'),
      plan.fps,
      { kind: 'kokoro', tokens },
    )
    return { frame, take }
  })
  for (const e of turn.exposures) {
    const keys = new Map<number, string>([[0, 'rest']])
    for (const { frame, take } of lines)
      if (take.speaker.toLowerCase() === e.id) {
        for (const c of take.cues) keys.set(frame + c.frame, c.shape)
        keys.set(frame + take.frames, 'rest')
      }
    if (e.id === 'mira') {
      keys.set(10, 'round')
      keys.set(40, 'soft')
      keys.set(139, 'gasp')
      keys.set(151, 'seal')
    }
    e.keys = Array.from(keys, ([frame, value]) => ({ frame, value })).sort(
      (a, b) => a.frame - b.frame,
    )
  }
  return { setup, lines }
}
