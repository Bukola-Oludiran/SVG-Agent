import { describe, expect, it } from 'vitest'
import {
  analyzeTrace,
  parseTrace,
  place,
  referenceAt,
  type Mark,
  type TraceTake,
} from '../src/film/trace'
import { control } from '../scripts/performance/switch.mts'

const dot = { target: 'reach', point: [5, 6] as [number, number] }
const request = {
  version: 1,
  start: 0,
  end: 7,
  pairs: [
    {
      id: 'press',
      subject: dot,
      support: { ...dot, target: 'skipSwitch' },
      contacts: [[1, 7]],
      tolerance: 2,
    },
  ],
}
const mark = (x: number): Mark => ({
  ...dot,
  visibility: 'visible',
  screen: [x, 8],
  document: [1, 1],
})
function sample(): TraceTake {
  const plan = parseTrace(request, control())
  return {
    label: 'stress',
    sourceHash: 'test',
    plan,
    frames: [0, 4, 6, 0, 4, 4, 4].map((gap, i) => ({
      frame: i,
      shot: 'test',
      shotFrame: i,
      project: 'bridge',
      projectFrame: 459 + i,
      camera: { x: 0, y: 0, scale: 1 },
      measurements: [
        { subject: mark(gap + 10), support: mark(10), relative: [gap, 0], gap },
      ],
    })),
  }
}
describe('Film motion paths', () => {
  it('rejects out-of-film frames, duplicate pairs and overlapping contact windows', () => {
    const f = control()
    expect(() => parseTrace({ ...request, end: 28 }, f)).toThrow(/range/)
    expect(() =>
      parseTrace(
        { ...request, pairs: [...request.pairs, ...request.pairs] },
        f,
      ),
    ).toThrow(/Duplicate/)
    expect(() =>
      parseTrace(
        {
          ...request,
          pairs: [
            {
              ...request.pairs[0],
              contacts: [
                [2, 4],
                [3, 5],
              ],
            },
          ],
        },
        f,
      ),
    ).toThrow(/windows/)
    expect(() =>
      parseTrace(
        { ...request, pairs: [{ ...request.pairs[0], breaks: [3, 2] }] },
        f,
      ),
    ).toThrow(/increase/)
  })
  it('limits scores to the selection and leaves the original trace intact', () => {
    const t = sample(),
      copy = structuredClone(t)
    const a = analyzeTrace(t, 0)
    expect(a.peakFrame).toBe(2)
    expect(a.checked).toBe(6)
    expect(a.longest).toEqual({ start: 4, end: 7, status: 'miss', peak: 4 })
    expect(analyzeTrace(t, 0, 3, 7, 4).ok).toBe(true)
    expect(analyzeTrace(t, 0, 0, 1).ok).toBe(false)
    expect(t).toEqual(copy)
  })
  it('keeps a hold distinct from a missing point and splits the motion at each cut', () => {
    const t = sample()
    t.frames[2]!.measurements[0]!.subject.visibility = 'hidden'
    t.frames[6]!.shot = 'next'
    const r = analyzeTrace(t, 0)
    expect(r.samples[2]!.state).toBe('unverified')
    expect(r.samples[3]!.steps.screen).toBeUndefined()
    expect(r.samples[5]!.steps.screen?.distance).toBe(0)
    expect(r.samples[6]!.steps.screen).toBeUndefined()
    expect(r.longest?.end).toBe(6)
    expect(r.checked).toBe(5)
  })
  it('resolves replacement drawings on their first frame and breaks at teleports', () => {
    const t = sample(),
      pair = t.plan.pairs[0]!
    pair.subject.swaps = [{ frame: 2, target: 'replacement', point: [0, 8] }]
    pair.breaks = [5]
    expect(referenceAt(pair.subject, 1).target).toBe('reach')
    expect(referenceAt(pair.subject, 2).target).toBe('replacement')
    expect(
      analyzeTrace(t, 0)
        .samples.filter((s) => s.split)
        .map((s) => s.frame),
    ).toEqual([0, 2, 5])
  })
  it('preserves a reversal and handles mirrored coordinates', () => {
    const t = sample()
    expect(place([-2, 0, 0, 1, 8, 10], [3, 2])).toEqual([2, 12])
    expect(Math.abs(analyzeTrace(t, 0).samples[3]!.steps.relative!.turn!)).toBe(
      180,
    )
    t.frames.splice(3, 1)
    expect(() => analyzeTrace(t, 0)).toThrow(/Missing/)
  })
})
