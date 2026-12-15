import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { inspectDrawings, bakeDrawings } from '../src/characters/drawing-interval'
const [source, out] = process.argv.slice(2)
if (!source || !out)
  throw Error('Usage: node --import tsx scripts/drawing-bake.mts INPUT.drawings.json NEW_DIRECTORY')
const review = inspectDrawings(JSON.parse(readFileSync(source, 'utf8')))
const { revision, issues, rebuilt, plan } = review
const result = issues.length ? undefined : bakeDrawings(review)
mkdirSync(out)
function save(file: string, data: unknown) {
  writeFileSync(join(out!, file), JSON.stringify(data, null, 2), { flag: 'wx' })
}
save('report.json', { revision, issues, rebuilt })
if (result) {
  save('source.drawings.json', plan)
  save('source.exposures.json', result.book)
  save('playback.project.json', result.project)
  console.log(revision)
} else {
  console.error(JSON.stringify(issues))
  process.exitCode = 1
}
