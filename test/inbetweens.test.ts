import { readFileSync } from 'node:fs'
import { describe, it, expect } from 'vitest'
import { intervalSchema, turn } from '../src/characters/interval'
import { inspectInterval, bakeInterval } from '../src/characters/inbetweens'
import {
  parseProject,
  sampleTrack,
  type StudioProject,
} from '../src/motion/core'
import { solveTwoBone } from '../src/motion/ik'

const read = (mode: string, ext: string) =>
  JSON.parse(
    readFileSync('examples/poses/' + mode + '.' + ext + '.json', 'utf8'),
  )
function fixture(mode = 'reach') {
  return {
    input: parseProject(read(mode, 'project')),
    plan: intervalSchema.parse(read(mode, 'poses')),
  }
}
const sample = (project: StudioProject, frame: number) =>
  project.motion.tracks
    .filter((t) => t.id.startsWith('pose:'))
    .map((t) => sampleTrack(t, frame / 24))
describe('Pose intervals', () => {
  for (const mode of ['reach', 'walk', 'turn', 'flight']) {
    it('preserves all seven hard poses across six intervals in ' + mode, () => {
      const { input, plan } = fixture(mode)
      const original = JSON.stringify([input, plan])
      const result = bakeInterval(input, plan)
      expect(plan.keys).toHaveLength(7)
      expect(JSON.stringify([input, plan])).toEqual(original)
      expect(result.report.maxError).toBeLessThan(1)
      expect(result.report.maxLandmarkError).toBeLessThanOrEqual(
        plan.budget + 1e-7,
      )
      expect(result.report.keys).toBeLessThan(result.report.frames)
      expect(result.report.failures).toEqual([])
      expect(result.report.rebuilt).toHaveLength(6)
      const straight = inspectInterval(input, plan, { straight: true })
      for (const key of plan.keys) {
        const values = sample(result.project, key.frame)
        expect(values[0]).toBeCloseTo(key.offset[0])
        expect(values[1]).toBeCloseTo(-key.offset[1])
        expect(values[2]).toBeCloseTo(key.angle)
        const baseline = sample(straight.project, key.frame)
        values.forEach((v, i) => expect(v).toBeCloseTo(baseline[i]!, 6))
      }
      if (mode === 'flight')
        expect(result.cache.secondary?.recipe.chains[0]!.pins.length).toBe(145)
      else expect(result.report.corrected.length).toBeGreaterThan(0)
    })
    it('flags a known unreachable hard key in ' + mode, () => {
      const { input, plan } = fixture(mode)
      plan.keys[1]!.goals.grip = [1000, -1000]
      const result = inspectInterval(input, plan)
      expect(
        result.report.failures.some((f) => f.frame === 18 && f.limb === 'grip'),
      ).toBe(true)
      expect(() => bakeInterval(input, plan)).toThrow(/unreachable/)
    })
  }
  it('changes only the two neighboring solves and matches a cold bake', () => {
    const { input, plan } = fixture()
    const first = bakeInterval(input, plan)
    plan.keys[1]!.frame = 21
    const local = bakeInterval(input, plan, { cache: first.cache })
    expect(local.report.rebuilt).toEqual([
      [0, 21],
      [21, 40],
    ])
    expect(local.cache.spans[3]).toBe(first.cache.spans[3])
    expect(local.project).toEqual(bakeInterval(input, plan).project)
  })
  it('preserves every outside frame including visible swaps when accepting a range', () => {
    const { input, plan } = fixture('turn')
    const prior = bakeInterval(input, plan)
    plan.swaps[0]!.keys[1]!.frame = 55
    const range = bakeInterval(prior.project, plan, {
      spacing: 'late',
      range: [43, 82],
    })
    for (let f = 0; f <= 144; f++)
      if (f < 43 || f > 82) {
        const before = sample(prior.project, f)
        sample(range.project, f).forEach((v, i) =>
          expect(v).toBeCloseTo(before[i]!, 7),
        )
      }
    expect(sample(prior.project, 51)).not.toEqual(sample(range.project, 51))
    expect(() => inspectInterval(input, plan, { range: [19, 3] })).toThrow(
      /selection/,
    )
  })
  it('respects holds, soft guides, angle wrap and a straight limb', () => {
    const { input, plan } = fixture()
    plan.keys[0]!.hold = true
    const a = bakeInterval(input, plan)
    expect(sample(a.project, 0)).toEqual(sample(a.project, 17))
    expect(sample(a.project, 17)).not.toEqual(sample(a.project, 18))
    plan.guides = []
    const b = bakeInterval(input, plan, { cache: a.cache })
    expect(sample(a.project, 31)).not.toEqual(sample(b.project, 31))
    expect(turn(179, -178)).toBe(182)
    expect(turn(-179, 178)).toBe(-182)
    for (const bend of [-1, 1] as const) {
      const chain = {
        root: [0, 0],
        joint: [10, 0],
        tip: [20, 0],
        bend,
      } as const
      const at = (x: number) =>
        solveTwoBone(
          {
            root: [...chain.root],
            joint: [...chain.joint],
            tip: [...chain.tip],
            bend,
          },
          [x, 0],
        )
      expect(at(19).lower * bend).toBeGreaterThan(0)
      expect(at(20).lower).toBeCloseTo(0)
      expect(at(19.99).lower * bend).toBeGreaterThan(0)
    }
  })
  it('refuses conflicting hard locks, unknown roles and occupied channels', () => {
    const { input, plan } = fixture()
    plan.keys[3]!.goals.grip = [500, 220]
    expect(() => inspectInterval(input, plan)).toThrow(/contradicts/)
    plan.keys[3]!.goals.grip = [542, 198]
    plan.contacts[0]!.limb = 'absent'
    expect(() => inspectInterval(input, plan)).toThrow(/contacts/)
    const valid = fixture().plan
    input.motion.tracks.push({
      id: 'manual',
      target: 'pilot',
      property: 'x',
      keys: [{ time: 0, value: 12 }],
    })
    expect(() => inspectInterval(input, valid)).toThrow(/body/)
  })
})
