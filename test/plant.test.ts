import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { bakeReach, inspectReach } from '../src/motion/ik'
import { restTransform } from '../src/motion/spaces'
import { parseProject, compileMotion, emptyMotion } from '../src/motion/core'
import brace from '../examples/plant/action.json'
import motion from '../examples/plant/motion.json'
import toast from '../examples/pickup/action.json'

function load(path: string, animation: unknown) {
  const text = readFileSync(
    new URL('../examples/' + path, import.meta.url),
    'utf8',
  )
  return parseProject({
    version: 1,
    asset: { kind: 'svg', source: text },
    source: { kind: 'svg', text },
    motion: animation,
  })
}
const leg = load('plant/leg.svg', motion)
const arm = load('pickup/cafe.svg', emptyMotion())
it('pins the tip in document pixels as the mirrored body moves', () => {
  const { poses, report } = inspectReach(leg, brace)
  expect(report.maxPlantError!).toBeLessThan(1e-8)
  expect(report.canBake).toBe(true)
  expect(poses[36]!.root).toEqual([490, 292])
  expect(poses.every((p) => p.contact === 'plant')).toBe(true)
  const next = bakeReach(leg, brace)
  expect(next.project.motion.tracks.slice(0, 3)).toEqual(leg.motion.tracks)
  expect(leg.motion.tracks).toHaveLength(3)
})
it('overrides free targets only within [start,end) and rejects competing pins', () => {
  const p = { start: 12, end: 30, point: [610, 520] }
  const { poses } = inspectReach(leg, { ...brace, plants: [p] })
  expect([11, 12, 29, 30].map((f) => poses[f]!.goal)).toEqual([
    [630, 540],
    p.point,
    p.point,
    [630, 540],
  ])
  expect(() =>
    bakeReach(leg, { ...brace, plants: [p, { ...p, start: 21 }] }),
  ).toThrow(/Conflicting plants at frame 21/)
  expect(() =>
    bakeReach(arm, { ...toast, plants: [{ ...p, end: 54 }] }),
  ).toThrow(/conflicts with grip at frame 48/)
})
it('shows a repair when a required plant or grip misses, including in soft reach mode', () => {
  const bad = {
    ...brace,
    required: false,
    plants: [{ start: 4, end: 10, point: [1800, 1800] }],
  }
  const { report } = inspectReach(leg, bad)
  expect(report.canBake).toBe(false)
  expect(report.failures[0]).toMatchObject({ frame: 4, reason: 'plant' })
  expect(() => bakeReach(leg, bad)).toThrow(/plant at frame 4/)
  const miss = { ...toast, grip: { ...toast.grip, handle: [40, 40] } }
  const check = inspectReach(arm, miss)
  expect(check.report.failures[0]).toMatchObject({ frame: 48, reason: 'grip' })
  expect(check.report.canBake).toBe(false)
  expect(check.report.preview.map((p) => p.frame)).toContain(48)
  expect(() => bakeReach(arm, miss)).toThrow(/Grip misses/)
})
it('keeps a rotating prop fixed about the handle and freezes its angle on release', () => {
  const { project } = bakeReach(arm, {
    ...toast,
    grip: { ...toast.grip, rotateWithWrist: true },
  })
  const compiled = compileMotion(project.motion)
  const angle = (frame: number) =>
    compiled
      .sample(frame / 24)
      .find((s) => s.target === 'mug' && s.property === 'rotation')!
  expect(angle(48).value).toBe(0)
  expect(angle(75).pivot).toMatchObject({ x: 843, y: 478, space: 'document' })
  expect(Math.abs(angle(75).value)).toBeGreaterThan(1)
  expect(angle(119)).toEqual(angle(143))
})
it('rejects singular spaces, implicit screen translations, and ambiguous pivots', () => {
  expect(() => restTransform('scale(-1 0)')).toThrow(/Singular/)
  expect(() => restTransform('translate(5,)')).toThrow(/Invalid/)
  const p = structuredClone(leg)
  if (p.asset.kind !== 'svg') throw Error('example')
  p.asset.source = p.asset.source.replace('data-motion-units', 'data-unused')
  expect(() => bakeReach(p, brace)).toThrow(/document/)
  const r = structuredClone(leg)
  delete r.motion.tracks[2]!.pivot
  expect(() => bakeReach(r, brace)).toThrow(/pivot/)
})
