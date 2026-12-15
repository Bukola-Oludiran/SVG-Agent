import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { resolve, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { portraitTrial, rankPortraits } from '../src/illustration/portrait-trial'
import { compareReview } from '../src/illustration/benchmark'
import { benchmarkCommand } from '../src/tools/illustration-benchmark'

const [path] = process.argv.slice(2)
if (!path) throw Error('Use portrait-trial.mts WORK containing the two rendered SVG files')
const work = resolve(path)
const examples = fileURLToPath(new URL('../examples/illustration/', import.meta.url))
const base = join(examples, 'benchmark'),
  fixture = join(examples, 'phase-6/portrait')
const read = (name: string) => readFileSync(name, 'utf8')
const input = (name: string) => JSON.parse(read(join(fixture, name + '.json')))
const lock = input('lock')
for (const [name, digest] of Object.entries(lock.hashes)) {
  if (
    createHash('sha256')
      .update(read(join(name === 'brief.md' ? fixture : base, name)))
      .digest('hex') !== digest
  )
    throw Error('Frozen input changed: ' + name)
}
const files = [join(work, 'm72.svg'), join(work, 'phase6.svg')]
const solar = join(base, 'Solar-Tide.svg')
const fixed = JSON.parse(read(join(base, 'portrait.json')))
const trial = portraitTrial(fixed, input('boxes'), lock.order, read(solar), read(files[0]!), read(files[1]!))
const ranking = rankPortraits(trial.anonymous, input('ranking'))
const { plan, reference, candidate } = trial.comparison
const assessment = compareReview(plan, reference, candidate, input('assessment'))
const directory = join(work, 'review')
mkdirSync(directory)
const save = (name: string, value: unknown) => {
  const path = join(directory, name + '.json')
  writeFileSync(path, JSON.stringify(value, null, 2) + '\n', { flag: 'wx' })
  return path
}
const [a, b] = lock.order ? [files[1]!, files[0]!] : [files[0]!, files[1]!]
benchmarkCommand(['benchmark', a, b], {
  plan: save('pair', trial.anonymous.plan),
  out: join(directory, 'anonymous'),
})
benchmarkCommand(['benchmark', solar, files[1]!], {
  plan: save('solar', plan),
  out: join(directory, 'solar'),
  review: join(fixture, 'assessment.json'),
})
save('reveal', { labels: trial.reveal, ...ranking, status: assessment.status, independentArtist: null })
