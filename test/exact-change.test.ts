import { expect, it } from 'vitest'
import { board, revise } from '../scripts/change/build.mts'
import { evaluateFilm, exportShot, totalFrames } from '../src/film/core'
import { reopen, current, undo, buildRetake } from '../src/film/retake'
import { sampleKeys } from '../src/motion/core'

const { source, film, alternate, journal, receipt } = revise()
it('keeps one 60-second clock, embedded artwork and unbroken rain at every cut', () => {
  expect([film.width, film.height, film.fps, totalFrames(film)]).toEqual([
    1920, 1080, 24, 1440,
  ])
  let start = 0
  for (const [i, [id, count]] of board.entries()) {
    const p = exportShot(film, i)
    expect(evaluateFilm(film, start).shotId).toBe(id)
    expect(evaluateFilm(film, start + count - 1).shotId).toBe(id)
    if (p.asset.kind !== 'svg') throw Error('Expected editable SVG')
    expect(p.asset.source).not.toMatch(
      /(?:xlink:)?href=|<script|<foreignObject/,
    )
    const rain = p.motion.tracks.find((t) => t.id === 'rain-y')!
    for (const f of [0, count - 1])
      expect(sampleKeys(rain.keys, f / 24)).toBeCloseTo(
        (-216 * ((start + f) % 28)) / 28,
        5,
      )
    start += count
  }
})
it('preserves a two-sided transfer and two palm contacts under load', () => {
  const val = (shot: string, id: string, f: number) =>
    sampleKeys(
      film.projects[shot]!.motion.tracks.find((t) => t.id === id)!.keys,
      f / 24,
    )
  for (const axis of ['x', 'y']) {
    for (let i = 0; i < 168; i++) {
      const coin = val('handoff', 'token-' + axis, i)
      if (i <= 84)
        expect(val('handoff', 'violet-thumb-' + axis, i)).toEqual(coin)
      if (i >= 84) expect(val('handoff', 'clasp-' + axis, i)).toEqual(coin)
    }
    for (const [shot, first, end] of [
      ['catch', 86, 98],
      ['recover', 0, 76],
    ] as const) {
      for (let i = first; i < end; i++) {
        for (const side of ['near', 'far']) {
          const difference =
            val(shot, side + 'hand-' + axis, i) - val(shot, 'parcel-' + axis, i)
          expect(difference).toBeCloseTo(
            axis === 'y' ? -72 : side === 'near' ? -108 : 36,
            6,
          )
        }
      }
    }
  }
})
it('reopens the M93 revision and restores the locked cut without moving the score', () => {
  const reopened = reopen(source, journal)
  expect(buildRetake(source, current(reopened).settings).film).toEqual(
    alternate,
  )
  expect(buildRetake(source, current(undo(reopened)).settings).film).toEqual(
    film,
  )
  const labels = receipt.dependencies.flatMap((d) => d.links)
  expect(labels).toContain('coin: protected')
  expect(labels).toContain('rain: protected')
  expect(
    alternate.shots
      .filter((s, i) => s.project !== film.shots[i]!.project)
      .map((s) => s.id),
  ).toEqual(['question'])
  const q = alternate.projects[alternate.shots[8]!.project]!
  if (q.asset.kind !== 'svg') throw Error('Missing editable shot')
  expect(q.asset.source).toContain('id="sleeve-stripe" fill="#ff6559"')
  for (const target of ['awake', 'shut']) {
    const keys = q.motion.tracks.find((t) => t.target === target)!.keys
    expect(keys.map((k) => Math.round(k.time * 24))).toEqual([0, 155, 158])
  }
  expect(alternate.shots.map((s) => s.durationFrames)).toEqual(
    film.shots.map((s) => s.durationFrames),
  )
})
