// Sample both players on identical frames in fresh Chromium processes.
// On macOS/Linux ps reports RSS in KiB. Shared pages can count more than once.
import { chromium } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'
import { compileTransitions } from '../src/film/transitions/plan'
import type { FilmController, createFilm } from '../src/film/player'

const [source, recipe] = process.argv.slice(2)
if (!source || !recipe)
  throw Error(
    'Usage: npx tsx scripts/transition-profile.mts film.json transitions.json',
  )
const load = (path: string) => JSON.parse(readFileSync(path, 'utf8'))
const { film, plan, windows, length } = compileTransitions(
  load(source),
  load(recipe),
)
const frames = [
  ...new Set([
    0,
    ...windows.flatMap((w) => [w.start - 1, w.start, w.cut, w.end - 1, w.end]),
    length - 1,
  ]),
]
  .filter((i) => i >= 0 && i < length)
  .sort((a, b) => a - b)
const js = (
  await build({
    stdin: {
      contents:
        "import {createFilm} from './src/film/player';window.createMovie=createFilm",
      resolveDir: fileURLToPath(new URL('../', import.meta.url)),
    },
    bundle: true,
    write: false,
    minify: true,
  })
).outputFiles[0]!.text
declare global {
  interface Window {
    createMovie: typeof createFilm
    movie: FilmController
  }
}
async function profile(mode: 'cut' | 'effect') {
  const browser = await chromium.launch()
  try {
    const session = await browser.newBrowserCDPSession()
    const page = await browser.newPage({
      viewport: { width: film.width, height: film.height },
    })
    await page.setContent(
      '<style>body{margin:0;width:100vw;height:100vh}</style>',
    )
    await page.addScriptTag({ content: js })
    await page.evaluate(
      async ({ film, plan, mode }) => {
        window.movie = await window.createMovie(document.body, film, {
          transitions: plan,
          transitionMode: mode,
          observeVisibility: false,
          respectReducedMotion: false,
        })
        if (window.movie.transitionFallback) throw Error('Effect unavailable')
      },
      { film, plan, mode },
    )
    const rows = []
    for (const frame of [...frames, ...frames.slice(0, -1).reverse()]) {
      const state = await page.evaluate(async (seconds) => {
        const p = window.movie
        await p.seek(seconds)
        if (p.diagnostics.length) throw Error(p.diagnostics[0]!.message)
        return { scenes: p.mountedScenes, particles: p.particleStats?.visible }
      }, frame / film.fps)
      await page.screenshot()
      const { processInfo } = await session.send('SystemInfo.getProcessInfo')
      const pids = processInfo.map((p) => p.id).join(',')
      const rss = execFileSync('ps', ['-p', pids, '-o', 'rss='], {
        encoding: 'utf8',
      })
        .trim()
        .split(/\s+/)
        .map(Number)
      rows.push({
        frame,
        ...state,
        chromiumMiB: rss.reduce((a, b) => a + b, 0) / 1024,
        hostMiB: process.memoryUsage().rss / 1048576,
      })
    }
    return {
      mode,
      browser: browser.version(),
      peakChromiumMiB: Math.max(...rows.map((r) => r.chromiumMiB)),
      peakHostMiB: Math.max(...rows.map((r) => r.hostMiB)),
      rows,
    }
  } finally {
    await browser.close()
  }
}
console.log(
  JSON.stringify(
    {
      film: film.id,
      player: plan.compiler,
      cut: await profile('cut'),
      effect: await profile('effect'),
    },
    null,
    2,
  ),
)
