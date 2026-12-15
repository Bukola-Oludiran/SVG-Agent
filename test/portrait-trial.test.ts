import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { expect, test } from 'vitest'
import { portraitTrial, rankPortraits } from '../src/illustration/portrait-trial'
import { compareReview, benchmarkPlan } from '../src/illustration/benchmark'
import { buildShot } from '../scripts/shot-handoff.mts'
import { compileMotion } from '../src/motion/core'

const root = 'examples/illustration/',
  folder = root + 'phase-6/portrait/',
  base = root + 'benchmark/'
const read = (n: string) => readFileSync(n, 'utf8')
const input = (n: string) => JSON.parse(read(folder + n + '.json'))
const fixed = benchmarkPlan.parse(JSON.parse(read(base + 'portrait.json')))
const trial = (order = 0) => portraitTrial(fixed, input('boxes'), order, 'sun', 'ink', 'nib')
test('the brief, original questions, SVGs and Nova verdict are frozen', () => {
  const lock = input('lock')
  expect(Object.keys(lock.hashes).sort()).toEqual([
    'Nova.svg',
    'Solar-Tide.svg',
    'brief.md',
    'portrait.json',
    'review.json',
  ])
  for (const [name, hash] of Object.entries(lock.hashes))
    expect(
      createHash('sha256')
        .update(read((name === 'brief.md' ? folder : base) + name))
        .digest('hex'),
    ).toBe(hash)
  expect(
    compareReview(
      fixed,
      read(base + 'Solar-Tide.svg'),
      read(base + 'Nova.svg'),
      JSON.parse(read(base + 'review.json')),
    ).revise,
  ).toHaveLength(7)
})
test('maps the same new boxes in both orders and keeps all reference boxes and questions', () => {
  const a = trial(),
    b = trial(1)
  expect(a.anonymous.reference).toBe(b.anonymous.candidate)
  expect(a.anonymous.candidate).toBe(b.anonymous.reference)
  expect(a.reveal).toEqual([...b.reveal].reverse())
  expect(a.comparison).toEqual(b.comparison)
  for (const [i, c] of fixed.criteria.entries()) {
    const candidate = input('boxes')[i]
    expect(a.comparison.plan.criteria[i]).toEqual({ ...c, candidate })
    expect(a.anonymous.plan.criteria[i]).toEqual({ ...c, reference: candidate, candidate })
  }
  expect(() => trial(2)).toThrow()
  expect(() => portraitTrial(fixed, [], 0, 's', 'a', 'b')).toThrow()
})
test('rankings need evidence and expire with either image, crop, or display order', () => {
  const t = trial(),
    p = t.anonymous
  const ranking = { ...input('ranking'), pair: compareReview(p.plan, p.reference, p.candidate).review.pair }
  expect(rankPortraits(p, ranking).totals).toEqual({ A: 1, B: 1, tie: 6 })
  for (const changed of [
    trial(1).anonymous,
    { ...p, reference: 'edited' },
    { ...p, candidate: 'edited' },
    { ...p, plan: t.comparison.plan },
  ])
    expect(() => rankPortraits(changed, ranking)).toThrow(/Stale/)
  expect(() => rankPortraits(p, { ...ranking, decisions: ranking.decisions.slice(1) })).toThrow()
  expect(() => rankPortraits(p, { ...ranking, decisions: [...ranking.decisions].reverse() })).toThrow()
  ranking.decisions[2].evidence = ' '
  expect(() => rankPortraits(p, ranking)).toThrow()
})
test('both eyes swap together with a full closure and a seamless return to rest', () => {
  const motion = input('motion'),
    sheet = input('exposures')
  const targets = new Set<string>(motion.tracks.map((t: { target: string }) => t.target))
  const groups = Array.from(targets, (id) => '<g id="' + id + '"/>').join('')
  const lids = sheet.layers
    .map(
      (l: { id: string; drawings: string[] }) =>
        '<g id="' + l.id + '">' + l.drawings.map((id) => '<g id="' + id + '"/>').join('') + '</g>',
    )
    .join('')
  const film = buildShot(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 1000">' + groups + lids + '</svg>',
    motion,
    input('shot'),
    sheet,
  )
  const clock = compileMotion(film.projects.study!.motion)
  for (let i = 0; i < 96; i++) {
    const pose = i === 17 || i === 20 ? 'half' : i === 18 || i === 19 ? 'closed' : 'open'
    const active = clock.sample(i / 24).filter((s) => s.property === 'visible' && s.value === 1)
    expect(active.map((p) => p.target).sort()).toEqual(['far-' + pose, 'near-' + pose])
  }
  expect(clock.sample(4)).toEqual(clock.sample(0))
})
