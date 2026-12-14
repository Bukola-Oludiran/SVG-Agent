// Use the independently authored M35 film as the known answer. Never write into it.
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { cpus, platform, release } from 'node:os'
import { parseFilm, evaluateFilm, totalFrames } from '../../src/film/core'
import { sampleParticles } from '../../src/film/particles'
import { inspectSequence } from '../../src/film/continuity/inspect'
import { previewSequence } from '../../src/film/continuity/compile'
import { fingerprint } from '../../src/film/continuity/schema'
import { digest } from '../../src/project/exchange'
import { ProjectStore } from '../../src/project/store'

const [source, out, original, approved] = process.argv.slice(2)
if (!source || !out || Boolean(original) !== Boolean(approved))
  throw Error(
    'Expected corrected film, new directory and optional pair of historical frame directories',
  )
const t = performance.now()
const film = parseFilm(JSON.parse(readFileSync(source, 'utf8')))
const coldReadParseMs = performance.now() - t
const sequence = JSON.parse(
  readFileSync(
    new URL('../../examples/continuity/bell.sequence.json', import.meta.url),
    'utf8',
  ),
)
assert.equal(totalFrames(film), 1440)
assert.equal(film.shots.length, 6)
assert.equal(film.fps, 24)
const broken = { ...film, shots: structuredClone(film.shots) }
delete broken.shots[5]!.particles
const check = () => inspectSequence(film, sequence)
const before = inspectSequence(broken, sequence)
assert.deepEqual(
  before.findings.map((f) => [f.rule, f.cut, f.cause]),
  [['night-air', 1296, 'missing layer']],
)
assert.equal(check().findings.length, 0)
const warmRunsMs = Array.from({ length: 30 }, () => {
  const start = performance.now()
  check()
  return performance.now() - start
}).sort((a, b) => a - b)
mkdirSync(out)
const store = new ProjectStore(join(out, 'history'))
const { revision } = store.init(JSON.stringify(broken))
const repair = store.stageContinuity({
  revision,
  requestId: 'restore',
  sequence,
  edit: { operation: 'repair', rule: 'night-air' },
})
store.applyContinuity(repair.revision)
assert.deepEqual(store.export(), film)
assert.deepEqual(
  previewSequence(film, store.sequence(), {
    operation: 'repair',
    rule: 'night-air',
  }).impact.changed,
  [],
)
const edit = {
  operation: 'moveCut',
  outgoing: 'moonwake',
  incoming: 'echo',
  deltaFrames: 6,
}
const moved = store.stageContinuity({
  revision: repair.revision,
  requestId: 'plus-six',
  edit,
})
store.applyContinuity(moved.revision)
const candidate = store.export()
assert.ok('shots' in candidate)
assert.deepEqual(candidate.audio, film.audio)
assert.deepEqual(candidate.projects, film.projects)
assert.equal(totalFrames(candidate), 1440)
const echo = candidate.shots[5]!
assert.equal(echo.particles!.frameOffset, 270)
assert.equal(echo.durationFrames, 138)
assert.deepEqual(echo.particles!.fadeOut, [96, 137])
assert.deepEqual(moved.impact!.projected, [[1296, 1302]])
writeFileSync(join(out, 'retimed.json'), JSON.stringify(candidate))
writeFileSync(join(out, 'sequence.json'), JSON.stringify(store.sequence()))
assert.equal(store.move(moved.revision, 'undo').revision, repair.revision)
assert.deepEqual(store.export(), film)
assert.equal(store.move(repair.revision, 'undo').revision, revision)
assert.deepEqual(store.export(), broken)
const at = (f: number) => {
  const s = evaluateFilm(candidate, f),
    p = candidate.shots[s.shotIndex]!.particles
  return fingerprint([
    s,
    p && sampleParticles(p, candidate, s.camera, s.localFrame),
  ])
}
const sequential = Array.from({ length: 1440 }, (_, i) => at(i))
const shuffled = Array.from(
  { length: 100 },
  (_, i) => 1032 + ((i * 179 + 17) % 408),
)
const reverse = Array.from({ length: 12 }, (_, i) => 1307 - i)
for (const f of [...shuffled, ...reverse]) assert.equal(at(f), sequential[f])
const hashes = []
if (original && approved) {
  for (let i = 0; i < 1296; i++) {
    const file = 'frame-' + String(i).padStart(6, '0') + '.png'
    const a = digest(readFileSync(join(original, file)))
    assert.equal(a, digest(readFileSync(join(approved, file))), file)
    hashes.push(a)
  }
  writeFileSync(join(out, 'protected.json'), JSON.stringify(hashes))
}
const summary = {
  host: [cpus()[0]?.model, platform(), release(), process.version],
  coldReadParseMs,
  warmRunsMs,
  p95: warmRunsMs[28],
  shuffled: shuffled.length,
  reverse: reverse.length,
  protected: hashes.length,
  original: revision,
  repair,
  moved,
  undo: store.inspect().revision,
  before,
  after: check(),
}
writeFileSync(join(out, 'benchmark.json'), JSON.stringify(summary, null, 2))
console.log(
  JSON.stringify({
    out,
    p95: summary.p95,
    protected: hashes.length,
    undo: summary.undo,
  }),
)
