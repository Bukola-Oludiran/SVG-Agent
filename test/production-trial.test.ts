import { it, expect } from 'vitest'
import { graphicFixtures } from '../scripts/trial/fixtures'
import {
  checkTiming,
  checkArtwork,
  substitute,
  withArtwork,
  svgOf,
  summarize,
} from '../scripts/trial/checks'
import { holdAction } from '../src/film/revisions'
import { applyFill } from '../src/project/exchange'
import { compareProbe } from '../scripts/trial/browser'

it('rejects changed channels, artwork and cameras outside the requested revision', () => {
  for (const brief of graphicFixtures()) {
    const { base, shot, anchor, paint, fill } = brief
    const timed = holdAction(base, shot, anchor, 6)
    expect(checkTiming(brief, timed).affectedFrames).toBeGreaterThan(0)
    timed.projects.main!.motion.tracks[0]!.keys[1]!.value += 1
    expect(() => checkTiming(brief, timed)).toThrow()
    expect(() =>
      checkTiming(brief, holdAction(base, shot, anchor, 5)),
    ).toThrow()
    const painted = withArtwork(
      base,
      applyFill(svgOf(base), { target: paint, fill }),
    )
    expect(checkArtwork(brief, painted, 'paint')).toBeGreaterThan(0)
    const variant = substitute(brief)
    expect(checkArtwork(brief, variant, 'product')).toBeGreaterThan(0)
    const extra = withArtwork(
      variant,
      svgOf(variant).replace('id="motif"', 'id="motif" opacity="0.8"'),
    )
    expect(() => checkArtwork(brief, extra, 'product')).toThrow(/protected/)
    painted.shots[0]!.camera[0]!.x++
    expect(() => checkArtwork(brief, painted, 'paint')).toThrow(/timing/)
  }
})
it('catches invisible edits, moved anchors and protected pixel changes', () => {
  const a = { image: Buffer.from('a'), mark: [1, 0], protectedHash: 'stable' }
  const b = { ...a, image: Buffer.from('b') }
  expect(compareProbe(a, b).protectedHash).toBe('stable')
  expect(() => compareProbe(a, a)).toThrow(/Invisible/)
  expect(() => compareProbe(a, { ...b, mark: [2, 0] })).toThrow(/transform/)
  expect(() => compareProbe(a, { ...b, protectedHash: 'changed' })).toThrow(
    /Pixels/,
  )
})
it('keeps failed and missing attempts visible and refuses duplicate scores', () => {
  const attempts = [
    { brief: 'a', ok: true, ms: 3, task: 'paint' },
    { brief: 'b', ok: false, ms: 5, task: 'paint' },
  ]
  const report = summarize(attempts, ['a', 'b', 'c'], ['paint', 'optional'])
  expect(report.paint).toEqual({
    requested: 3,
    passed: 1,
    failed: 1,
    skipped: 1,
    medianMs: 4,
  })
  expect(report.optional).toEqual({
    requested: 3,
    passed: 0,
    failed: 0,
    skipped: 3,
    medianMs: null,
  })
  expect(() =>
    summarize([...attempts, ...attempts], ['a', 'b'], ['paint']),
  ).toThrow(/duplicate/)
})
