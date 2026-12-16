import { parseFilm } from '../../src/film/core'
import { sampleKeys, emptyMotion } from '../../src/motion/core'
import type { Point } from '../../src/motion/spaces'
import { bakeOverlap, rotation } from '../../src/motion/overlap'

export const rig = [
  {
    driver: 'signal',
    tip: 'stripe',
    root: [508, 389],
    pin: [579, 234],
    edge: [517, 264],
    amount: 1,
  },
  {
    driver: 'operator',
    tip: 'lock',
    root: [391, 290],
    pin: [298, 167],
    edge: [191, 292],
    amount: 0.61,
  },
  {
    driver: 'uniform',
    tip: 'badge',
    root: [388, 344],
    pin: [444, 389],
    edge: [444, 509],
    amount: 0.25,
  },
] satisfies {
  driver: string
  tip: string
  root: Point
  pin: Point
  edge: Point
  amount: number
}[]

export const stationPlan = {
  version: 1,
  frames: 96,
  fps: 24,
  preRoll: 12,
  release: 10,
  settle: 80,
  recovery: 25,
  frequency: 1.85,
  damping: 0.44,
  limit: 26,
  parts: rig.map(({ driver }) => ({
    id: driver,
    driver: 'wave',
    sign: 1,
    delay: 0,
    stop: 55,
  })),
}
export function station(svg: string) {
  const { fps, frames } = stationPlan
  const keys = [
    [0, 0],
    [11, 0],
    [21, -9],
    [36, 19],
    [46, -14],
    [55, 0],
  ].map(([time, value]) => ({
    time: time!,
    value: value!,
    ease: 'sine.inOut' as const,
  }))
  const driven = bakeOverlap(
    stationPlan,
    new Map([['wave', (f) => sampleKeys(keys, f)]]),
  )
  const tracks = rig.flatMap(({ driver, tip, root, pin, amount }) => {
    const { base, tip: angles } = driven.get(driver)!
    return [
      rotation(
        driver,
        base.map((v) => v * amount),
        fps,
        0,
        root,
      ),
      rotation(
        tip,
        angles.map((v) => v * amount),
        fps,
        0,
        pin,
      ),
    ]
  })
  return parseFilm({
    version: 1,
    id: 'station',
    title: 'The all clear',
    width: 960,
    height: 540,
    fps,
    background: '#201633',
    projects: {
      signal: {
        version: 1,
        source: { kind: 'svg', text: svg },
        asset: { kind: 'svg', source: svg },
        motion: { ...emptyMotion(), tracks, previewDuration: frames / fps },
      },
    },
    shots: [
      {
        id: 'Signal',
        project: 'signal',
        durationFrames: frames,
        camera: [{ frame: 0, x: 480, y: 270, scale: 1 }],
      },
    ],
  })
}
