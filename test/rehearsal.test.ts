import { it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { initial, dialogue } from '../scripts/rehearsal/scene.mts'
import {
  check,
  json,
  plan,
  revise,
  supply,
} from '../scripts/rehearsal/workflow.mts'
const example = 'examples/rehearsal/'
const file = (name: string) => json(example + name + '.json')
it('requires the original drawing with the near-side details and the entire mouth bank', () => {
  const art = file('inventory')
  expect(plan(art).requests.map((r) => r.yaw)).toEqual([90])
  const profile = readFileSync(example + 'profile.svg', 'utf8')
  expect(supply(art, profile).head).toContain(90)
  expect(() => supply(art, profile.replace('look-90', 'look-89'))).toThrow(
    /approved/,
  )
  expect(() => plan({ ...art, head: [0, 0] })).toThrow()
  expect(() => plan({ ...art, facing: -1 })).toThrow()
})
it('distinguishes the inner rail from a reflection and rejects reversed handedness', () => {
  const rect = '<rect x="-66" y="-11" width="12" height="22" fill="#1c2247"/>'
  const svg =
    '<svg xmlns="http://www.w3.org/2000/svg"><g id="mira-near-hand-grip"/><g id="crate"><g transform="matrix(500 0 0 -500 500 500)"><g transform="matrix(0.002 0 0 -0.002 -1 1)"><g transform="matrix(-1 0 0 1 0 0)">' +
    rect +
    '</g>' +
    rect +
    '</g></g></g></svg>'
  const b = file('binding')
  const r = check(b, svg)
  expect(r.error).toBeCloseTo(Math.hypot(12, 8))
  expect(check(r.corrected, svg).ok).toBe(true)
  expect(() => check({ ...b, handle: 'right' }, svg)).toThrow()
  expect(() =>
    check(b, svg.replace('</g></g></g></svg>', rect + '</g></g></g></svg>')),
  ).toThrow()
})
it('fits a pickup and restores the original without changing other lines', () => {
  const edit = file('replacement'),
    { next, inverse } = revise(initial, edit)
  expect(next.filter((b, i) => b.take !== initial[i]!.take)).toEqual([
    { id: 'line7', take: 'line10', frame: 384 },
  ])
  expect(dialogue(next)[7]!.voice.frames).toBe(38)
  expect(revise(next, inverse).next).toEqual(initial)
  expect(() => revise(next, edit)).toThrow(/Stale/)
})
it('rejects overlapping holds, wrong voices, stale targets and unapproved substitutions', () => {
  const edit = file('pause')
  expect(revise(initial, edit).next[3]!.frame).toBe(202)
  for (const after of [
    { frame: 203, take: 'line3' },
    { frame: 194, take: 'line2' },
    { frame: 194, take: 'line5' },
    { frame: 196, take: 'line10' },
  ])
    expect(() => revise(initial, { ...edit, after })).toThrow()
  const timeline = structuredClone(initial)
  timeline[0]!.frame = 24
  timeline[1]!.frame = 85
  expect(() => dialogue(timeline)).not.toThrow()
  timeline[1]!.frame = 84
  expect(() => dialogue(timeline)).toThrow()
})
