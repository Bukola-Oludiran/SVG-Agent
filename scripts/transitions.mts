import { readFileSync, mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'
import { compileTransitions } from '../src/film/transitions/plan'
import { mixSound } from '../src/film/audio'
import { toWav } from './film-audio.mjs'

const [source, sidecar, out] = process.argv.slice(2)
if (!source || !sidecar)
  throw Error(
    'Usage: npx tsx scripts/transitions.mts film.json transitions.json [new-output-directory]',
  )
const read = (path: string) => JSON.parse(readFileSync(path, 'utf8'))
const { plan, film, sheet, timing } = compileTransitions(
  read(source),
  read(sidecar),
)
console.log(JSON.stringify(sheet, null, 2))
if (out) {
  const result = await build({
    stdin: {
      contents: `import {transitionStudio} from './web/transitions'
 const {film,plan}=JSON.parse(document.getElementById('project').textContent)
 transitionStudio(document.querySelector('main'),film,plan)`,
      resolveDir: fileURLToPath(new URL('../', import.meta.url)),
    },
    bundle: true,
    format: 'iife',
    target: 'es2022',
    minify: true,
    write: false,
  })
  const mix = film.audio ? mixSound(film, film.audio, timing) : undefined
  mkdirSync(out)
  const json = (name: string, data: unknown) =>
    writeFileSync(join(out, name), JSON.stringify(data, null, 2))
  json('manifest.json', {
    version: 1,
    player: plan.compiler,
    film: 'film.json',
    transitions: 'transitions.json',
    sheet: 'cue-sheet.json',
    entry: 'index.html',
    audio: mix ? 'mix.wav' : undefined,
  })
  json('film.json', film)
  json('transitions.json', plan)
  json('cue-sheet.json', sheet)
  if (mix) writeFileSync(join(out, 'mix.wav'), toWav(mix))
  const data = JSON.stringify({ film, plan }).replaceAll('<', '\\u003c')
  const script = result.outputFiles[0]!.text.replace(
    /<\/script/gi,
    '<\\/script',
  )
  writeFileSync(
    join(out, 'index.html'),
    `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>SVG-Agent · Transitions</title><body style="margin:0;background:#101923"><main></main><script type="application/json" id="project">${data}</script><script>${script}</script></body></html>`,
  )
}
