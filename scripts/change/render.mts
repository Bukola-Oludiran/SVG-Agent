import { chromium } from '@playwright/test'
import { build } from 'esbuild'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { createHash } from 'node:crypto'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import type { createFilm, FilmController } from '../../src/film/player'
import { parseFilm, evaluateFilm } from '../../src/film/core'
declare global {
  interface Window {
    agent: { createFilm: typeof createFilm }
    pilot: FilmController
  }
}
const [dir, job, custom] = process.argv.slice(2) as [string, string, string?]
const dest = join(dir, job)
if (!custom || job !== 'master') mkdirSync(dest)
const js = (
  await build({
    entryPoints: ['src/film/player.ts'],
    bundle: true,
    platform: 'browser',
    format: 'iife',
    globalName: 'agent',
    write: false,
    minify: true,
  })
).outputFiles[0]!.text
const film = parseFilm(JSON.parse(readFileSync(join(dir, 'film.json'), 'utf8')))
const browser = await chromium.launch({
  args: ['--disable-partial-raster', '--disable-gpu'],
})
const hash = (v: Buffer) => createHash('sha256').update(v).digest('hex')
const proofs = [
  0, 39, 117, 144, 191, 215, 239, 279, 325, 336, 390, 415, 421, 444, 491, 504,
  537, 573, 587, 615, 650, 690, 696, 746, 769, 778, 782, 788, 809, 794, 799,
  844, 860, 903, 935, 936, 977, 998, 1021, 1051, 1104, 1128, 1181, 1228, 1269,
  1279, 1288, 1319, 1320, 1350, 1406, 1439,
]
async function run(idx: number, alt = false) {
  const test = idx < 0
  const frame0 = test
    ? 0
    : film.shots.slice(0, idx).reduce((v, t) => v + t.durationFrames, 0)
  const label = alt ? 'edit' : test ? 'board' : film.shots[idx]!.id
  const steps = test
    ? custom
      ? custom.split(',').map(Number)
      : proofs
    : Array.from(
        { length: film.shots[idx]!.durationFrames },
        (_, i) => frame0 + i,
      )
  const width = test && job !== 'detail' ? 960 : 1920
  const page = await browser.newPage({
    viewport: { width, height: (width * 9) / 16 },
    deviceScaleFactor: 1,
  })
  await page.route('**/*', (r) => r.abort())
  await page.setContent(
    '<style>*{margin:0}main{width:100vw;height:100vh}</style><main></main>',
  )
  await page.addScriptTag({ content: 'window.__name=f=>f;' + js })
  await page.evaluate(
    async (data) => {
      window.pilot = await window.agent.createFilm(
        document.querySelector('main')!,
        data,
        {
          onTime: (_, id) => {
            document.body.dataset.shot = id
          },
          observeVisibility: false,
          respectReducedMotion: false,
        },
      )
    },
    alt ? JSON.parse(readFileSync(join(dir, 'alternate.json'), 'utf8')) : film,
  )
  const ff = test
    ? null
    : spawn(
        'ffmpeg',
        [
          '-v',
          'error',
          '-f',
          'image2pipe',
          '-framerate',
          '24',
          '-i',
          'pipe:0',
          '-c:v',
          'libx264',
          '-threads',
          '4',
          '-preset',
          'fast',
          '-crf',
          '15',
          '-pix_fmt',
          'yuv420p',
          '-an',
          join(dest, label + '.mp4'),
        ],
        { stdio: ['pipe', 'ignore', 'inherit'] },
      )
  const rows: Record<number, string> = {}
  async function snap(f: number) {
    const status = await page.evaluate(async (f) => {
      const p = window.pilot
      await p.seek(f / 24)
      // As in film-agent --fresh-svg, discard cached paint without changing the pose.
      for (const svg of document.querySelectorAll('main svg')) {
        if (svg.parentElement?.closest('svg')) continue
        const parent = svg.parentNode!,
          next = svg.nextSibling
        svg.remove()
        parent.insertBefore(svg, next)
      }
      return [
        p.time,
        p.diagnostics,
        document.querySelector('[data-shot]')?.getAttribute('data-shot'),
      ] as const
    }, f)
    if (
      Math.abs(status[0] * 24 - f) > 0.001 ||
      status[1].length ||
      status[2] !== evaluateFilm(film, f).shotId
    )
      throw Error('Frame ' + f + JSON.stringify(status).slice(0, 700))
    return page.screenshot({ type: 'png' })
  }
  for (const f of steps) {
    const pixels = await snap(f)
    rows[f] = hash(pixels)
    if (test || proofs.includes(f))
      writeFileSync(join(dest, (alt ? 'edit-' : '') + f + '.png'), pixels)
    if (ff && !ff.stdin.write(pixels)) await once(ff.stdin, 'drain')
  }
  if (ff) {
    ff.stdin.end()
    if ((await once(ff, 'exit'))[0] !== 0) throw Error('encode')
  }
  const reverse = steps.slice().reverse()
  const mismatch: number[] = []
  for (const f of reverse) if (hash(await snap(f)) !== rows[f]) mismatch.push(f)
  writeFileSync(
    join(dest, label + '.json'),
    JSON.stringify({ rows, reverse, mismatch }),
  )
  await page.close()
  console.log(label, steps.length, reverse.length, mismatch.length)
}
try {
  if (job !== 'master') await run(-1)
  else {
    const pending = custom
      ? custom.split(',').map(Number)
      : film.shots.map((_, i) => i).concat(10)
    await Promise.all(
      [0, 1, 2, 3].map(async () => {
        while (pending.length) {
          let i = pending.shift()!
          await run(i === 10 ? 8 : i, i === 10)
        }
      }),
    )
  }
  if (job === 'master') {
    for (const id of film.shots.map((s) => s.id).concat('edit')) {
      const { mismatch } = JSON.parse(
        readFileSync(join(dest, id + '.json'), 'utf8'),
      )
      if (mismatch.length)
        throw Error(id + ' reverse mismatch ' + JSON.stringify(mismatch))
    }
  }
} finally {
  await browser.close()
}
