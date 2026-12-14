import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { execFileSync } from 'node:child_process'
import { cameraArt, changeFlight } from './camera-art.mts'
import { cameraSchema, cameraTargets } from '../src/film/camera'
import { directCamera } from '../src/film/revisions'
import { measure } from './camera-measure.mts'
import { saveDirector, type Pass } from './camera/pass.mts'
import assert from 'node:assert/strict'
const [source, out] = process.argv.slice(2)
if (!source || !out)
  throw Error('Supply The Wandering Bell film and a new directory')
mkdirSync(out)
const url = (s: string) => fileURLToPath(new URL(s, import.meta.url))
const read = (s: string) => JSON.parse(readFileSync(s, 'utf8'))
const save = (name: string, value: unknown) =>
  writeFileSync(join(out, name + '.json'), JSON.stringify(value))
execFileSync(process.execPath, [
  '--import',
  'tsx',
  url('depth-study.mts'),
  source,
  join(out, 'plates'),
  '--full',
])
const original = cameraArt(read(join(out, 'plates/film.project.json')))
const changed = changeFlight(original)
const plans = ['reveal', 'track'].map((name) =>
  cameraSchema.parse(read(url('../examples/camera/' + name + '.json'))),
)
const targets = [...new Set(plans.flatMap(cameraTargets))]
const frames = await measure(original, 'passage', targets)
const revised = await measure(changed, 'passage', targets)
save('source', original)
const passes: Pass[] = []
for (const [i, plan] of plans.entries()) {
  const key = i ? 'track' : 'reveal'
  const before = directCamera(original, plan, frames)
  const baseline = structuredClone(changed)
  const first = before.film.shots[0]!.camera
  baseline.shots[0]!.camera = first
  const locked = { ...plan, locks: [{ start: 0, end: 143 }] }
  const after = directCamera(baseline, locked, revised)
  const second = after.film.shots[0]!.camera
  assert.deepEqual(first.slice(0, 144), second.slice(0, 144))
  const changedKeys = first.filter(
    (k, i) => JSON.stringify(k) !== JSON.stringify(second[i]),
  ).length
  assert.ok(changedKeys > 0)
  save(key + '.changed-source', baseline)
  for (const [suffix, result] of [
    ['', before],
    ['-after', after],
  ] as const) {
    assert.deepEqual(result.report.issues, [])
    save(key + suffix + '.film', result.film)
    save(key + suffix + '.camera', result.plan)
    save(key + suffix + '.report', result.report)
  }
  console.log({ key, changedKeys, locked: after.report.preserved })
  const name = i ? 'Wide tracking' : 'Close reveal'
  passes.push(
    { name, source: original, plan, frames },
    {
      name: name + ' · new path',
      source: baseline,
      plan: locked,
      frames: revised,
    },
  )
}
await saveDirector(out, passes)
