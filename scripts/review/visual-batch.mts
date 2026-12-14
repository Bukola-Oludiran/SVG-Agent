import { readFileSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { fingerprint } from '../../src/film/continuity/schema'
import { limits } from '../../src/film/visual-review'
import { read, save, openVisual } from './visual.mjs'
const [dir, out, count = '1'] = process.argv.slice(2)
if (!dir || !out || !['1', '2', '3', '4'].includes(count))
  throw Error(
    'Supply a sealed fixture directory, new output directory and worker count (1–4)',
  )
const index = read(join(dir, 'index.json'))
const cases: { id: string; hash: string }[] = index.cases
if (
  cases.length !== 120 ||
  new Set(cases.map((x) => x.id)).size !== 120 ||
  cases.some((x) => !/^[a-f0-9]{20}$/.test(x.id))
)
  throw Error('Expected 120 unique challenges')
mkdirSync(out)
const root = out,
  input = dir
const files = [
  'src/film/review.ts',
  'src/film/visual-review.ts',
  'src/film/visual-browser.ts',
  'scripts/review/visual.mts',
  'scripts/review/visual-batch.mts',
  'scripts/review/visual-fixtures.mts',
  'scripts/review/visual-score.mts',
  'scripts/review/run.mts',
  'package-lock.json',
]
const hash = () =>
  Object.fromEntries(
    files.map((file) => [
      file,
      createHash('sha256').update(readFileSync(file)).digest('hex'),
    ]),
  )
const sources = hash()
const revision = () => {
  try {
    return execFileSync('git', ['rev-parse', 'HEAD'], {
      encoding: 'utf8',
      stdio: 'pipe',
    }).trim()
  } catch {
    return 'source archive'
  }
}
const freeze = {
  run: index.run,
  base: process.env.SOURCE_REVISION ?? revision(),
  sources,
  limits,
  index: fingerprint(index),
  os: process.platform,
  arch: process.arch,
  node: process.version,
  workers: Number(count),
  started: new Date().toISOString(),
  protocol: {
    eligible:
      'Only declared missing continuous weather with an exact M36 source',
    requiredDetections: 54,
    maxFalseAlarms: 3,
    primary:
      'A finding must identify the injected rule. A clean clip with any noncreative finding is a false alarm.',
  },
}
save(join(out, 'freeze.json'), freeze)
let next = 0
async function worker() {
  const studio = await openVisual()
  try {
    while (next < cases.length) {
      const { id, hash } = cases[next++]!
      const item = read(join(input, id + '.json'))
      if (fingerprint(item) !== hash) throw Error('Changed case ' + id)
      const result = await studio.run(item.film, item.plan, join(root, id))
      if (next % 10 === 0)
        console.log('Processed', next - 1, 'of', cases.length)
      if (!result.renderer) throw Error('Missing render')
    }
  } finally {
    await studio.close()
  }
}
await Promise.all(Array.from({ length: Number(count) }, worker))
if (fingerprint(hash()) !== fingerprint(sources))
  throw Error('Review code changed during run')
const reports = cases.map(({ id }) => ({
  id,
  hash: fingerprint(read(join(out, id, 'review.json'))),
}))
save(join(out, 'complete.json'), {
  run: index.run,
  freeze: fingerprint(freeze),
  reports,
  finished: new Date().toISOString(),
})
