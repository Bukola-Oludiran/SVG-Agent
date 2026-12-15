import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import { fingerprint } from '../../src/film/continuity/schema'
import { mixSound } from '../../src/film/audio'
import { makeFilm, initial, type Beat } from './scene.mts'
import { json, reopen, check, plan, supply, revise } from './workflow.mts'
import { turnArt } from '../turn/art.mts'
import { spatialExample } from '../spatial/demo.mts'
import { fileURLToPath } from 'node:url'
const [cmd, ...args] = process.argv.slice(2)
const sample = (s: string) =>
  fileURLToPath(new URL('../../examples/rehearsal/' + s, import.meta.url))
const text = (file: string) => readFileSync(file, 'utf8')
const save = (file: string, v: unknown) =>
  writeFileSync(file, JSON.stringify(v, null, 2) + '\n', { flag: 'wx' })
const print = (x: unknown) => console.log(JSON.stringify(x))
const time = (frame: number) =>
  new Date(Math.round((frame * 1000) / 24))
    .toISOString()
    .slice(11, 23)
    .replace('.', ',')
function inspect(input: unknown) {
  const base = spatialExample(turnArt()).base
  if (base.asset.kind !== 'svg') throw Error('Missing SVG')
  return check(input, base.asset.source)
}
function build(
  out: string,
  art: unknown,
  binding: unknown,
  timeline: Beat[],
  history?: { parent: string; inverse: unknown },
  expected?: string,
) {
  if (existsSync(out)) throw Error('Choose a new edition directory')
  const approved = supply(
    json(sample('inventory.json')),
    text(sample('profile.svg')),
  )
  if (fingerprint(approved) !== fingerprint(art))
    throw Error('Resolve art requests before baking')
  const result = inspect(binding)
  if (!result.ok) throw Error('Repair the socket before baking')
  const { film, setup, lines, report } = makeFilm(
    timeline,
    result.corrected.point,
  )
  const mix = mixSound(film, film.audio!).report
  if (mix.clipped) throw Error('Clipped program')
  const recipe = { art, binding, timeline, history }
  const lock = { film: fingerprint(film), recipe: fingerprint(recipe) }
  if (expected && expected !== lock.film)
    throw Error('Undo cannot reproduce parent with current sources')
  mkdirSync(out)
  save(join(out, 'recipe.json'), recipe)
  save(join(out, 'lock.json'), lock)
  save(join(out, 'rig.json'), setup.rig)
  save(join(out, 'review.json'), {
    mix,
    report,
    contact: result,
    shots: film.shots,
    lines: lines.map(({ frame, voice: v }) => ({
      frame,
      end: frame + v.frames,
      take: v.id,
      words: v.words,
      speaker: v.speaker,
      hash: v.hash,
    })),
  })
  writeFileSync(join(out, 'film.json'), JSON.stringify(film))
  writeFileSync(
    join(out, 'captions.srt'),
    lines
      .map(({ frame, voice: v }, i) =>
        [
          i + 1,
          time(frame) + ' --> ' + time(frame + v.frames),
          v.speaker + ': ' + v.words,
          '',
        ].join('\n'),
      )
      .join('\n'),
  )
  print({ out, ...lock, clipped: mix.clipped, contact: result.error })
}
async function run() {
  const [a = '', b = '', c = '', d = ''] = args
  if (cmd === 'plan' && args.length === 2) {
    const { requests } = plan(json(a))
    save(b, requests)
    print({ requests })
    return
  }
  if (cmd === 'supply' && args.length === 3) {
    const art = supply(json(a), text(b))
    save(c, art)
    print(art)
    return
  }
  if (cmd === 'check' && args.length === 1) {
    const r = inspect(json(a))
    print(r)
    if (!r.ok) process.exitCode = 2
    return
  }
  if (cmd === 'repair' && args.length === 2) {
    const r = inspect(json(a))
    if (r.ok) throw Error('Already aligned')
    save(b, r.corrected)
    print({
      ok: true,
      inputError: r.error,
      before: r.before,
      corrected: r.corrected,
    })
    return
  }
  if (cmd === 'perform' && args.length === 4) {
    const timeline = json(c)
    if (fingerprint(timeline) !== fingerprint(initial))
      throw Error('Start from the approved first take')
    return build(d, json(a), json(b), timeline)
  }
  if (cmd === 'inspect' && args.length === 1) {
    const { recipe, lock } = reopen(a)
    print({ lock, timeline: recipe.timeline, history: recipe.history })
    return
  }
  if (
    (cmd === 'revise' && args.length === 3) ||
    (cmd === 'undo' && args.length === 2)
  ) {
    const { recipe, lock } = reopen(a)
    if (cmd === 'undo' && !recipe.history) throw Error('No edit to undo')
    const { next, inverse } = revise(
      recipe.timeline,
      cmd === 'undo' ? recipe.history.inverse : json(b),
    )
    return build(
      cmd === 'undo' ? b : c,
      recipe.art,
      recipe.binding,
      next,
      { parent: lock.film, inverse },
      cmd === 'undo' ? recipe.history.parent : undefined,
    )
  }
  if (cmd === 'export' && args.length === 3) {
    const { render } = await import('../series/export.mts')
    print(await render(reopen(a).film, b, c))
    return
  }
  throw Error('See docs/REHEARSAL.md for rehearsal commands and arguments')
}
run().catch((e) => {
  console.error(String(e))
  process.exitCode = 1
})
