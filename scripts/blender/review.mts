import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'
import { mixSound } from '../../src/film/audio'
import { toWav } from '../film-audio.mts'
import type { study } from './demo.mts'
export async function review(out: string, scene: ReturnType<typeof study>) {
  const { film, cache, project } = scene
  const audio = toWav(mixSound(film, film.audio!)).toString('base64')
  const js = await build({
    entryPoints: [fileURLToPath(new URL('./review.ts', import.meta.url))],
    bundle: true,
    write: false,
    format: 'iife',
    minify: true,
    target: 'es2022',
    platform: 'browser',
  })
  const code = js.outputFiles[0]!.text.replace(/<\/script/gi, '<\\/script')
  const hash = createHash('sha256').update(code).digest('base64')
  const data = JSON.stringify({ cache, project, audio }).replace(
    /</g,
    '\\u003c',
  )
  const html = readFileSync(new URL('./review.html', import.meta.url), 'utf8')
    .replace('__HASH__', hash)
    .replace(/__DATA__|__SCRIPT__/g, (token) =>
      token === '__DATA__' ? data : code,
    )
  writeFileSync(join(out, 'review.html'), html)
}
