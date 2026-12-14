// Only anonymous inputs and constraints are visible at this boundary.
import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { openReview, undoReview } from './run.mts'
import { parseFilm } from '../../src/film/core'
import assert from 'node:assert/strict'
const [inputs, out] = process.argv.slice(2)
if (!inputs || !out)
  throw Error('Supply the inputs directory and a new results directory')
await mkdir(out)
const started = performance.now()
const studio = await openReview()
try {
  const files = (await readdir(inputs))
    .filter((f) => f.endsWith('.json'))
    .sort()
  for (const [i, file] of files.entries()) {
    const { film, plan } = JSON.parse(
      await readFile(join(inputs, file), 'utf8'),
    )
    const dest = join(out, file.slice(0, -5))
    const report = await studio.run(film, plan, dest, 'first')
    if (report.repair.accepted) {
      const next = parseFilm(
        JSON.parse(await readFile(join(dest, 'repaired.film.json'), 'utf8')),
      )
      const undo = JSON.parse(await readFile(join(dest, 'undo.json'), 'utf8'))
      assert.deepEqual(undoReview(next, undo), parseFilm(film))
      await studio.run(next, plan, join(dest, 'rescan'))
    }
    if ((i + 1) % 10 === 0) console.log('Reviewed', i + 1, 'of', files.length)
  }
} finally {
  await studio.close()
}
await writeFile(
  join(out, 'resources.json'),
  JSON.stringify(
    {
      elapsedMs: performance.now() - started,
      nodePeakKiB: process.resourceUsage().maxRSS,
    },
    null,
    2,
  ),
  { flag: 'wx' },
)
