import { readFileSync, mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { parseFilm } from '../src/film/core'
import { correctFilm, replayCorrections, validatePlan } from '../src/film/correction'
import { openDriver } from './correction-driver.mjs'

const [action, file, document, out] = process.argv.slice(2)
if (!file || !document || !out || !['review', 'apply', 'undo'].includes(action ?? ''))
  throw Error('Use review|apply|undo FILM PLAN_OR_RECIPE NEW_DIRECTORY')
const read = (path: string) => JSON.parse(readFileSync(path, 'utf8'))
const save = (name: string, data: unknown) =>
  writeFileSync(join(out!, name + '.json'), JSON.stringify(data, null, 2), { flag: 'wx' })
const film = parseFilm(read(file)),
  input = read(document)
if (action === 'review') {
  const plan = validatePlan(film, input)
  mkdirSync(out)
  const d = await openDriver(film.width, film.height)
  try {
    const r = await correctFilm(film, plan, d.driver)
    save('source.film', film)
    save('accepted.film', r.film)
    save('recipe', r.recipe)
    save(
      'failed',
      r.report.attempts.filter((a) => !a.accepted),
    )
    save('review', { ...r.report, renderer: d.stats() })
    console.log(JSON.stringify({ accepted: r.recipe.steps.length, needsReview: r.report.needsReview }))
    if (r.report.needsReview.length) process.exitCode = 1
  } finally {
    await d.close()
  }
} else {
  const result = replayCorrections(film, input, action === 'undo')
  mkdirSync(out)
  save('result.film', result)
}
