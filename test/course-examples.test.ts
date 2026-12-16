import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import {
  parseCourse,
  retimeSource,
  type CourseInput,
} from '../src/film/course/plan'
import { poseCourse } from '../src/film/course/pose'
import { direct } from '../src/film/course/stage'
import { compileCourse } from '../src/film/course/compiler'
import { action } from '../scripts/afterglow/score'
import { faces } from '../scripts/afterglow/cast'

function source(id: string) {
  const read = (file: string) =>
    readFileSync(
      new URL(
        '../examples/performance/phase-8/' + id + '/' + file,
        import.meta.url,
      ),
      'utf8',
    )
  const input: CourseInput = JSON.parse(read('course.json'))
  return { input, art: read('art.svg') }
}

describe('Phase 8 development takes', () => {
  it.each([
    {
      example: 'saffron',
      beat: 'cross',
      off: 29,
      land: 48,
      to: 52,
      frames: 96,
      cut: undefined,
    },
    {
      example: 'first-snow',
      beat: 'scramble',
      off: 32,
      land: 44,
      to: 47,
      frames: 120,
      cut: 42,
    },
  ])(
    'keeps the author’s cut, run-up and ending in $example',
    ({ example, beat, off, land, to, frames, cut }) => {
      const { input, art } = source(example)
      const edited = retimeSource(input, beat, to)
      expect(edited).toEqual({
        ...input,
        beats: input.beats.map((b) => (b.id === beat ? { ...b, land: to } : b)),
      })
      const take = compileCourse(parseCourse(input), art)
      const later = compileCourse(parseCourse(edited), art)
      for (const [film, at] of [
        [take, land],
        [later, to],
      ] as const) {
        expect(film.report.events[0]).toMatchObject({ id: beat, off, land: at })
        expect(film.report.cuts[0]?.frame).toBe(cut)
        expect(film.rows[at - 1]!.legs.fore.support).toBeUndefined()
        expect(film.rows[at]!.legs.fore.support).toBeTruthy()
        expect(film.rows).toHaveLength(frames)
        expect(film.report.errors).toEqual([])
      }
      expect(take.film.shots.map((s) => s.durationFrames)).toEqual(
        later.film.shots.map((s) => s.durationFrames),
      )
      expect(take.rows[off]!.origin).toEqual(later.rows[off]!.origin)
      expect(take.rows.at(-1)!.origin).toEqual(later.rows.at(-1)!.origin)
      expect(take.rows.at(-1)!.face).toEqual(later.rows.at(-1)!.face)
    },
  )
  it('opens a one-frame paw overlap while leaving every pin and camera untouched', () => {
    const { input } = source('saffron')
    const plan = parseCourse(input)
    const edited = parseCourse({
      ...input,
      accents: [
        ...plan.accents,
        { beat: 'cross', at: 'land', offset: 6, radius: 1, farFore: [9, 7] },
      ],
    })
    const base = poseCourse(plan),
      revised = poseCourse(edited)
    const a = direct(plan, base),
      b = direct(edited, revised)
    expect(b.report.plants).toEqual(a.report.plants)
    expect(b.cameras).toEqual(a.cameras)
    expect(
      base.flatMap((row, i) =>
        JSON.stringify(row) !== JSON.stringify(revised[i]) ? [i] : [],
      ),
    ).toEqual([54])
    const pad = base[54]!.legs.farFore.pad,
      improved = revised[54]!.legs.farFore
    expect(improved.support).toBeUndefined()
    expect(improved.pad[0] - pad[0]).toBeCloseTo(9)
    expect(improved.pad[1] - pad[1]).toBeCloseTo(7)
  })
  it('keeps Afterglow’s landings and eliminates the abrupt change of screen position at the first landing', () => {
    const p = parseCourse({ ...action, faces })
    const rows = poseCourse(p),
      { report } = direct(p, rows)
    expect(report.frames).toBe(288)
    expect(report.events.map((e) => e.land)).toEqual([85, 131, 194])
    expect(report.events[2]!.reveal).toBeLessThanOrEqual(174)
    expect(report.cuts).toHaveLength(8)
    expect(report.cuts.filter((c) => c.review)).toEqual([])
    const change = report.cuts.find((c) => c.id === 'shutters')!
    expect(Math.abs(change.dx)).toBeLessThan(0.1)
    expect(Math.abs(change.dy)).toBeLessThan(0.1)
    expect(rows[128]!.face).toBe('face-alarm')
    expect(rows[134]!.face).toBe('face-strain')
  })
})
