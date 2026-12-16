import { it, expect } from 'vitest'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  buildRetake,
  clock,
  journal,
  current,
  preview,
  reopen,
  accept,
  undo,
  srt,
  type Source,
} from '../src/film/retake'
import { publish, recover } from '../scripts/retake/store.mts'
import { rebuild, verifyCache } from '../scripts/retake/cache.mts'
import {
  control,
  switchTakes,
  artwork,
  replaceArt,
} from '../scripts/performance/switch.mts'
import { bridge } from '../scripts/dialogue/call.mts'
import { toWav } from '../scripts/film-audio.mts'

const { a, c } = switchTakes(control())
const press: Source = { film: a, contact: { shot: 'Switch', solved: c } }
const j = journal(press)
const proposal = {
  version: 1,
  parent: current(j).parent,
  base: j.base,
  settings: { solve: true },
  reason: 'Follow the button',
}
it('binds a review to a source, parent, controls and reason, then restores the original', () => {
  const draft = preview(press, j, proposal).journal
  expect(() => accept(press, j)).toThrow(/Preview/)
  expect(() => preview(press, j, { ...proposal, parent: j.base })).toThrow(
    /Stale/,
  )
  expect(() =>
    preview(press, j, { ...proposal, settings: { delay: 6 } }),
  ).toThrow(/bound/)
  expect(() => reopen({ ...press, film: c }, draft)).toThrow(/Different source/)
  expect(() =>
    reopen(press, { ...draft, draft: { ...draft.draft, reason: 'different' } }),
  ).toThrow(/approval/)
  const applied = accept(
    press,
    reopen(press, JSON.parse(JSON.stringify(draft))),
  )
  expect(applied.take.film).toEqual(c)
  expect(() => preview(press, applied.journal, proposal)).toThrow(/parent/)
  const back = undo(applied.journal)
  expect(current(back)).toEqual(current(j))
  expect(back.draft?.settings.solve).toBe(true)
  expect(() => accept(press, back)).toThrow(/Preview/)
  expect(buildRetake(press, current(back).settings).film).toEqual(a)
})
it('keeps the saved draft on interruption and rejects a second writer', () => {
  const dir = mkdtempSync(join(tmpdir(), 'retake-'))
  const draft = preview(press, j, proposal).journal,
    next = accept(press, draft).journal
  const generation = publish(dir, press, 'initial', draft)
  expect(() => publish(dir, press, generation, next, true)).toThrow(
    /Interrupted/,
  )
  expect(recover(dir, press)).toEqual({ head: generation, state: draft })
  publish(dir, press, generation, next)
  expect(() => publish(dir, press, generation, draft)).toThrow(/Stale/)
  expect(recover(dir, press).state).toEqual(next)
})
it('forks a shared drawing, lists all consumers and checks a stale fill', () => {
  const film = control(),
    p = film.projects.bridge!
  replaceArt(
    p,
    artwork(p).replace(
      '</svg>',
      '<path id="trim" fill="#112233" d="M0 0L10 10Z"/></svg>',
    ),
  )
  film.shots.push({ ...film.shots[0]!, id: 'Other' })
  const source = {
    film,
    paint: { shot: 'Switch', id: 'trim', from: '#112233' },
  }
  const color = '#3355ee'
  const one = buildRetake(source, { color })
  expect(one.film.shots[0]!.project).not.toBe('bridge')
  expect(one.deps.map((d) => d.shot)).toEqual(['Switch'])
  expect(artwork(one.film.projects.bridge!)).toEqual(artwork(p))
  const all = buildRetake(source, { color, shared: true })
  expect(all.deps.map((d) => d.shot)).toEqual(['Switch', 'Other'])
  expect(() =>
    buildRetake(
      { ...source, paint: { ...source.paint, from: 'red' } },
      { color },
    ),
  ).toThrow(/Stale paint/)
})
function sound(n: number) {
  const samples = n * 2000
  return toWav({
    left: new Float32Array(samples).fill(0.01),
    right: new Float32Array(samples).fill(-0.01),
    report: { samples, sampleRate: 48000 },
  }).toString('base64')
}
it('preserves local frames, caption offsets and PCM after the first locked conflict', () => {
  const { film, lines, takes } = bridge()
  delete film.audio
  const bank = lines[0]!.mouth!,
    mouth = Object.values(bank)
  for (const target of mouth)
    film.projects.bus!.motion.tracks.push({
      id: target,
      target,
      property: 'visible',
      keys: [{ time: 0, value: 0, ease: 'hold' }],
    })
  const captions = [
    { start: 0, end: 8, name: 'j', line: 'Wait' },
    { start: 30, end: 50, name: 'j', line: 'Hello' },
    { start: 66, end: 85, name: 'm', line: 'Yes' },
  ]
  const src: Source = {
    film,
    master: { wav: sound(128), terms: 'fixture' },
    dialogue: {
      takes,
      mouth,
      bank,
      shot: 'question',
      line: 1,
      start: 29,
      horn: 110,
      bed: sound(34),
      voice: sound(63),
      captions,
    },
  }
  const original = buildRetake(src, {}),
    short = buildRetake(src, { voice: 'short' })
  expect(clock(short.film, 'response').start).toBe(63)
  expect(() => buildRetake(src, { voice: 'long' })).toThrow(
    /63: cut to response. Need 49/,
  )
  const edit = { voice: 'long', ripple: true }
  const long = buildRetake(src, edit)
  expect(long.horn).toBe(159)
  expect(clock(long.film, 'response').start).toBe(112)
  expect(long.captions[2]!.start).toBe(115)
  expect(srt(long.captions)).toContain('00:00:04,792')
  expect(
    Buffer.from(original.wav.subarray(44 + 63 * 8000)).equals(
      Buffer.from(long.wav.subarray(44 + 112 * 8000)),
    ),
  ).toBe(true)
  const base = rebuild(original).cache
  expect(
    verifyCache(long, base, buildRetake(src, edit)).reused,
  ).toBeGreaterThan(0)
  const broken = { ...long, deps: [] }
  expect(() => verifyCache(broken, base, long)).toThrow(/Stale frame/)
})

