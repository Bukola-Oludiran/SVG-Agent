import { it, expect } from 'vitest'
import { relay } from '../examples/illustration/phase-6/relay'
import {
  inspectDrawings,
  reviseDrawing,
  bakeDrawings,
  type DrawingPlan,
} from '../src/characters/drawing-interval'
import { compileMotion } from '../src/motion/core'

const part = (plan: DrawingPlan, id: string) => plan.parts.find((p) => p.id === id)!
const review = inspectDrawings(relay)
it('holds all approved keys exactly and preserves blink, wrist and profile after retiming', () => {
  const other = reviseDrawing(review, review.revision, { op: 'retime', name: 'pass', frame: 29 })
  expect(other.rebuilt.length).toBe(22)
  expect(other.rebuilt.every((k) => k.endsWith('@15-29') || k.endsWith('@29-34'))).toBe(true)
  expect(other.cache.get('face@43-53')).toBe(review.cache.get('face@43-53'))
  expect(other.plan.sheet).toEqual(review.plan.sheet)
  expect(other.poses.get('glove')).toEqual(review.poses.get('glove'))
  expect(other.poses.get('face')![29]).toEqual(review.poses.get('face')![23])
  for (const r of [review, other]) {
    const { project } = bakeDrawings(r)
    const clock = compileMotion(project.motion)
    for (const p of r.plan.parts)
      for (const k of p.keys) expect(r.poses.get(p.id)![k.frame]!.nodes).toEqual(k.nodes)
    for (let f = 0; f < 72; f++) {
      const samples = clock.sample(f / 24)
      const visible = samples.filter((s) => s.property === 'visible' && s.value).map((s) => s.target)
      const state =
        f < 10 ? 'open' : f < 12 ? 'half' : f < 15 ? 'closed' : f < 17 ? 'half' : f < 19 ? 'open' : 'look'
      expect(visible.filter((id) => id.startsWith('near-'))).toEqual(['near-' + state])
      expect(visible.filter((id) => id.startsWith('far-'))).toEqual(f >= 35 ? [] : ['far-' + state])
      expect(
        samples.filter((s) => s.target === 'glove' && ['x', 'y'].includes(s.property)).map((s) => s.value),
      ).toEqual([1060, -475])
    }
  }
})
it('requires authored topology at the profile boundary and accepts an explicit switch', () => {
  const plan = structuredClone(relay)
  part(plan, 'face').keys[4]!.swap = false
  const bad = inspectDrawings(plan)
  expect(bad.issues[0]).toMatchObject({ part: 'face', start: 34, end: 35, code: 'drawing-required' })
  expect(() => bakeDrawings(bad)).toThrow(/Different views/)
  const good = reviseDrawing(bad, bad.revision, { op: 'swap', part: 'face', frame: 34 })
  expect(good.issues).toEqual([])
  expect(good.revision).toBe(review.revision)
})
it('binds confirmation to the specific renamed landmark pair and refuses stale edits', () => {
  const plan = structuredClone(relay)
  part(plan, 'face').keys[0]!.nodes[0]!.id = 'left'
  const r = inspectDrawings(plan)
  expect(r.issues[0]?.code).toBe('confirm')
  const token = r.issues[0]!.token!
  expect(() => reviseDrawing(r, review.revision, { op: 'confirm', token })).toThrow(/Stale/)
  const approved = reviseDrawing(r, r.revision, { op: 'confirm', token })
  expect(approved.issues).toEqual([])
  const moved = structuredClone(approved.plan)
  part(moved, 'face').keys[0]!.nodes[0]!.p[1] += 3
  expect(inspectDrawings(moved).issues[0]?.code).toBe('confirm')
})
it('checks winding, roles, handles, cuts and segment counts before interpolation', () => {
  for (const kind of ['role', 'winding', 'handle', 'segments', 'cut']) {
    const p = structuredClone(relay),
      nodes = part(p, 'face').keys[0]!.nodes
    if (kind === 'role') nodes[0]!.role = 'ear'
    if (kind === 'winding') nodes.reverse()
    if (kind === 'handle') delete nodes[0]!.o
    if (kind === 'segments') nodes.pop()
    if (kind === 'cut') p.sheet.cuts = [6]
    expect(inspectDrawings(p).issues[0]?.code).toBe('drawing-required')
  }
})
it('keeps arc offsets off protected and pinned landmarks, rejects key conflicts', () => {
  const moved = reviseDrawing(review, review.revision, {
    op: 'guide',
    part: 'glove',
    frame: 0,
    arc: [100, 45],
    spacing: 'late',
  })
  expect(moved.rebuilt).toEqual(['glove@0-9'])
  expect(moved.poses.get('glove')![4]!.nodes[0]!.p).toEqual([1060, 475])
  const plan = structuredClone(relay)
  part(plan, 'glove').keys[0]!.nodes[0]!.p = [1, 2]
  expect(() => inspectDrawings(plan)).toThrow(/Contact/)
  const invalid = structuredClone(relay)
  part(invalid, 'torso').keys[1]!.nodes[0]!.p = [2, 1]
  expect(() => inspectDrawings(invalid)).toThrow(/Protected/)
})
it('flags duplicate eyes, seam drift, crossings and volume loss', () => {
  const plan = structuredClone(relay)
  part(plan, 'near').feature = 'farEye'
  part(plan, 'piping').keys[0]!.nodes[0]!.p = [2, 5]
  part(plan, 'face').keys[0]!.nodes[0]!.p = [720, 500]
  const muzzle = part(plan, 'muzzle')
  muzzle.tolerance = 0.00001
  const issues = inspectDrawings(plan).issues
  for (const code of ['duplicate', 'seam', 'crossing', 'volume'])
    expect(
      issues.some((i) => i.code === code),
      code,
    ).toBe(true)
  expect(issues.filter((i) => i.code === 'duplicate')).toHaveLength(35)
})
it('places an exact breakdown, permits local guidance, and prevents reversed timing', () => {
  const r = reviseDrawing(review, review.revision, { op: 'insert', part: 'nose', frame: 20, name: 'nod' })
  expect(r.poses.get('nose')![20]).toEqual(review.poses.get('nose')![20])
  expect(r.rebuilt).toEqual(['nose@15-20', 'nose@20-23'])
  const guided = reviseDrawing(r, r.revision, {
    op: 'guide',
    part: 'nose',
    frame: 20,
    spacing: 'early',
    arc: [-15, 12],
  })
  expect(guided.poses.get('nose')![21]).not.toEqual(r.poses.get('nose')![21])
  expect(() => reviseDrawing(r, r.revision, { op: 'retime', name: 'nod', frame: 24 })).toThrow(/Reversed/)
})
