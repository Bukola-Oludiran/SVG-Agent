import { readFileSync, writeFileSync, mkdirSync, readdirSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { randomInt } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { chromium, type Page } from '@playwright/test'
import { createServer } from 'vite'
import { digest } from '../../src/project/exchange'
import {
  pair,
  hash,
  protocolSchema,
  packetSchema,
  score,
  type Packet,
} from './evaluate'

const [mode, source, dest] = process.argv.slice(2)
if (!source || !dest || !['time', 'prepare', 'score'].includes(mode ?? ''))
  throw Error(
    'Use time INPUT CLOCK.html | prepare INPUT NEW_FOLDER | score PACKET_FOLDER RESPONSES_FOLDER',
  )
const json = (path: string) => JSON.parse(readFileSync(path, 'utf8'))
const save = (path: string, data: string) =>
  writeFileSync(path, data, { flag: 'wx' })
const html = (name: string, data: unknown) =>
  readFileSync(new URL('./' + name + '.html', import.meta.url), 'utf8').replace(
    '/*DATA*/null',
    () => JSON.stringify(data).replaceAll('<', '\\u003c'),
  )

if (mode === 'score') {
  const files = readdirSync(dest)
    .filter((f) => f.endsWith('.json'))
    .sort()
    .map((f) => json(join(dest, f)))
  console.log(
    JSON.stringify(score(json(join(source, 'packet.json')), files), null, 2),
  )
} else {
  const protocol = protocolSchema.parse(json(join(source, 'study.json')))
  if (mode === 'time') {
    save(
      dest,
      html('time', {
        protocol: hash(protocol),
        ids: protocol.cases.map((c) => c.id),
      }),
    )
  } else {
    mkdirSync(dest)
    await prepare(source, dest, protocol)
  }
}

async function capture(
  page: Page,
  clip: ReturnType<typeof pair>['imported'],
  folder: string,
) {
  const { action, project, report } = clip
  mkdirSync(folder)
  const check = await page.evaluate(
    async ({ source, action }) => {
      const api = (window as any).motionCapture
      const loaded = await api.load({ source, kind: 'json' })
      if (loaded.warnings.length || api.diagnostics.length)
        throw Error(JSON.stringify([loaded.warnings, api.diagnostics]))
      if (!action.grip) return null
      const contacts = await api.contacts(action)
      if (
        contacts.length !== 1 ||
        contacts[0].start !== action.grip.start ||
        contacts[0].end !== action.grip.end
      )
        throw Error('Missing grip evidence')
      return contacts[0]
    },
    { source: JSON.stringify(project), action },
  )
  const hashes = new Set<string>()
  for (let i = 0; i < report.frames; i++) {
    await page.evaluate((t) => {
      ;(window as any).motionCapture.seek(t)
    }, i / action.fps)
    const frame = await page.screenshot({ path: join(folder, i + '.png') })
    hashes.add(digest(frame))
  }
  if (hashes.size < 2) throw Error('Static clip in ' + folder)
  return check
}

async function prepare(
  input: string,
  out: string,
  protocol: Packet['protocol'],
) {
  const inputs: Record<string, string> = {}
  const read = (name: string) => {
    const path = name + '.json',
      raw = readFileSync(join(input, path), 'utf8')
    if (inputs[path] && inputs[path] !== digest(raw))
      throw Error('Source changed during capture')
    inputs[path] = digest(raw)
    return JSON.parse(raw)
  }
  const results: Packet['results'] = []
  const media: string[] = []
  const server = await createServer({
    configFile: resolve('web/studio.vite.config.ts'),
    logLevel: 'silent',
    server: { host: '127.0.0.1', port: 0, open: false },
  })
  let browser
  try {
    await server.listen()
    const address = server.httpServer!.address()
    if (!address || typeof address === 'string')
      throw Error('Capture server unavailable')
    browser = await chromium.launch()
    const page = await browser.newPage({
      viewport: { width: 1280, height: 720 },
      deviceScaleFactor: 1,
    })
    const errors: string[] = []
    page.on('pageerror', (e) => errors.push(e.message))
    await page.route('**/*', (route) =>
      new URL(route.request().url()).origin ===
      'http://127.0.0.1:' + address.port
        ? route.continue()
        : route.abort(),
    )
    await page.goto('http://127.0.0.1:' + address.port + '/motion-capture.html')
    await page.waitForFunction(() => Boolean((window as any).motionCapture))
    for (const entry of protocol.cases) {
      const { id } = entry
      const clip = pair(read, entry)
      const { fps, frames } = clip.review
      const dir = join(out, 'case-' + id)
      mkdirSync(dir)
      save(join(dir, 'review.json'), JSON.stringify(clip.review, null, 2))
      save(
        join(dir, 'initial.action.json'),
        JSON.stringify(clip.initialAction, null, 2),
      )
      save(
        join(dir, 'initial.solve.json'),
        JSON.stringify(clip.initialReport, null, 2),
      )
      const keyed = await capture(page, clip.keyed, join(dir, 'keyed'))
      const imported = await capture(page, clip.imported, join(dir, 'imported'))
      if (errors.length) throw Error(errors.join('\n'))
      const first = randomInt(2) ? 'imported' : 'keyed'
      const second = first === 'keyed' ? 'imported' : 'keyed'
      const target = join(dir, 'comparison.webm')
      const stream = (name: string) => [
        '-framerate',
        String(fps),
        '-i',
        join(dir, name, '%d.png'),
      ]
      execFileSync('ffmpeg', [
        '-nostdin',
        '-v',
        'error',
        ...stream(first),
        ...stream(second),
        '-filter_complex',
        '[0:v][1:v]hstack,format=yuv420p',
        '-an',
        '-c:v',
        'libvpx-vp9',
        '-threads',
        '4',
        '-row-mt',
        '1',
        '-speed',
        '4',
        '-crf',
        '16',
        '-b:v',
        '0',
        '-g',
        String(fps),
        target,
      ])
      const info = JSON.parse(
        execFileSync(
          'ffprobe',
          [
            '-v',
            'error',
            '-select_streams',
            'v:0',
            '-count_frames',
            '-show_entries',
            'stream=width,height,r_frame_rate,nb_read_frames',
            '-of',
            'json',
            target,
          ],
          { encoding: 'utf8' },
        ),
      ).streams[0]
      if (
        info.width !== 2560 ||
        info.height !== 720 ||
        info.r_frame_rate !== fps + '/1' ||
        Number(info.nb_read_frames) !== frames
      )
        throw Error('Unexpected comparison format')
      const bytes = readFileSync(target)
      media.push(bytes.toString('base64'))
      results.push({
        id,
        frames,
        fps,
        method: clip.method,
        first,
        media: digest(bytes),
        keyed,
        imported,
      })
    }
    const packet = packetSchema.parse({ protocol, inputs, results })
    const data = {
      packet: hash(packet),
      cases: results.map(({ id, frames, fps }, i) => ({
        id,
        frames,
        fps,
        media: media[i],
      })),
    }
    save(join(out, 'blind.html'), html('blind', data))
    save(join(out, 'packet.json'), JSON.stringify(packet, null, 2))
    console.log(JSON.stringify(score(packet, []), null, 2))
  } finally {
    await browser?.close()
    await server.close()
  }
}
