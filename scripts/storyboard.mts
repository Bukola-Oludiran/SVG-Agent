import { build } from 'esbuild'
import { mkdirSync, writeFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'
import { parseFilm, type FilmProject } from '../src/film/core'
import {
  missingDrawing,
  animatic,
  compileBoard,
} from '../src/film/storyboard/compile'
import { inspectBoard } from '../src/film/storyboard/inspect'
import { importRows, type Board } from '../src/film/storyboard/model'
import { proposeFile, read } from './storyboard-input.mjs'

const start = performance.now()
const [action, a, b, c, previous] = process.argv.slice(2)
const root = fileURLToPath(new URL('../', import.meta.url))
if (
  !a ||
  !b ||
  !action ||
  !['import', 'propose', 'inspect', 'preview', 'final'].includes(action)
)
  throw Error(
    'Use import <film> <rows> <out> [settings], propose <brief> <out>, inspect <film> <board> [prior directory] or preview|final <film> <board> <out> [prior directory]',
  )
const out = action === 'propose' ? b : c
const write = (name: string, data: unknown) =>
  writeFileSync(join(out!, name), JSON.stringify(data) + '\n', { flag: 'wx' })
let source: FilmProject, board: Board
if (action === 'propose') ({ source, board } = proposeFile(a))
else {
  const raw = read(a)
  // Keep the shot IDs available for diagnosis when a source project was deleted.
  // Never save the diagnostic drawing as the missing catalog entry.
  const absent = new Set<string>()
  if (action !== 'import' && Array.isArray(raw.shots) && raw.projects) {
    for (const shot of raw.shots)
      if (!Object.hasOwn(raw.projects, shot.project)) {
        absent.add(shot.project)
        raw.projects = { ...raw.projects, [shot.project]: missingDrawing() }
      }
    for (const shot of raw.shots)
      if (absent.has(shot.project)) {
        shot.visibility = []
        delete shot.performance
      }
  }
  source = parseFilm(raw)
  for (const key of absent) delete source.projects[key]
  board =
    action === 'import'
      ? importRows(source, read(b), previous ? read(previous) : {})
      : read(b)
}
const priorDir =
  action === 'inspect' ? c : action === 'import' ? undefined : previous
const manifest = priorDir ? read(join(priorDir, 'manifest.json')) : undefined
const { impact, missing, unapproved } = inspectBoard(source, board, manifest)
console.log(JSON.stringify({ impact, missing, unapproved }))
if (action !== 'inspect') {
  if (!out) throw Error('Supply a new output folder')
  if (action === 'final') {
    const result = compileBoard(
      source,
      board,
      priorDir
        ? { manifest, film: parseFilm(read(join(priorDir, 'film.json'))) }
        : undefined,
    )
    mkdirSync(out)
    write('board.json', result.board)
    write('film.json', result.film)
    write('manifest.json', result.manifest)
    write('impact.json', { impact, reused: result.reused })
    if (result.continuity) write('continuity.json', result.continuity)
    if (result.plan) {
      write('transitions.json', result.plan)
      execFileSync(process.execPath, [
        '--import',
        'tsx',
        join(root, 'scripts/transitions.mts'),
        join(out, 'film.json'),
        join(out, 'transitions.json'),
        join(out, 'player'),
      ])
    } else
      execFileSync(process.execPath, [
        '--import',
        'tsx',
        join(root, 'scripts/film-agent.mts'),
        'package',
        join(out, 'film.json'),
        join(out, 'player'),
      ])
  } else {
    const preview = animatic(source, board, manifest)
    const bundle = await build({
      stdin: {
        contents: `import {storyboardStudio} from './web/storyboard'
 const {source,board,manifest}=JSON.parse(document.getElementById('book').textContent)
 const host=document.querySelector('main')
 storyboardStudio(host,source,board,manifest).then(()=>document.body.dataset.ready='yes').catch(e=>host.replaceWith(String(e)))`,
        resolveDir: root,
      },
      bundle: true,
      write: false,
      target: 'es2022',
      minify: true,
    })
    const script = bundle.outputFiles[0]!.text.replace(
      /<\/script/gi,
      '<\\/script',
    )
    const data = JSON.stringify({
      source,
      board: preview.board,
      manifest,
    }).replaceAll('<', '\\u003c')
    mkdirSync(out)
    write('source.json', source)
    write('board.json', preview.board)
    write('review.json', { impact, missing, unapproved, steps: preview.steps })
    writeFileSync(
      join(out, 'index.html'),
      `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>SVG-Agent · Storyboard</title><body style="margin:0;background:#101921;color:white"><main></main><script id="book" type="application/json">${data}</script><script>${script}</script></body></html>`,
    )
  }
  console.log(
    JSON.stringify({
      frames: board.totalFrames,
      panels: board.order.length,
      buildMs: Math.round(performance.now() - start),
    }),
  )
}
