import { mkdirSync, writeFileSync, renameSync } from 'node:fs'
import { join } from 'node:path'
import assert from 'node:assert/strict'
import {
  fingerprint,
  reviseDelivery,
  type Delivery,
} from '../../src/film/delivery/plan'
import {
  atomic,
  mixStems,
  repack,
  openPackage,
  restoreStem,
} from '../../src/film/delivery/package'
import { openRenderer } from './render.mts'
import { resume } from './resume.mts'
import { rehearsal } from './rehearsal.mts'

const out = process.argv[2]!,
  path = (name: string) => join(out, name)
mkdirSync(out)
const start = performance.now()
const source = path('original')
const d = rehearsal(source)
const audio = mixStems(source, d)!
assert.equal(d.length, 4320)
assert.equal(audio.report.samples, 8640000)
const cold = repack(source, path('rebuilt'))
assert.equal(cold.revision, d.revision)
const wav = d.manifest.stems[0]!.hash + '.wav'
renameSync(path('rebuilt/' + wav), path('missing.wav'))
assert.throws(() => openPackage(path('rebuilt')), /Missing package/)
restoreStem(path('rebuilt'), path('missing.wav'))
assert.equal(
  mixStems(path('rebuilt'), openPackage(path('rebuilt')))!.report.hash,
  audio.report.hash,
)

const runs: Record<string, unknown>[] = []
async function run(
  name: string,
  film: Delivery,
  cacheName: string,
  options: Parameters<typeof resume>[3] = {},
) {
  const renderer = await openRenderer(film)
  try {
    const result = await resume(film, path(cacheName), renderer, options)
    const record = {
      name,
      ...result.metrics,
      complete: result.complete,
      pngHash: result.complete
        ? fingerprint(result.index.frames.map((f) => f.hash))
        : null,
    }
    console.log(JSON.stringify(record))
    runs.push(record)
    return result
  } finally {
    await renderer.close()
  }
}
const clean = await run('clean', cold, 'clean')
if (!clean.complete) throw Error('Missing baseline')
const baseline = clean.index.frames.map((f) => f.hash)
for (const [i, options] of [
  { interrupt: 'capture' } as const,
  { stopAfter: 12 },
  { interrupt: 'joins' } as const,
].entries()) {
  const cache = 'restart-' + i
  const stopped = await run('pause-' + i, d, cache, options)
  assert.ok(!stopped.complete)
  const result = await run('resume-' + i, openPackage(source), cache)
  if (!result.complete) throw Error('Resume failed')
  assert.deepEqual(
    result.index.frames.map((f) => f.hash),
    baseline,
  )
  assert.equal(result.metrics.hits, stopped.metrics.completed)
}
const candidate = reviseDelivery(d, {
  revision: d.revision,
  scope: 'local',
  shot: 'shot5',
  target: 'sail',
  fill: '#3987bf',
})
const local = repack(source, path('local'), candidate.result)
const edited = await run('local', local, 'restart-2')
if (!edited.complete) throw Error('Edit failed')
assert.equal(edited.metrics.hits, d.chunks.length - candidate.rebuild.length)
const changed = edited.index.frames
  .filter((f, i) => f.hash !== baseline[i])
  .map((f) => f.frame)
assert.ok(changed.length && changed.every((f) => f >= 1434 && f < 1806))
const damaged = clean.index.frames[121]!
writeFileSync(path('clean/' + damaged.file), 'damaged')
const repair = await run('damaged PNG', cold, 'clean')
if (!repair.complete) throw Error('Recovery failed')
assert.deepEqual(
  repair.index.frames.map((f) => f.hash),
  baseline,
)
assert.equal(repair.metrics.hits, d.chunks.length - 1)
const report = {
  revision: d.revision,
  frames: d.length,
  shots: d.library.length,
  locations: d.manifest.scenes.length,
  stems: d.manifest.stems.length,
  audio: audio.report,
  width: d.film.width,
  height: d.film.height,
  environment: clean.index.environment,
  engine: clean.index.engine,
  joins: clean.index.joins,
  changed: changed.length,
  rebuild: candidate.rebuild,
  hostPeak: process.resourceUsage().maxRSS * 1024,
  elapsedMs: performance.now() - start,
  runs,
  secondMachine: 'Pending independent reopen',
}
atomic(path('report.json'), JSON.stringify(report, null, 2))
