/** Measure ranked matches locally. Usage from the project root:
 * node --import tsx examples/construction/training/methods/measure.mts train ./work/methods
 * Run "test" in place of "train" only after freezing and installing the policy.
 */
import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'
import { lessons, searchLessons } from '../../../../src/construction/lessons.ts'
import { vocabulary } from '../../../../src/construction/vocabulary.ts'
import { rankMethods } from '../../../../src/construction/retrieval.ts'
import {
  originalSearch,
  trainedSearch,
  type SearchPolicy,
} from '../../../../src/construction/search-policy.ts'
const folder = fileURLToPath(new URL('.', import.meta.url))
const sha = (file: string) => createHash('sha256').update(readFileSync(file)).digest('hex')
const dir = resolve(process.argv[3]!)
mkdirSync(dir, { recursive: true })
const save = (name: string, obj: unknown) =>
  writeFileSync(join(dir, name + '.json'), JSON.stringify(obj) + '\n')
const read = (name: string) => JSON.parse(readFileSync(join(dir, name + '.json'), 'utf8'))
const ids = new Set(lessons.map((l) => l.id))
for (const id of Object.keys(vocabulary)) assert.ok(ids.has(id), id)
const seen = new Set<string>()
function parse(part: string) {
  return readFileSync(join(folder, part + '.tsv'), 'utf8')
    .trimEnd()
    .split(/\r?\n/)
    .filter((t) => t && !t.startsWith('#'))
    .map((line, i) => {
      const [labels, q, other] = line.split('\t')
      assert.ok(q && labels && !other)
      const accepted = labels.split(',')
      for (const id of accepted) assert.ok(ids.has(id), id)
      const key = q.toLowerCase().replace(/\W+/g, '')
      assert.ok(!seen.has(key), 'Duplicate prompt')
      seen.add(key)
      return { id: part + '-' + (i + 1), q, accepted }
    })
}
const rules = {
  terminology: { basic: 'Use the core index.', studio: 'Normalize common forms and studio terms.' },
  hints: {
    none: 'Use only the lesson and study text.',
    soft: 'Add everyday descriptions at a lower weight.',
    full: 'Give everyday descriptions the weight of a title.',
  },
  focus: {
    names: 'Prefer the name of the lesson.',
    tags: 'Prioritize subject tags.',
    procedures: 'Include more matches in steps and corrections.',
  },
  spans: {
    off: 'Use individual words.',
    pairs: 'Reward adjacent word pairs.',
    phrases: 'Give adjacent pairs a strong bonus.',
  },
  coverage: {
    normal: 'Reward the fraction of terms that matched.',
    strong: 'Prioritize the number of terms matched.',
    equal: 'Add up the evidence without a coverage bonus.',
  },
}
type Row = ReturnType<typeof parse>[number]
const order = Object.keys(originalSearch) as (keyof SearchPolicy)[]
const key = (policy: SearchPolicy) => order.map((k) => policy[k]).join('/')
const top = (row: Row, policy: SearchPolicy) => rankMethods(row.q, 5, policy).map((l) => l.id)
const rank = (row: Row, ids: string[]) => ids.findIndex((id) => row.accepted.includes(id)) + 1
const hashes = Object.fromEntries(
  [
    'train.tsv',
    'validation.tsv',
    'reserved.tsv',
    'measure.mts',
    'optimize.py',
    ...['vocabulary', 'retrieval', 'lessons', 'studies', 'curriculum'].map(
      (s) => '../../../../src/construction/' + s + '.ts',
    ),
  ].map((p) => [p, sha(join(folder, p))]),
)
const train = parse('train'),
  validation = parse('validation')
if (process.argv[2] === 'train') {
  save('rules', { order, originalSearch, rules, hashes })
  const collect = (rows: Row[]) => rows.map((row) => ({ ...row, ranks: {} as Record<string, number> }))
  const a = collect(train),
    b = collect(validation)
  function addOptions(index: number, cfg: SearchPolicy) {
    const k = order[index]
    if (k) {
      for (const choice of Object.keys(rules[k])) addOptions(index + 1, { ...cfg, [k]: choice })
      return
    }
    for (const row of [...a, ...b]) {
      const results = top(row, cfg)
      row.ranks[key(cfg)] = rank(row, results)
    }
  }
  addOptions(0, originalSearch)
  save('train', a)
  save('validation', b)
  console.log('Choices', Object.keys(a[0]!.ranks).length, 'Train', a.length, 'Validation', b.length)
} else if (process.argv[2] === 'test') {
  const frozen = read('freeze')
  assert.deepEqual(hashes, frozen.sources)
  for (const [f, digest] of Object.entries(frozen.files)) assert.equal(sha(join(dir, f)), digest)
  assert.deepEqual(frozen.policy, trainedSearch)
  function measure(rows: Row[]) {
    const records = rows.map((row) => {
      const seed = top(row, originalSearch),
        selected = searchLessons(row.q, 5, 'foundations').map((l) => l.id)
      assert.deepEqual(top(row, trainedSearch), selected)
      return { ...row, seed, selected, a: rank(row, seed), b: rank(row, selected) }
    })
    const hit = (k: number) => k > 0 && k <= 3
    const stats = (k: 'a' | 'b') => ({
      first: records.filter((r) => r[k] === 1).length,
      top3: records.filter((r) => hit(r[k])).length,
      top5: records.filter((r) => r[k]).length,
      reciprocalRankAt5: records.reduce((s, r) => s + (r[k] ? 1 / r[k] : 0), 0) / records.length,
    })
    return {
      n: rows.length,
      before: stats('a'),
      after: stats('b'),
      gained: records.filter((r) => !hit(r.a) && hit(r.b)).length,
      lost: records.filter((r) => hit(r.a) && !hit(r.b)).length,
      records,
    }
  }
  const splits = {
    train: measure(train),
    validation: measure(validation),
    reserved: measure(parse('reserved')),
  }
  save('results', { policy: trainedSearch, splits })
  for (const [name, { records, ...result }] of Object.entries(splits)) {
    console.log(name, result)
    if (name === 'reserved')
      for (const r of records.filter((r) => !r.b || r.b > 3)) console.log('Miss', r.q, r.selected)
  }
} else throw Error('Use train or test')
