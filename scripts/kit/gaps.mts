import { readFileSync, writeFileSync } from 'node:fs'
import { adaptClip, collectionSchema } from './motion'
import { gaps, repaired } from './repair'
import { digest } from '../../src/project/exchange'
import { retargetAction } from '../../src/characters/actions'
import { importData } from '../../src/project/schema'
import type { Point } from '../../src/motion/spaces'

const [file, out] = process.argv.slice(2)
if (!file || !out)
  throw Error('Usage: npm run kit:gaps -- EXTRACTED.json NEW-REPORT.json')
const raw = readFileSync(file, 'utf8')
const entries = collectionSchema.parse(JSON.parse(raw)).map(adaptClip)
const read = (f: string) => readFileSync('examples/' + f, 'utf8')
const rigs = ['robot', 'fox'].map((name) => {
  const rest = importData(
    read(name === 'robot' ? 'pickup/cafe.svg' : 'repertoire/fox.svg'),
  )
  if (!('motion' in rest)) throw Error('Expected a rest drawing')
  return { rest, profile: JSON.parse(read('repertoire/' + name + '.json')) }
})
const lengths = [3, 7, 15, 31]
const rows: {
  id: string
  kind: string
  start: number
  length: number
  middle: number
  before: number
  after: number
  common: { one: number; three: number } | null
  failure: boolean
}[] = []
for (const e of entries) {
  const { active, reference } = e.clip
  for (const length of lengths) {
    // One central window per eligible clip and length. Guard the endpoints
    // and the filter neighborhood. Never score naturally missing frames.
    const starts: number[] = []
    for (let f = active.start + 4; f + length <= active.end - 4; f++) {
      if (!e.occlusions.some((g) => g.start < f + length + 4 && g.end > f - 4))
        starts.push(f)
    }
    if (!starts.length) continue
    const start = starts[Math.floor(starts.length / 2)]!
    const middle = start + Math.floor(length / 2)
    const copy = structuredClone(e.clip)
    for (let f = start; f < start + length; f++)
      copy.reference.samples[f]!.wrist = null
    const masked = adaptClip(copy)
    const a = e.recipe.keys[middle]!.offset,
      b = masked.recipe.keys[middle]!.offset
    const delta: Point = [a[0] - b[0], a[1] - b[1]]
    const repairedRecipe = repaired(masked, [{ frame: middle, delta }])
    const quarter = Math.floor(length / 4)
    const extra = [start + quarter, start + length - quarter - 1]
    const more =
      length < 7
        ? null
        : repaired(
            masked,
            [middle, ...extra].map((frame) => {
              const p = e.recipe.keys[frame]!.offset,
                q = masked.recipe.keys[frame]!.offset
              return { frame, delta: [p[0] - q[0], p[1] - q[1]] }
            }),
          )
    const error = (recipe: typeof e.recipe, common = false) => {
      let sum = 0
      for (let f = start; f < start + length; f++) {
        if (f === middle || (common && extra.includes(f))) continue
        const x = e.recipe.keys[f]!.offset,
          y = recipe.keys[f]!.offset
        sum += (x[0] - y[0]) ** 2 + (x[1] - y[1]) ** 2
      }
      return Math.sqrt(sum / (length - (common ? 3 : 1)))
    }
    const failure = rigs.some((rig) => {
      try {
        return [repairedRecipe, more].some(
          (r) =>
            r &&
            retargetAction(rig.rest, rig.profile, r).report.maxError > 1e-5,
        )
      } catch {
        return true
      }
    })
    rows.push({
      id: reference.id,
      kind: e.clip.kind,
      start,
      length,
      middle,
      before: error(masked.recipe),
      after: error(repairedRecipe),
      common: more
        ? { one: error(repairedRecipe, true), three: error(more, true) }
        : null,
      failure,
    })
  }
}
const summary = lengths.map((length) => {
  const r = rows.filter((row) => row.length === length)
  const rms = (k: 'before' | 'after') =>
    r.length
      ? Math.sqrt(r.reduce((n, row) => n + row[k] ** 2, 0) / r.length)
      : null
  const extra = (k: 'one' | 'three') =>
    length >= 7 && r.length
      ? Math.sqrt(r.reduce((n, row) => n + row.common![k] ** 2, 0) / r.length)
      : null
  return {
    length,
    commonOne: extra('one'),
    commonThree: extra('three'),
    windows: r.length,
    scoredFrames: r.length * (length - 1),
    before: rms('before'),
    after: rms('after'),
    improved: r.filter((x) => x.after < x.before - 1e-10).length,
    worse: r.filter((x) => x.after > x.before + 1e-10).length,
    unchanged: r.filter((x) => Math.abs(x.after - x.before) <= 1e-10).length,
    failed: r.filter((x) => x.failure).length,
  }
})
const coverage = entries.map((e) => ({
  id: e.recipe.id,
  reviewNeeded: e.reviewNeeded,
  editable: gaps(e),
}))
const report = {
  version: 1,
  sha256: digest(raw),
  metric:
    'Wrist RMSE in arm lengths on withheld adapted targets excluding the supplied midpoint',
  assumption:
    'One exact midpoint per simulated gap. Common comparisons for 7+ frames also exclude two exact side pins from both scores. No real gaps or human edits scored.',
  summary,
  coverage,
  rows,
}
writeFileSync(out, JSON.stringify(report, null, 2), { flag: 'wx' })
console.table(summary)
if (rows.some((x) => x.failure) || !rows.length) process.exitCode = 1
