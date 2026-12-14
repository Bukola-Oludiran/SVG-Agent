// Run separately, only after every report has been written.
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'
import { digest } from '../../src/project/exchange'
import { writeViewer } from './view.mts'
import { reviewSchema } from '../../src/film/review'
import { parseFilm } from '../../src/film/core'
import { undoReview, type openReview } from './run.mts'
type Report = Awaited<ReturnType<Awaited<ReturnType<typeof openReview>>['run']>>
const [root, out] = process.argv.slice(2)
if (!root || !out) throw Error('Supply the trial and results directories')
const read = (p: string) => JSON.parse(readFileSync(p, 'utf8'))
const frozen = read(join(root, 'private/freeze.json'))
for (const [file, hash] of Object.entries(frozen.sources))
  assert.equal(
    digest(
      readFileSync(fileURLToPath(new URL('../../' + file, import.meta.url))),
    ),
    hash,
  )
const key = join(root, 'private/key.json')
assert.equal(digest(readFileSync(key)), frozen.keyHash)
const truth: {
  id: string
  inputHash: string
  kind: string
  faulty: boolean
  target: string
  frame: number
}[] = read(key)
assert.equal(new Set(truth.map((t) => t.id)).size, 80)
const cases = truth.map((t) => {
  const path = join(root, 'inputs', t.id + '.json')
  assert.equal(digest(readFileSync(path)), t.inputHash)
  const dir = join(out, t.id)
  const { film, plan } = read(path)
  const report: Report = read(join(dir, 'report.json'))
  assert.deepEqual(read(join(dir, 'plan.json')), reviewSchema.parse(plan))
  const findings = report.findings
  assert.equal(report.original, digest(JSON.stringify(parseFilm(film))))
  assert.equal(report.checkedFrames, film.shots[0].durationFrames)
  for (const f of findings) assert.ok(existsSync(join(dir, f.image)))
  const match = findings.find(
    (f) =>
      f.kind === t.kind &&
      f.targets[0] === t.target &&
      f.range[0] <= t.frame &&
      f.range[1] > t.frame,
  )
  const found = t.faulty && !!match
  const flagged = !t.faulty && findings.length > 0
  const { attempts, accepted, selected } = report.repair
  assert.ok(attempts.length <= 2)
  if (accepted) {
    assert.ok(found && selected === match?.id)
    const last = attempts.at(-1)!
    assert.ok(
      last.accepted &&
        last.undo &&
        last.changedPixels > 0 &&
        last.protectedChanges === 0 &&
        last.measured <= match!.threshold + 1e-6,
    )
    for (const f of plan.lockedFrames)
      assert.ok(
        last.comparisons.some(
          (c) => c.frame === f && c.locked && c.before === c.after,
        ),
      )
    assert.deepEqual(
      undoReview(
        parseFilm(read(join(dir, 'repaired.film.json'))),
        read(join(dir, 'undo.json')),
      ),
      parseFilm(film),
    )
    const rescan: Report = read(join(dir, 'rescan/report.json'))
    assert.equal(
      rescan.original,
      digest(JSON.stringify(parseFilm(read(join(dir, 'repaired.film.json'))))),
    )
    assert.equal(rescan.checkedFrames, report.checkedFrames)
    assert.equal(rescan.findings.length, 0)
  } else assert.ok(!existsSync(join(dir, 'repaired.film.json')))
  return {
    ...t,
    found,
    flagged,
    accepted,
    attempts: attempts.length,
    findings: findings.length,
    reason: attempts.at(-1)?.reasons.join(', ') ?? match?.proposal.reason,
  }
})
function stats(rows: typeof cases) {
  const faults = rows.filter((c) => c.faulty).length
  const found = rows.filter((c) => c.found).length
  const repairs = rows.filter((c) => c.accepted).length
  return {
    faults,
    found,
    controls: rows.length - faults,
    falseAlarms: rows.filter((c) => c.flagged).length,
    attempted: rows.filter((c) => c.attempts > 0).length,
    repairs,
    coverage: repairs / faults,
  }
}
const categories = Object.fromEntries(
  ['separation', 'clipping', 'timing', 'attachment'].map((kind) => [
    kind,
    stats(cases.filter((c) => c.kind === kind)),
  ]),
)
for (const row of Object.values(categories))
  assert.ok(row.faults === 10 && row.controls === 10)
const all = stats(cases)
const passed = all.found >= 36 && all.falseAlarms <= 4 && all.repairs > 0
const summary = {
  passed,
  all,
  categories,
  keyHash: frozen.keyHash,
  scope:
    'Synthetic variations of one articulated SVG scene. Human review pending.',
}
writeFileSync(
  join(out, 'score.json'),
  JSON.stringify({ ...summary, cases }, null, 2),
  { flag: 'wx' },
)
await writeViewer(out, true)
console.log(JSON.stringify(summary))
if (!passed) process.exitCode = 1
