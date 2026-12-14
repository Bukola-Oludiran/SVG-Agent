import { join } from 'node:path'
import { execFileSync } from 'node:child_process'
import {
  mkdirSync,
  existsSync,
  mkdtempSync,
  readFileSync,
  linkSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { type Delivery, fingerprint } from '../../src/film/delivery/plan'
import { digest } from '../../src/project/exchange'
import { atomic, readJson } from '../../src/film/delivery/package'
import { nativeRenderer, openBrowser } from './native.mts'
import { resume } from '../delivery/resume.mts'
import { boards } from './boards.mts'
import { isolate } from './plate.mts'
import { openPackage } from '../../src/film/delivery/package'

const root = process.argv[2]!,
  production = process.argv[3]!
if (!root || !production) throw Error('render.mts cache production')
const encode = [
  '-c:v',
  'libx264',
  '-crf',
  '14',
  '-preset',
  'veryfast',
  '-pix_fmt',
  'yuv420p',
  '-threads',
  '4',
]
const ff = (args: string[]) =>
  execFileSync('ffmpeg', ['-v', 'error', '-y', ...args], { maxBuffer: 4000000 })
async function shot(d: Delivery, revised: boolean) {
  const shot = d.film.shots[0]!
  const r = await nativeRenderer(d, browser)
  const key = fingerprint({
    revision: d.revision,
    engine: r.engine,
    environment: r.environment,
    encode,
  })
  const dir = join(root, key)
  mkdirSync(dir, { recursive: true })
  const report = join(dir, 'checks.json'),
    movie = join(dir, 'video.mp4')
  let closed = false
  try {
    if (existsSync(report) && existsSync(movie)) {
      const saved = readJson(report)
      if (
        saved.key === key &&
        saved.source === d.revision &&
        saved.frames === d.length &&
        saved.psnr >= 35 &&
        saved.movie === digest(readFileSync(movie))
      )
        return key
    }
    const cache = mkdtempSync(join(dir, 'working-'))
    const result = await resume(d, cache, r, { workers: 4 })
    if (!result.complete) throw Error('Incomplete shot')
    await r.close()
    closed = true
    for (const f of result.index.frames)
      linkSync(join(cache, f.file), join(cache, f.frame + '.png'))
    const pattern = join(cache, '%d.png')
    ff(['-framerate', '24', '-i', pattern, ...encode, movie])
    const stats = join(dir, 'psnr.txt')
    writeFileSync(
      stats,
      ff([
        '-i',
        movie,
        '-framerate',
        '24',
        '-i',
        pattern,
        '-lavfi',
        '[0:v]format=yuv420p[a];[1:v]format=yuv420p[b];[a][b]psnr=stats_file=-',
        '-f',
        'null',
        '-',
      ]),
    )
    const errors = [
      ...readFileSync(stats, 'utf8').matchAll(/mse_avg:([\d.]+)/g),
    ].map((m) => Number(m[1]))
    const mse = errors.reduce((a, b) => a + b, 0) / errors.length,
      psnr = 10 * Math.log10(255 ** 2 / mse)
    if (errors.length !== d.length || !(psnr >= 35))
      throw Error('Frame count or PSNR failure ' + errors.length + ' ' + psnr)
    const data = {
      id: shot.id,
      key,
      engine: r.engine,
      environment: r.environment,
      source: d.revision,
      metrics: result.metrics,
      frames: errors.length,
      mse,
      psnr,
      movie: digest(readFileSync(movie)),
      png: result.index.frames.map((f) => f.hash),
    }
    atomic(report, JSON.stringify(data))
    rmSync(cache, { recursive: true, force: true })
    console.log(
      [
        shot.id,
        revised ? 'revision' : 'first',
        data.frames,
        psnr.toFixed(2),
        Math.round(result.metrics.elapsedMs / 1000) + 's',
        Math.round(result.metrics.diskBytes / 1e6) + 'MB',
      ].join(' '),
    )
    return key
  } finally {
    if (!closed) await r.close()
  }
}
mkdirSync(root, { recursive: true })
const browser = await openBrowser()
try {
  for (const revised of [false, true]) {
    const film = openPackage(
      join(production, revised ? 'revised' : 'first', 'authoring'),
    )
    const keys = []
    for (let i = 0; i < boards.length; i++)
      keys.push(await shot(isolate(film, i), revised))
    atomic(
      join(root, (revised ? 'revised' : 'first') + '.json'),
      JSON.stringify(keys),
    )
  }
} finally {
  await browser.close()
}