it('shifts a source exposure on a trimmed shot and records the immediate parent range', () => {
  const film = control()
  const project = film.projects.bridge!
  project.motion.tracks.push({
    id: 'blink',
    target: 'reach',
    property: 'visible',
    keys: [
      { time: 0, value: 1, ease: 'hold' },
      { time: 469 / 24, value: 0, ease: 'hold' },
      { time: 477 / 24, value: 1, ease: 'hold' },
    ],
  })
  const source = {
    film,
    reaction: { shot: 'Switch', frame: 10, targets: ['reach'] },
  }
  const history = journal(source)
  const request = {
    version: 1,
    reason: 'Delay the blink',
    base: history.base,
    parent: current(history).parent,
    settings: { delay: 6 },
  }
  const first = accept(source, preview(source, history, request).journal)
  const result = verifyCache(
    first.take,
    rebuild(buildRetake(source, {})).cache,
    buildRetake(source, { delay: 6 }),
  )
  expect(result.changes).toEqual(
    Array.from({ length: 6 }, (_, i) => 'Switch/' + (10 + i)),
  )
  expect(result.rebuilt).toBe(13)
  const second = preview(source, first.journal, {
    ...request,
    parent: current(first.journal).parent,
    settings: { delay: 2 },
  })
  expect(second.receipt.changes[0]).toMatchObject({
    old: [16, 17],
    next: [12, 13],
  })
  const saved = reopen(source, accept(source, second.journal).journal)
  expect(current(undo(saved))).toEqual(current(first.journal))
  expect(() => buildRetake(source, { delay: 8 })).toThrow(/another key/)
  expect(() => buildRetake(source, { delay: -11 })).toThrow(/crosses cut/)
})
