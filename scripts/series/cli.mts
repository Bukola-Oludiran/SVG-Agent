import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import {
  applyReplacement,
  previewReplacement,
  uses,
} from '../../src/film/series'
import { build, debut, jacket, load, save, type Edition } from './library.mts'
import { review } from './review.mts'

const usage =
  'film series demo NEW_DIR | inspect DIR [ASSET] | preview DIR SCENE JACKET NEW.json | apply DIR REQUEST.json NEW_DIR | render DIR CACHE NEW_DIR [STOP_AFTER] | compare LEFT RIGHT'
async function publish(out: string, e: Edition) {
  if (existsSync(out)) throw Error('Choose a new directory')
  save(out, e)
  await review(out, e)
}
export async function command(args: string[]) {
  const [mode, dir, a, b, c] = args
  if (!dir) throw Error(usage)
  const log = (value: unknown) => console.log(JSON.stringify(value))
  if (mode === 'demo' && args.length === 2) {
    if (existsSync(dir)) throw Error('Choose a new directory')
    const { first, preview, result } = debut()
    await publish(dir, result)
    save(join(dir, 'original'), first)
    writeFileSync(join(dir, 'change.json'), JSON.stringify(preview, null, 2), {
      flag: 'wx',
    })
    return log({
      preview,
      revision: result.report.revision,
      final: result.report.final,
    })
  }
  if (mode === 'compare' && a && args.length === 3) {
    const { compare } = await import('./compare.mts')
    return log(compare(dir, a))
  }
  const edition = load(dir)
  if (mode === 'inspect' && args.length <= 3)
    return log(a ? uses(edition.report, a) : edition.report)
  if (mode === 'preview' && a && b && c && args.length === 5) {
    const request = previewReplacement(edition.report, a, jacket(b))
    writeFileSync(c, JSON.stringify(request, null, 2), { flag: 'wx' })
    return log(request)
  }
  if (mode === 'apply' && a && b && args.length === 4) {
    const change = JSON.parse(readFileSync(a, 'utf8'))
    const source = applyReplacement(edition.report, change)
    const next = build(edition.book, source)
    await publish(b, next)
    return log({ revision: next.report.revision, affected: change.affected })
  }
  if (mode === 'render' && a && b && args.length <= 5) {
    if (c !== undefined && !/^[1-9][0-9]*$/.test(c))
      throw Error('Expected a positive checkpoint count')
    const { render } = await import('./export.mts')
    return log(await render(edition.film, a, b, c ? Number(c) : undefined))
  }
  throw Error(usage)
}
