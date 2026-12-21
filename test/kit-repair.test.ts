import { it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { importData } from '../src/project/schema'
import {
  adaptClip,
  collectionSchema,
  type Library,
} from '../scripts/kit/motion'
import {
  gaps,
  repaired,
  checkedRecipe,
  serialize,
  restore,
  type Pin,
} from '../scripts/kit/repair'
import { retargetAction } from '../src/characters/actions'
import sample from '../examples/kit/gap.json'
import robot from '../examples/repertoire/robot.json'
import fox from '../examples/repertoire/fox.json'
function rig(file: string, profile: unknown) {
  const rest = importData(readFileSync('examples/' + file, 'utf8'))
  if (!('motion' in rest)) throw Error()
  return { rest, profile }
}
const entries = collectionSchema.parse(sample).map(adaptClip)
const e = entries[0]!
const data: Library = {
  entries,
  rigs: {
    robot: rig('pickup/cafe.svg', robot),
    fox: rig('repertoire/fox.svg', fox),
  },
}
const pin: Pin = { frame: 41, delta: [-0.03, 0.01] }
it('interpolates only the masked segment and preserves all protected keys and confidence', () => {
  const original = structuredClone(e)
  const recipe = repaired(e, [pin])
  expect(gaps(e)[0]).toEqual({ start: 34, end: 49 })
  for (const [i, k] of recipe.keys.entries()) {
    const base = e.recipe.keys[i]!
    if (i < 34 || i >= 49) expect(k).toEqual(base)
    else
      expect(k.offset[0] - base.offset[0]).toBeCloseTo(
        -0.03 * (1 - Math.abs(i - 41) / 8),
        10,
      )
  }
  expect(recipe.grip).toEqual(e.recipe.grip)
  expect(e).toEqual(original)
})
it('honors multiple independent pins regardless of insertion order', () => {
  const extra: Pin = { frame: 45, delta: [0.01, -0.05] }
  const r = repaired(e, [pin, extra])
  expect(r).toEqual(repaired(e, [extra, pin]))
  expect(r.keys[43]!.offset[1] - e.recipe.keys[43]!.offset[1]).toBeCloseTo(
    -0.02,
  )
  expect(r.keys[45]!.offset[0] - e.recipe.keys[45]!.offset[0]).toBeCloseTo(0.01)
})
it('locks observed frames and the pickup and release boundaries even when landmarks are absent', () => {
  const copy = structuredClone(e)
  copy.occlusions = [{ start: 0, end: copy.recipe.keys.length }]
  const { start, end } = copy.clip.active
  for (const frame of [0, start, start + 1, end - 1, end, end + 1])
    expect(() => repaired(copy, [{ ...pin, frame }])).toThrow(/protected/)
  expect(() => repaired(e, [{ ...pin, frame: 33 }])).toThrow(/protected/)
  expect(() => repaired(e, [pin, pin])).toThrow(/Duplicate/)
  expect(() => repaired(e, [{ frame: 41, delta: [NaN, 0] }])).toThrow()
})
it('uses arm length units, with the same normalized correction for both rigs', () => {
  const recipe = checkedRecipe(e, [pin], data.rigs)
  for (const [name, { rest, profile }] of Object.entries(data.rigs)) {
    const wrist = (r: typeof recipe) =>
      retargetAction(rest, profile, r).action.keys[41]!.point[0]
    expect(wrist(recipe) - wrist(e.recipe)).toBeCloseTo(
      -0.03 * (name === 'robot' ? 396 : 355),
    )
  }
  expect(() =>
    checkedRecipe(e, [{ frame: 41, delta: [3, 0] }], data.rigs),
  ).toThrow()
})
it('restores only the exact input and base recipe and rejects conflicting records', () => {
  const edits = new Map([[e.recipe.id, [pin]]])
  const saved = serialize(entries, edits)
  expect(restore(data, JSON.parse(JSON.stringify(saved)))).toEqual(edits)
  for (const field of ['clip', 'recipe']) {
    const other = structuredClone(data)
    const entry = other.entries[0]!
    if (field === 'recipe') entry.recipe.keys[41]!.offset[0] += 0.01
    else entry.clip.reference.armSpan += 1
    expect(() => restore(other, saved)).toThrow(/changed/)
  }
  expect(() =>
    restore(data, { ...saved, edits: [...saved.edits, ...saved.edits] }),
  ).toThrow(/repeated/)
})
