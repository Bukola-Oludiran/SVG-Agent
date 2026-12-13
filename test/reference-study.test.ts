import { it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import {
  hash,
  packetSchema,
  pair,
  score,
  type Packet,
} from '../scripts/reference-study/evaluate'
import { importData } from '../src/project/schema'
import { importReference } from '../src/characters/reference'
import wave from '../examples/reference/wave.json'
import fox from '../examples/repertoire/fox.json'

const grip = {
  kind: 'grip',
  start: 2,
  end: 9,
  checked: 13,
  worstFrame: 3,
  maxGapDocumentPx: 0.2,
  ok: true,
}
function sample() {
  const cases = ['first', 'second'].map((id) => ({
    id,
    reference: 'take',
    settings: 'settings',
  }))
  return packetSchema.parse({
    protocol: {
      version: 1,
      study: 'checks',
      independent: true,
      minReviewers: 2,
      cases,
    },
    inputs: { 'take.json': hash(wave) },
    results: cases.map(({ id }, i) => ({
      id,
      first: i ? 'imported' : 'keyed',
      frames: 12,
      fps: 24,
      media: hash(id),
      method: 'manual',
      keyed: grip,
      imported: grip,
    })),
  })
}
function evidence(p: Packet) {
  const timing = {
    type: 'timing',
    protocol: hash(p.protocol),
    rows: p.results.map(({ id }, i) => ({
      id,
      keyed: { preparation: 30, cleanup: 90, review: 10 },
      imported: { preparation: 110, cleanup: i ? 20 : 40, review: 10 },
    })),
  }
  const vote = (reviewer: string, choices: string[]) => ({
    type: 'ballot',
    packet: hash(p),
    reviewer,
    rows: p.results.map(({ id }, i) => ({ id, choice: choices[i] })),
  })
  return {
    timing,
    first: vote('R1', ['second', 'first']),
    second: vote('R2', ['tie', 'tie']),
    worse: vote('R3', ['first', 'second']),
  }
}

it('decodes concealed order and distinguishes cleanup from total labor', () => {
  const p = sample(),
    { timing, first, second } = evidence(p)
  const result = score(p, [timing, second, first])
  expect(result.status).toBe('eligible-for-human-review')
  expect(result.medianPairedCleanupSavedSeconds).toBe(60)
  expect(result.medianPairedTotalSavedSeconds).toBe(-20)
  expect(result.warnings).toContain('No median total labor saving')
  for (const row of result.rows)
    expect(row.votes).toEqual({ keyed: 0, imported: 1, tie: 1 })
})

it('keeps synthetic and incomplete trials open even with favorable votes', () => {
  const p = sample()
  expect(score(p, []).missing).toHaveLength(2)
  expect(score(p, []).medianPairedCleanupSavedSeconds).toBeNull()
  p.results[0]!.method = 'synthetic'
  const { timing, first, second } = evidence(p)
  expect(score(p, [first, timing, second]).status).toBe('incomplete')
  p.results[0]!.method = 'manual'
  p.protocol.independent = false
  const all = evidence(p)
  expect(score(p, [all.first, all.second, all.timing]).status).toBe(
    'incomplete',
  )
})

it('holds a trial for failed contacts, no cleanup savings or worse preference', () => {
  const p = sample()
  p.results[0]!.imported = {
    ...p.results[0]!.imported!,
    maxGapDocumentPx: 2,
    ok: false,
  }
  const { timing, second, worse } = evidence(p)
  for (const row of timing.rows) row.imported.cleanup = 90
  const result = score(p, [timing, second, worse])
  expect(result.status).toBe('hold')
  expect(result.issues).toHaveLength(3)
})

it('rejects replayed votes, foreign records, missing rows and invalid times', () => {
  const p = sample(),
    { timing, first } = evidence(p)
  expect(() => score(p, [first, first])).toThrow(/duplicate reviewer/)
  expect(() => score(p, [timing, timing])).toThrow(/duplicate timing/)
  expect(() => score(p, [{ ...first, packet: hash('other') }])).toThrow(
    /Wrong packet/,
  )
  expect(() => score(p, [{ ...timing, protocol: hash('other') }])).toThrow(
    /Wrong protocol/,
  )
  expect(() => score(p, [{ ...first, rows: first.rows.slice(1) }])).toThrow(
    /one row/,
  )
  expect(() =>
    score(p, [{ ...first, rows: first.rows.slice().reverse() }]),
  ).toThrow(/one row/)
  timing.rows[0]!.keyed.cleanup = -1
  expect(() => score(p, [timing])).toThrow()
})

it('rejects inconsistent coverage, omitted cases and unmeasured contact trials', () => {
  const p = sample()
  p.results[0]!.keyed!.checked = 1
  expect(() => score(p, [])).toThrow()
  for (const r of p.results) r.keyed = r.imported = null
  expect(score(p, []).missing).toContain('A grip comparison')
  p.results.pop()
  expect(() => score(p, [])).toThrow(/Missing or reordered/)
})

it('holds the comparison clock and arm fixed while allowing target corrections', () => {
  const rest = importData(readFileSync('examples/repertoire/fox.svg', 'utf8'))
  if (!('motion' in rest)) throw Error()
  const { action } = importReference(rest, fox, wave)
  const corrected = structuredClone(action)
  corrected.keys[2]!.point[0] += 3
  const files: Record<string, unknown> = {
    'fox.rest.project': rest,
    'fox.character': fox,
    'fox.keyed.action': action,
    'fox.action': corrected,
    take: wave,
    settings: {},
  }
  const run = () =>
    pair((name) => files[name], {
      id: 'fox',
      reference: 'take',
      settings: 'settings',
    })
  expect(run().imported.report.canBake).toBe(true)
  corrected.fps = 12
  expect(run).toThrow(/clock/)
  corrected.fps = 24
  corrected.chain.tip[0] += 1
  expect(run).toThrow(/arm/)
})
