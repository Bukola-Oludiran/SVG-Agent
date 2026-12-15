import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'
import { build } from 'esbuild'
import { previewReplacement, uses } from '../../src/film/series'
import { jacket, type Edition } from './library.mts'
import { costumes, dress } from './cut.mts'
import { sleeves } from './night.mts'

export async function review(dir: string, edition: Edition) {
  const { film, report, book } = edition
  const current = uses(report, 'jacket').find(
    (u) => u.scene === 'afterhours',
  )!.version
  const other = current === 'dispatch' ? 'midnight' : 'dispatch'
  const request = previewReplacement(report, 'afterhours', jacket(other))
  const alt = dress(book.night, costumes[other]).base.asset
  if (alt.kind !== 'svg') throw Error('Missing jacket art')
  const data = JSON.stringify({
    film,
    report,
    request,
    alternate: alt.source,
    sleeves,
  }).replace(/</g, '\\u003c')
  const js = await build({
    entryPoints: [fileURLToPath(new URL('./review.ts', import.meta.url))],
    platform: 'browser',
    target: 'es2022',
    format: 'iife',
    bundle: true,
    minify: true,
    write: false,
  })
  const code = js.outputFiles[0]!.text.replace(/<\/script/gi, '<\\/script')
  const hash = createHash('sha256').update(code).digest('base64')
  const html = readFileSync(new URL('./review.html', import.meta.url), 'utf8')
    .replace('__HASH__', hash)
    .replace(/__DATA__|__SCRIPT__/g, (m) => (m === '__DATA__' ? data : code))
  writeFileSync(join(dir, 'review.html'), html, { flag: 'wx' })
}
