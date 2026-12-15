// Cache self-contained shots. A partial encode has no receipt and cannot be reused.
import {
  readFileSync as read,
  writeFileSync as write,
  mkdirSync,
  renameSync,
  existsSync,
} from 'node:fs'
import { resolve, join } from 'node:path'
import { chromium } from '@playwright/test'
import { once } from 'node:events'
import { createHash } from 'node:crypto'
import { spawn, execFileSync } from 'node:child_process'

import { parseFilm } from '../../src/film/core.ts'
import { renderer } from './frame.mjs'
const hash = (data) => createHash('sha256').update(data).digest('hex')
const [source, cache, destination, limit] = process.argv.slice(2)
const readJSON = (f) => JSON.parse(read(f))
const args = [
  '-v',
  'error',
  '-f',
  'image2pipe',
  '-vcodec',
  'png',
  '-threads',
  '1',
  '-r',
  '24',
  '-i',
  'pipe:0',
  '-an',
  '-vf',
  'format=yuv420p',
  '-c:v',
  'libx264',
  '-preset',
  'veryfast',
  '-crf',
  '15',
  '-threads',
  '2',
  '-bf',
  '0',
  '-g',
  '48',
  '-y',
]
async function shot(page, draw, dir, { start, count, key }) {
  const name = join(dir, key)
  const pipe = spawn('ffmpeg', [...args, name + '.tmp.mp4'], {
    stdio: ['pipe', 'ignore', 'inherit'],
  })
  const exit = once(pipe, 'exit')
  const frames = []
  for (let i = start; i < start + count; i++) {
    const data = Buffer.from(
      await page.evaluate(async (source) => {
        const img = new Image()
        const u = URL.createObjectURL(
          new Blob([source], { type: 'image/svg+xml' }),
        )
        try {
          img.src = u
          await img.decode()
          const canvas = document.querySelector('canvas')
          const context = canvas.getContext('2d', {
            alpha: false,
            willReadFrequently: true,
          })
          context.drawImage(img, 0, 0)
          return canvas.toDataURL('image/png').split(',')[1]
        } finally {
          URL.revokeObjectURL(u)
        }
      }, draw(i)),
      'base64',
    )
    frames.push(hash(data))
    if (!pipe.stdin.write(data)) await once(pipe.stdin, 'drain')
  }
  pipe.stdin.end()
  if ((await exit)[0] !== 0) throw Error('Shot encoding failed')
  renameSync(name + '.tmp.mp4', name + '.mp4')
  const result = { key, frames, encoded: hash(read(name + '.mp4')) }
  write(name + '.tmp.json', JSON.stringify(result))
  renameSync(name + '.tmp.json', name + '.json')
}
{
  const film = parseFilm(readJSON(source))
  if (film.width !== 1280 || film.height !== 720 || film.fps !== 24)
    throw Error('Expected 720p at 24 fps')
  mkdirSync(cache, { recursive: true })

  const version = hash(
    JSON.stringify([
      process.version,
      process.arch,
      process.platform,
      hash(read(chromium.executablePath())),
      args,
      execFileSync('ffmpeg', ['-version']).toString(),
      ...[
        'frame.mjs',
        'render.mjs',
        '../../src/film/core.ts',
        '../../src/motion/core.ts',
      ].map((file) => hash(read(new URL(file, import.meta.url)))),
    ]),
  )
  // Only the origin-pivot, document-unit vector dialect authored for this episode.
  if (
    film.shots.some((s) => s.performance || s.visibility.length || s.particles)
  )
    throw Error('Unsupported shot extensions')
  for (const p of Object.values(film.projects)) {
    if (
      p.asset.kind !== 'svg' ||
      p.asset.pathRig ||
      p.asset.projection ||
      p.motion.presets.length ||
      p.motion.sequences.length
    )
      throw Error('Unsupported pilot asset')
    for (const t of p.motion.tracks) {
      if (
        !p.asset.source.includes(
          '<g id="' + t.target + '" data-motion-units="document">',
        ) ||
        t.pivot?.kind !== 'root' ||
        ![
          'x',
          'y',
          'rotation',
          'scaleX',
          'scaleY',
          'visible',
          'opacity',
        ].includes(t.property)
      )
        throw Error('Unsupported pilot track ' + t.id)
    }
  }
  let start = 0
  const plan = film.shots.map((s, n) => {
    const key = hash(
      JSON.stringify([
        version,
        film.width,
        film.height,
        film.fps,
        s,
        film.projects[s.project],
      ]),
    )
    const rec = { n, id: s.id, start, count: s.durationFrames, key }
    start += s.durationFrames
    return rec
  })
  const valid = ({ key, count }) => {
    try {
      const f = join(cache, key)
      const r = readJSON(f + '.json')
      return (
        r.key === key &&
        r.frames.length === count &&
        hash(read(f + '.mp4')) === r.encoded
      )
    } catch {
      return false
    }
  }
  const queue = plan
    .filter((job) => !valid(job))
    .slice(0, Number(limit) || Infinity)
  const initial = queue.length,
    begin = Date.now()
  console.log('queued', initial, 'of', plan.length)
  const browser = await chromium.launch({
    headless: true,
    args: ['--disable-gpu'],
  })
  const draw = renderer(film)
  async function run() {
    const page = await browser.newPage()
    await page.setContent('<canvas width="1280" height="720"></canvas>')
    try {
      while (queue.length) {
        const job = queue.shift()
        await shot(page, draw, cache, job)
        console.log(
          job.id,
          queue.length,
          'left',
          Math.round((Date.now() - begin) / 1000) + 's',
        )
      }
    } finally {
      await page.close()
    }
  }
  try {
    await Promise.all(Array.from({ length: Math.min(5, queue.length) }, run))
  } finally {
    await browser.close()
  }
  if (!limit) {
    if (existsSync(destination)) throw Error('Choose a fresh render folder')
    if (!plan.every(valid)) throw Error('Invalid or missing checkpoint')
    mkdirSync(destination)
    if (process.env.PILOT_INDEX_ONLY !== '1') {
      const list = join(destination, 'clips.txt')
      write(
        list,
        plan
          .map(
            ({ key }) =>
              "file '" +
              resolve(cache, key + '.mp4').replaceAll("'", "'\\''") +
              "'",
          )
          .join('\n'),
      )
      execFileSync('ffmpeg', [
        '-v',
        'error',
        '-f',
        'concat',
        '-safe',
        '0',
        '-i',
        list,
        '-c',
        'copy',
        join(destination, 'picture.mp4'),
      ])
    }
    write(
      join(destination, 'frames.json'),
      JSON.stringify({
        version,
        film: hash(read(source)),
        rendered: initial,
        plan: plan.map((job) => ({
          ...job,
          ...readJSON(join(cache, job.key + '.json')),
        })),
      }),
    )
  }
}
