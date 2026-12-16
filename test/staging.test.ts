import { describe, it, expect } from 'vitest'
import {
  canPreviewWeather,
  cutFindings,
  decision,
  findingKey,
  stagingPlan,
  stageReport,
  verifyDecision,
  weatherVerdict,
  type Reading,
} from '../src/film/staging'
import data from '../examples/performance/phase-7/staging.json'
const p = stagingPlan.parse(data)
const isolated = stagingPlan.parse({
  version: 1,
  film: 'mock',
  question: 'When?',
  cuts: [],
  beats: [
    {
      title: 'A',
      shot: 'a',
      primary: 'suit',
      range: [0, 4],
      marks: [
        {
          id: 'suit',
          target: 'suit',
          range: [0, 4],
          overlap: 0.2,
          reveal: 2,
          exceptions: [
            { range: [3, 4], witness: 'lid', kind: 'blink', reason: 'closed' },
          ],
        },
      ],
    },
  ],
})
const sample = (frame: number, changed: number, support = 100): Reading => ({
  id: 'suit',
  frame,
  changed,
  support,
  crop: '',
  mask: '',
  scale: 1,
  center: [3, 4],
})
describe('Staging evidence', () => {
  it('uses final visible pixels for the reveal and requires the declared blink witness', () => {
    const rows = [
      sample(0, 0, 0),
      sample(1, 0),
      sample(2, 85),
      { ...sample(3, 0, 0), witness: 100 },
    ]
    const report = () => stageReport(isolated, rows, 1920)
    expect(report().first.suit).toBe(2)
    expect(report().findings).toMatchObject([{ kind: 'blink', accepted: true }])
    rows[3] = sample(3, 0, 0)
    rows[1] = sample(1, 9)
    rows[2] = sample(2, 79)
    expect(report().findings.map((r) => r.kind)).toEqual([
      'early reveal',
      'occlusion',
      'missing',
    ])
    expect(() => stageReport(isolated, rows.slice(1), 1920)).toThrow(
      /Unverified/,
    )
    expect(() => stageReport(isolated, [...rows, rows[0]!], 1920)).toThrow(
      /Duplicate/,
    )
  })
  it('tracks continuity by scene state, even when layer IDs differ', () => {
    const copy = structuredClone(p),
      c = copy.cuts[0]!
    expect(c.before.layer).not.toBe(c.after.layer)
    expect(cutFindings(copy).every((r) => r.accepted)).toBe(true)
    c.after.phase += 24
    c.after.light = 'night'
    c.after.wind = 'right'
    c.after.owner = 'nobody'
    c.after.direction = 'left'
    c.after.costume = 'uniform'
    c.after.weather = 'snow'
    c.changes.push(
      { field: 'phase', kind: 'timeJump', reason: 'Next minute' },
      { field: 'direction', kind: 'reversal', reason: 'Return trip' },
    )
    expect(
      cutFindings(copy)
        .filter((v) => !v.accepted)
        .map((v) => v.kind),
    ).toEqual(['owner', 'costume', 'light', 'wind', 'weather'])
  })
  it('blocks repairs without pixel evidence or with a broken particle clock', () => {
    const before = { active: 0, layer: false, changed: 0, covered: false },
      after = { active: 24, layer: true, changed: 32, covered: false }
    expect(weatherVerdict(before)).toBe('missing')
    expect(weatherVerdict({ ...before, layer: true })).toBe(
      'transparent or empty',
    )
    expect(
      weatherVerdict({
        ...after,
        changed: 0,
        covered: true,
        shelter: 'indoors',
      }),
    ).toBe('sheltered')
    const c = { frame: 20, before, after }
    expect(canPreviewWeather([c], true)).toBe(true)
    expect(canPreviewWeather([c], false)).toBe(false)
    expect(
      canPreviewWeather(
        [{ ...c, after: { ...after, changed: 0, covered: true } }],
        true,
      ),
    ).toBe(false)
    expect(canPreviewWeather([c, { ...c, frame: 22 }], true)).toBe(false)
  })
  it('binds a reason and first-view answer to their evidence revision', () => {
    const revision = 'b'.repeat(64)
    const issues = stageReport(
      isolated,
      [sample(0, 10), sample(1, 0), sample(2, 100), sample(3, 100)],
      1200,
    ).findings
    const d = decision.parse({
      version: 1,
      revision,
      response: { frame: 1, answer: 'The sign' },
      accepted: [{ key: findingKey(issues[0]!), reason: 'Foreshadowing' }],
    })
    expect(verifyDecision(d, revision, issues, 4)).toEqual(d)
    expect(() => verifyDecision(d, revision, [], 4)).toThrow(/Unknown/)
    expect(() => verifyDecision(d, '0'.repeat(64), issues, 4)).toThrow(
      /revision/,
    )
    expect(() => verifyDecision(d, revision, issues, 1)).toThrow(/frame/)
  })
})
