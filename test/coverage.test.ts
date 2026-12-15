import { describe, it, expect } from 'vitest'
import {
  parseCoverage,
  coverageTrace,
  classify,
  summarize,
  type Hit,
  type Sample,
} from '../src/film/coverage'
import { control } from '../scripts/performance/switch.mts'

const film = control()
const c = {
  id: 'cuff',
  shot: film.shots[0]!.id,
  start: 0,
  end: 8,
  front: { target: 'lip', point: [0, 0] },
  under: { target: 'wrist', point: [0, 0] },
  from: [-20, 0],
  to: [20, 0],
  minOverlap: 0.9,
  maxPivotPx: 1,
  openings: [{ pose: 'spread', start: 2, end: 4 }],
}
const parse = (checks: unknown[]) => parseCoverage({ version: 1, checks }, film)
const check = parse([c]).checks[0]!
const full: Hit = { front: true, under: true, layer: 'front', delta: 0 }
const leak: Hit = { ...full, front: false, layer: 'under', delta: 230 }
describe('character coverage', () => {
  it('rejects ambiguous or invalid specifications', () => {
    for (const invalid of [
      { shot: 'missing' },
      { end: 39 },
      { start: 8 },
      { from: c.to },
      { front: c.under },
      { minOverlap: 2 },
      { typo: 1 },
      { openings: [...c.openings, ...c.openings] },
    ])
      expect(() => parse([{ ...c, ...invalid }])).toThrow()
    expect(() => parse([c, c])).toThrow(/Duplicate/)
  })
  it('offsets shot-local requests to the film clock', () => {
    const t = coverageTrace(check, {
      ...film,
      shots: [
        { ...film.shots[0]!, id: 'earlier', durationFrames: 13 },
        ...film.shots,
      ],
    })
    expect([t.start, t.end]).toEqual([13, 21])
  })
  it('isolates pivot, paint order, bleed and overlap failures', () => {
    expect(classify(check, 0, 2, [full]).reason).toMatch(/Pivot/)
    expect(classify(check, 0, 0, [{ ...full, layer: 'under' }]).reason).toMatch(
      /order/,
    )
    expect(classify(check, 0, 0, [{ ...full, delta: 30 }]).reason).toMatch(
      /shows/,
    )
    expect(classify(check, 0, 0, [{ ...full, under: false }]).reason).toMatch(
      /overlap/,
    )
    expect(classify(check, 0, 0, [full])).toMatchObject({
      status: 'pass',
      overlap: 1,
      changed: 0,
    })
  })
  it('restricts exceptions to named opening intervals and never excuses uncertainty', () => {
    expect(classify(check, 2, 0, [leak])).toMatchObject({
      status: 'allowed',
      pose: 'spread',
    })
    expect(classify(check, 4, 0, [leak]).status).toBe('fail')
    expect(classify(check, 3, 4, [leak]).status).toBe('fail')
    expect(classify(check, 3, 0, [full], 'Hidden').status).toBe('unverified')
    expect(classify(check, 3, 0, []).status).toBe('unverified')
  })
  it('reports runs, actual duration and the worst project frame', () => {
    const rows: Sample[] = [
      [full],
      [full, leak],
      [leak, leak],
      [full],
      [],
      [leak],
    ].map((hits, i) => ({
      frame: 13 + i,
      projectFrame: 400 + i,
      shotFrame: i,
      ...classify({ ...check, openings: [] }, i, 0, hits),
    }))
    expect(summarize(rows, 24)).toMatchObject({
      ok: false,
      first: 14,
      worst: 15,
      worstProjectFrame: 402,
      seconds: 3 / 24,
      unverified: 1,
      failed: 3,
    })
    expect(summarize([rows[4]!], 24).ok).toBe(false)
    expect(() => summarize([rows[0]!, rows[3]!], 24)).toThrow()
  })
})
