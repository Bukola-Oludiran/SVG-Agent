import { it, expect, describe } from 'vitest'
import { parseFilm } from '../src/film/core'
import {
  visualReviewSchema,
  classify,
  regressionReasons,
  scheduleReview,
} from '../src/film/review'
import lens from '../examples/transitions/lens.film.json'
import plan from '../examples/transitions/lens.transitions.json'
import ferry from '../examples/continuity/ferry.film.json'
import rules from '../examples/visual-review/ferry.json'
import { undoVisual } from '../scripts/review/visual.mjs'
import { fingerprint } from '../src/film/continuity/schema'
import { previewSequence } from '../src/film/continuity/compile'

const base = { version: 1, compiler: 'visual-1', film: 'lens', checks: [] }
const check = {
  id: 'face',
  kind: 'visible',
  severity: 'major',
  target: 'sun',
  range: [4, 7],
}
const rows = [4, 5, 6].map((frame, i) => ({
  frame,
  rule: 'face',
  image: frame + '.png',
  changed: i === 1 ? 0 : 2,
  support: 100,
  delta: 9,
  luma: 16,
}))
const visual = (patch = {}) =>
  visualReviewSchema.parse({ ...base, checks: [check], ...patch })
describe('film-wide visual review', () => {
  it('preserves half-open ranges and exact evidence for the worst sample', () => {
    const { findings } = classify(visual(), rows, {})
    expect(findings).toMatchObject([
      {
        category: 'measured',
        frame: 5,
        image: '5.png',
        range: [4, 7],
        value: 0,
      },
    ])
    expect(() => classify(visual(), rows.slice(1), {})).toThrow('Incomplete')
  })
  it('separates authored exceptions, uncertain contrast and creative questions', () => {
    const p = visual({
      checks: [{ ...check, kind: 'contrast' }],
      intent: [
        {
          kind: 'blackout',
          reason: 'Shutter',
          range: [5, 6],
          checks: ['face'],
        },
      ],
      prompts: [
        { target: 'sun', question: 'Is the beat clear?', range: [5, 7] },
      ],
    })
    const { findings, waived } = classify(p, rows, { 5: '5.png' })
    expect(findings.map((f) => f.category)).toEqual([
      'suspicion',
      'suspicion',
      'creative',
    ])
    expect(waived).toEqual([{ frame: 5, rule: 'face', reason: 'Shutter' }])
    expect(regressionReasons(findings, [], 'face')).toContain('not-mechanical')
  })
  it('checks adjacent cuts, mask windows and changes in the edited program clock', () => {
    const f = parseFilm(lens)
    const t = {
      ...plan,
      transitions: [
        {
          ...plan.transitions[0],
          timing: 'overlap',
          handles: { head: 0, tail: 0 },
        },
      ],
    }
    const schedule = scheduleReview(
      f,
      visual({ transitions: t, extraFrames: [12] }),
    )
    expect(schedule.length).toBe(84)
    expect(schedule.cuts).toEqual([42])
    expect(schedule.frames).toEqual(
      expect.arrayContaining([0, 12, 35, 36, 41, 42, 43, 47, 48, 83]),
    )
    expect(() =>
      scheduleReview(f, visual({ transitions: t, lockedFrames: [84] })),
    ).toThrow('exceeds')
  })
  it('does not suppress explicit target checks for a geography change', () => {
    expect(() =>
      scheduleReview(
        parseFilm(lens),
        visual({
          intent: [
            {
              kind: 'geography',
              reason: 'Reverse',
              range: [4, 6],
              checks: ['face'],
            },
          ],
        }),
      ),
    ).toThrow('intent')
  })
  it('finds action extremes and rejects mismatched evidence', () => {
    const f = parseFilm(ferry)
    const s = scheduleReview(f, visualReviewSchema.parse(rules))
    expect(s.extrema[0]!.low).toBe(0)
    expect(s.extrema[0]!.high).toBe(47)
    expect(() => scheduleReview(f, visual())).toThrow('Wrong')
    expect(() =>
      scheduleReview(parseFilm(lens), visual({ checks: [check, check] })),
    ).toThrow('Duplicate')
  })
  it('rejects a new neighboring failure even after a successful correction', () => {
    const first = classify(visual(), rows, {}).findings
    expect(
      regressionReasons(first, [{ ...first[0]!, rule: 'eye' }], 'face'),
    ).toEqual(['new-failure'])
    expect(regressionReasons(first, first, 'face')).toContain('unresolved')
    expect(regressionReasons(first, [], 'face')).toEqual([])
  })
  it('verifies the inverse against both film hashes', () => {
    const f = parseFilm(ferry)
    const revised = previewSequence(f, rules.sequence, {
      operation: 'repair',
      rule: 'lake-air',
    }).film
    const undo = {
      version: 1 as const,
      original: fingerprint(f),
      revision: fingerprint(revised),
      weather: [{ shot: 'close', before: undefined }],
      changes: [],
    }
    expect(undoVisual(revised, undo)).toEqual(f)
    expect(() => undoVisual(f, undo)).toThrow('Stale')
    expect(() => undoVisual(revised, { ...undo, weather: [] })).toThrow('Undo')
  })
})
