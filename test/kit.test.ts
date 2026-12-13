import { readFileSync } from 'node:fs'
import { it, expect } from 'vitest'
import sample from '../examples/kit/sample.json'
import { adaptClip, collectionSchema, clipSchema } from '../scripts/kit/motion'
import { retargetAction } from '../src/characters/actions'
import { importData } from '../src/project/schema'
import { inspectReach } from '../src/motion/ik'
import robot from '../examples/repertoire/robot.json'
import fox from '../examples/repertoire/fox.json'

const clips = collectionSchema.parse(sample)
it('checks source time, action boundaries, identity, side and provenance', () => {
  const c = clips[0]!
  expect(() => collectionSchema.parse([c, c])).toThrow(/Duplicate/)
  expect(() =>
    clipSchema.parse({
      ...c,
      active: { ...c.active, start: c.active.start + 1 },
    }),
  ).toThrow(/active motion/)
  expect(() => clipSchema.parse({ ...c, hand: 'left_hand' })).toThrow(/binding/)
  expect(() => clipSchema.parse({ ...c, subject: 4 })).toThrow(/identity/)
  expect(() =>
    clipSchema.parse({ ...c, reference: { ...c.reference, fps: 15 } }),
  ).toThrow(/frame indices/)
  expect(() =>
    clipSchema.parse({
      ...c,
      reference: {
        ...c.reference,
        source: { label: 'demo', method: 'synthetic' },
      },
    }),
  ).toThrow(/identity/)
})
it('adapts real KIT clips deterministically, including the left hand, without mutating the source', () => {
  const original = structuredClone(clips)
  expect(clips.map((c) => c.reference.facing)).toEqual([
    'right',
    'left',
    'right',
  ])
  for (const c of clips) {
    const e = adaptClip(c)
    expect(adaptClip(c)).toEqual(e)
    expect(e.recipe.keys).toHaveLength(c.reference.samples.length)
    expect(e.recipe.keys[0]!.offset).toEqual(e.recipe.keys.at(-1)!.offset)
    expect(e.coverage).toBe(1)
    expect(e.reviewNeeded).toBe(false)
    if (c.kind === 'wipe') {
      expect(e.recipe.grip).toBeUndefined()
      expect(e.recipe.keys.every((k) => k.origin === 'root')).toBe(true)
    } else expect(e.recipe.grip).toMatchObject(c.active)
  }
  expect(clips).toEqual(original)
})
it('distinguishes a short source gap, a long gap and a missing approach', () => {
  const c = structuredClone(clips[1]!)
  const { samples } = c.reference
  samples[0]!.shoulder = null
  samples[c.active.start + 2]!.wrist = null
  expect(adaptClip(c)).toMatchObject({ longestGap: 1, reviewNeeded: false })
  for (let i = 0; i < 8; i++) samples[c.active.start + i]!.wrist = null
  const r = adaptClip(c)
  expect(r.longestGap).toBe(8)
  expect(r.coverage).toBeCloseTo(1 - 8 / (c.active.end - c.active.start))
  expect(r.reviewNeeded).toBe(true)
})
it('flags intermittent low coverage even with no long gap', () => {
  const c = structuredClone(clips[0]!)
  for (let i = c.active.start; i < c.active.end; i += 3)
    c.reference.samples[i]!.wrist = null
  expect(adaptClip(c)).toMatchObject({ longestGap: 1, reviewNeeded: true })
})
it('solves both rigs, holds the handle through release and keeps a free sweep editable', () => {
  for (const profile of [robot, fox]) {
    const project = importData(
      readFileSync(
        profile === robot
          ? 'examples/pickup/cafe.svg'
          : 'examples/repertoire/fox.svg',
        'utf8',
      ),
    )
    if (!('motion' in project)) throw Error()
    for (const c of clips) {
      const { action, report } = retargetAction(
        project,
        profile,
        adaptClip(c).recipe,
      )
      expect(report.failures).toEqual([])
      const poses = inspectReach(project, action).poses
      if (c.kind === 'drink') {
        const { start, end } = c.active
        for (const i of [start, end - 1, end])
          expect(action.keys[i]!.point).toEqual(profile.props.drink.handle)
        expect(poses[end - 1]!.contact).toBe('grip')
        expect(poses[end]!.contact).toBeNull()
        expect(Math.min(...poses.map((p) => p.tip[1]))).toBeLessThan(400)
      } else {
        expect(poses.every((p) => p.contact === null)).toBe(true)
        const xs = poses.map((p) => p.tip[0])
        expect(Math.max(...xs) - Math.min(...xs)).toBeGreaterThan(60)
      }
    }
  }
})
