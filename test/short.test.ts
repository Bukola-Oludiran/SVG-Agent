import { expect, it } from 'vitest'
import { boards } from '../scripts/short/boards.mjs'
import { summarize } from '../scripts/short/responses.mjs'
import { action } from '../scripts/short/cast.mjs'
import { Timing } from '../scripts/short/ink.mjs'
import { draw } from '../scripts/short/picture.mjs'
import { compileDelivery } from '../src/film/delivery/plan'
import { nativePlate } from '../scripts/short/native.mjs'

it('locks the twenty shots without gaps, including the handoff at 24 fps', () => {
  let cursor = 0
  for (const [, from, to] of boards) {
    expect(from).toBe(cursor)
    expect(to).toBeGreaterThan(from)
    cursor = to
  }
  expect(boards.length).toBe(20)
  expect(cursor * 24).toBe(4320)
  expect(boards[8]?.slice(0, 3)).toEqual(['grip', 69, 77])
  for (const revised of [false, true]) {
    const t = action(new Timing(8, 192, 1656, revised))
    expect(t.transfer).toBe(revised ? 102 : 96)
    expect(t.hand(t.transfer)).toEqual(t.ring(t.transfer))
    expect(t.claw(t.transfer)).toEqual(t.ring(t.transfer))
  }
})
it('bakes motion using the pinned shot and rejects missing bindings', () => {
  const { shot, scene, art } = draw(8, true)
  const d = compileDelivery(
    {
      version: 1,
      id: shot.id,
      title: shot.id,
      width: 1920,
      height: 1080,
      fps: 24,
      background: '#060c19',
      chunkFrames: 48,
      history: 0,
      scenes: [scene],
      reels: [{ id: 'shot', shots: [shot] }],
      stems: [],
    },
    new Map([[scene.pin.hash, art]]),
  )
  const plate = nativePlate(d)
  expect(plate(102)).toContain('width="1920" height="1080"')
  expect(plate(0) === plate(191)).toBe(false)
  const p = d.film.projects[d.film.shots[0]!.project]!
  if (p.asset.kind !== 'svg') throw Error()
  p.asset.source = p.asset.source.replaceAll(
    'data-motion-units',
    'unrecognized',
  )
  expect(() => nativePlate(d)(100)).toThrow('Unresolved')
})
it('preserves missing responses, dissent and timestamps and rejects mismatched cuts', () => {
  const cut = 'c'.repeat(64)
  const form = {
    version: 1,
    cut,
    ended: true,
    normal: true,
    seeks: 0,
    action: null,
    issues: null,
    marks: [{ seconds: 74.3, meaning: 'recognized a light' }],
    approval: 'No',
  }
  expect(summarize(cut, []).received).toBe(0)
  const result = summarize(
    cut,
    [form, { ...form, seeks: 1, approval: null }],
    4,
  )
  expect(result).toMatchObject({
    missing: 2,
    received: 2,
    uninterrupted: 1,
    votes: { no: 1, blank: 1 },
  })
  expect(result.rows[0]?.marks).toEqual(form.marks)
  expect(() => summarize(cut, [{ ...form, cut: 'a'.repeat(64) }])).toThrow(
    'different film',
  )
  expect(() => summarize(cut, [form], 0)).toThrow('invitation')
  expect(() => summarize(cut, [{ ...form, name: 'test' }])).toThrow()
})
