import { expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { bakeReach, solveTwoBone } from '../src/motion/ik'
import {
  compileMotion,
  emptyMotion,
  type StudioProject,
} from '../src/motion/core'
import { summarizeEvidence } from '../src/motion/agent-evidence'
import action from '../examples/pickup/action.json'
import {
  worldBones,
  normalizedToPixel,
  pixelToNormalized,
} from '../src/motion/rig'

const source = readFileSync(
  new URL('../examples/pickup/cafe.svg', import.meta.url),
  'utf8',
)
const rest: StudioProject = {
  version: 1,
  source: { kind: 'svg', text: source },
  asset: { kind: 'svg', source },
  motion: emptyMotion(),
}
const straight = { root: [0, 0], joint: [2, 0], tip: [4, 0], bend: 1 } as const

it('handles mirrored targets, asymmetric segments, the root and full extension', () => {
  for (let i = 1; i <= 100; i++) {
    const r = 1 + i * 0.01
    const c = {
      root: [0, 0],
      joint: [r, 0],
      tip: [r + 1, 0],
      bend: i % 2 ? 1 : -1,
    } as Parameters<typeof solveTwoBone>[0]
    const p = solveTwoBone(c, [r * Math.cos(i), r * Math.sin(i)])
    expect(p.error).toBeLessThan(1e-8)
    expect(Math.hypot(...p.joint)).toBeCloseTo(r, 9)
    expect(
      Math.hypot(p.tip[0] - p.joint[0], p.tip[1] - p.joint[1]),
    ).toBeCloseTo(1, 9)
  }
  const c = JSON.parse(JSON.stringify(straight))
  expect(solveTwoBone(c, [0, 0]).error).toBeCloseTo(0)
  expect(solveTwoBone(c, [4, 0]).error).toBe(0)
  expect(solveTwoBone(c, [7, 0]).error).toBe(3)
  expect(solveTwoBone({ ...c, upperLimits: [-20, 20] }, [0, 4]).upper).toBe(20)
  expect(() => solveTwoBone({ ...c, joint: [0, 0] }, [0, 1])).toThrow(
    /Zero-length/,
  )
})
it('holds the prop at every delivery frame and leaves it on the counter after release', () => {
  const { project, report } = bakeReach(rest, action)
  const compiled = compileMotion(project.motion)
  expect(report.frames).toBe(144)
  expect(rest.motion.tracks).toHaveLength(0)
  const first = compiled.sample(75 / 24)
  for (let frame = 143; frame >= 0; frame--) {
    const samples = compiled.sample(frame / 24)
    const v = (name: string, property: string) =>
      samples.find((s) => s.target === name && s.property === property)!.value
    const u = (v('upper', 'rotation') * Math.PI) / 180,
      l = u + (v('lower', 'rotation') * Math.PI) / 180
    const x = v('mug', 'x'),
      y = v('mug', 'y')
    if (frame >= 48 && frame < 120) {
      expect(480 + 198 * (Math.cos(u) + Math.cos(l))).toBeCloseTo(843 + x, 6)
      expect(350 + 198 * (Math.sin(u) + Math.sin(l))).toBeCloseTo(478 - y, 6)
    } else expect(Math.hypot(x, y)).toBeCloseTo(0)
  }
  expect(compiled.sample(75 / 24)).toEqual(first)
  expect(() => bakeReach(project, action)).toThrow(/conflicts/)
  expect(() =>
    bakeReach(rest, { ...action, grip: { ...action.grip, handle: [10, 20] } }),
  ).toThrow(/misses/)
})
it('distinguishes hard and soft reach failures and rejects missing evidence', () => {
  const spec = {
    ...action,
    grip: undefined,
    keys: [
      { frame: 0, point: [1999, 2000] },
      { frame: 2, point: [0, 0] },
    ],
  }
  expect(() => bakeReach(rest, spec)).toThrow(/frame 0/)
  expect(
    bakeReach(rest, { ...spec, required: false }).report.failures.length,
  ).toBeGreaterThan(0)
  const pose = { time: 0, parts: { arm: [{ x: 0, y: 0 }] }, joints: {} }
  expect(() =>
    summarizeEvidence(pose, [{ time: 1, parts: {}, joints: {} }]),
  ).toThrow(/Missing landmark/)
})
it('solves mesh bones in the correct y-up frame', () => {
  const px = (x: number, y: number) => pixelToNormalized(x, y, 100, 100)
  const bones = [
    { id: 'upper', pivot: px(25, 50), tip: px(45, 50) },
    { id: 'lower', parent: 'upper', pivot: px(45, 50), tip: px(65, 50) },
  ]
  const asset = {
    kind: 'mesh',
    width: 100,
    height: 100,
    parts: [{ id: 'arm', bones }],
  } as StudioProject['asset']
  const { project } = bakeReach(
    { ...rest, asset },
    {
      ...action,
      chain: { root: [25, 50], joint: [45, 50], tip: [65, 50], bend: 1 },
      grip: undefined,
      keys: [
        { frame: 0, point: [65, 50] },
        { frame: 12, point: [45, 30] },
      ],
    },
  )
  const values = Object.fromEntries(
    compileMotion(project.motion)
      .sample(0.5)
      .map((s) => [s.target, s.value]),
  )
  const [a, b, c, d, e, f] = worldBones(bones, values)[1]!
  const [x, y] = bones[1]!.tip
  const [tx, ty] = normalizedToPixel(
    a * x + c * y + e,
    b * x + d * y + f,
    100,
    100,
  )
  expect(tx).toBeCloseTo(45, 6)
  expect(ty).toBeCloseTo(30, 6)
})
