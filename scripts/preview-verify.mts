// Verify the on-disk PNGs as well as the film runner's report. Never update
// reference hashes here. A new rendering environment needs separate review.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { hash } from './preview-fixtures.mjs'

const dir = process.argv[2]
if (!dir) throw Error('Expected a completed Bell render directory')
const read = (file: string) => readFileSync(join(dir, file))
const reference = JSON.parse(
  readFileSync(
    new URL('../examples/preview/reference.json', import.meta.url),
    'utf8',
  ),
)
const manifest = JSON.parse(read('manifest.json').toString())
assert.equal(manifest.failure, undefined)
assert.equal(manifest.sourceSha256, reference.film)
assert.equal(
  manifest.chromium,
  reference.chromium,
  'Browser version differs from the pinned reference',
)
assert.equal(manifest.mp4Complete, true)
assert.equal(manifest.lossyComparison.ok, true)
assert.equal(manifest.deterministic, true)
assert.deepEqual(manifest.diagnostics, [])
assert.equal(manifest.frames.length, Object.keys(reference.frames).length)
const differences: number[] = []
for (const [index, frame] of manifest.frames.entries()) {
  assert.equal(frame.frame, index)
  const png = read('frame-' + String(index).padStart(6, '0') + '.png')
  const sum = hash(png)
  assert.equal(
    sum,
    frame.sha256,
    'File does not match manifest at frame ' + index,
  )
  if (sum !== reference.frames[index]) differences.push(index)
}
assert.deepEqual(
  differences,
  [],
  'Frames differ from the original film: ' + differences.join(','),
)
const checks = manifest.recheckedFrames
assert.equal(checks.length, 12)
for (const [i, check] of checks.entries()) {
  assert.equal(check.same, true)
  assert.ok(
    reference.frames[check.frame] && (!i || check.frame < checks[i - 1].frame),
  )
}
console.log(
  JSON.stringify({
    ok: true,
    frames: manifest.frames.length,
    rechecked: checks.length,
    psnrDb: manifest.lossyComparison.averageDb,
  }),
)
