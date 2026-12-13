import { readFileSync } from 'node:fs'
import { it, expect } from 'vitest'
import { importData } from '../src/project/schema'
import { analyzeReference, importReference } from '../src/characters/reference'
import { retargetAction } from '../src/characters/actions'
import { bakeReach } from '../src/motion/ik'
import robot from '../examples/repertoire/robot.json'
import fox from '../examples/repertoire/fox.json'
import wave from '../examples/reference/wave.json'

function load(path: string) {
  const p = importData(readFileSync('examples/' + path, 'utf8'))
  if (!('motion' in p)) throw Error('Expected a project')
  return p
}
const project = load('pickup/cafe.svg')
const mark = (x: number, y = 0, confidence = 1) => ({
  point: [x, y],
  confidence,
})
const take = {
  ...wave,
  prop: 'drink',
  fps: 10,
  samples: Array.from({ length: 12 }, (_, i) => ({
    time: 5 + i / 10,
    shoulder: mark(0),
    wrist: mark(89, 32),
    handle: mark(89, 32),
  })),
}

it('rejects invalid clocks, scales, confidence, frame budgets and roles', () => {
  const first = take.samples[0]!,
    last = take.samples.at(-1)!
  for (const samples of [
    [first, first, last],
    [first, last, first],
    [first, { ...last, time: 300 }],
    [first, { ...last, armSpan: 0 }],
    [first, { ...last, wrist: mark(0, 0, 2) }],
    [first, { ...last, shoulder: null }],
  ]) {
    expect(() => analyzeReference({ ...take, samples })).toThrow()
  }
  expect(() => analyzeReference(take, { smoothing: 13 })).toThrow()
  expect(() =>
    importReference(project, robot, { ...take, limb: 'missing' }),
  ).toThrow(/limb/)
  expect(() => analyzeReference(wave, { grip: { start: 1, end: 2 } })).toThrow(
    /prop/,
  )
  expect(() => analyzeReference(take, { grip: { start: 1, end: 13 } })).toThrow(
    /interval/,
  )
})

it('removes translation, zoom and horizontal reflection on an irregular clock', () => {
  const samples = [0, 0.15, 0.32, 0.5].map((t) => ({
    time: t + 3,
    armSpan: 100 * (1 + t),
    shoulder: mark(25 * t, 10),
    wrist: mark(25 * t - 100 * (1 + t) * t, 10 + 20 * (1 + t)),
  }))
  const { points, review } = analyzeReference(
    { ...take, samples, facing: 'left' },
    { smoothing: 0 },
  )
  expect(review.frames).toBe(6)
  expect(review.occlusions).toEqual([])
  expect(review.missingHandle).toEqual([{ start: 0, end: 6 }])
  expect(review.candidates).toEqual([])
  points.forEach(([x, y], i) => {
    expect(x).toBeCloseTo(i / 10)
    expect(y).toBeCloseTo(0.2)
  })
})

it('keeps dropout targets editable and excludes uncertain evidence from grip suggestions', () => {
  const samples = take.samples.map((s, i) => ({
    ...s,
    wrist: i === 4 ? mark(1000, 0, 0.2) : s.wrist,
    handle: i === 8 ? null : s.handle,
  }))
  const { points, review } = analyzeReference({ ...take, samples })
  expect(points[4]![0]).toBeCloseTo(0.89)
  expect(review.occlusions).toEqual([{ start: 4, end: 5 }])
  expect(review.missingHandle).toEqual([{ start: 8, end: 9 }])
  expect(review.candidates).toEqual([
    { start: 0, end: 4 },
    { start: 5, end: 8 },
    { start: 9, end: 12 },
  ])
  const gap = analyzeReference({
    ...take,
    samples: [samples[0], samples.at(-1)],
  })
  expect(gap.review.occlusions).toEqual([{ start: 1, end: 11 }])
  expect(gap.review.candidates).toEqual([])
})

it('holds missing edges, smooths jitter and keeps visible endpoints fixed', () => {
  const samples = take.samples.map((s, i) => ({
    ...s,
    wrist: i === 0 || i === 11 ? null : mark(i % 2 ? 60 : 40),
  }))
  const { points, review } = analyzeReference(
    { ...take, samples },
    { smoothing: 1 },
  )
  expect(review.occlusions).toEqual([
    { start: 0, end: 1 },
    { start: 11, end: 12 },
  ])
  expect(points[0]).toEqual(points[1])
  expect(points[11]).toEqual(points[10])
  expect(points[5]![0]).toBeCloseTo(0.5)
  expect(points[6]![0]).toBeCloseTo(0.5)
  expect(
    analyzeReference({ ...take, samples }, { smoothing: 0 }).points[5]![0],
  ).toBe(0.6)
})

it('requires an explicit grip, aligns pickup and transfers the recipe without changing source data', () => {
  const before = JSON.stringify({ project, take })
  const free = importReference(project, robot, take)
  expect(free.review.candidates).toEqual([{ start: 0, end: 12 }])
  expect(free.action.grip).toBeUndefined()
  const mapped = importReference(project, robot, take, {
    grip: { start: 3, end: 9 },
  })
  expect(mapped.report.pickupError).toBeCloseTo(0)
  expect(mapped.action.keys[0]).toEqual(free.action.keys[0])
  expect(mapped.action.keys[3]!.point).toEqual([843, 478])
  expect(mapped.report.canBake).toBe(true)
  const other = retargetAction(load('repertoire/fox.svg'), fox, mapped.recipe)
  expect(other.report.pickupError).toBeCloseTo(0)
  expect(other.action.grip?.target).toBe('teacup')
  const direct = importReference(load('repertoire/fox.svg'), fox, take, {
    grip: { start: 3, end: 9 },
  })
  other.action.keys.forEach((key, i) => {
    expect(key.point[0]).toBeCloseTo(direct.action.keys[i]!.point[0], 8)
    expect(key.point[1]).toBeCloseTo(direct.action.keys[i]!.point[1], 8)
  })
  expect(JSON.stringify({ project, take })).toBe(before)
})

it('returns impossible targets for repair and blocks a broken bake', () => {
  const samples = take.samples.map((s, i) =>
    i === 5 ? { ...s, wrist: mark(200) } : s,
  )
  const { action, report } = importReference(
    project,
    robot,
    { ...take, samples },
    { smoothing: 0 },
  )
  expect(report.canBake).toBe(false)
  expect(report.failures[0]?.frame).toBe(5)
  expect(() => bakeReach(project, action)).toThrow(/Unreachable/)
  action.keys[5]!.point = [800, 460]
  expect(bakeReach(project, action).report.canBake).toBe(true)
})
