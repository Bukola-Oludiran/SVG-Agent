import { chromium } from '@playwright/test'
import { build } from 'esbuild'
import { join } from 'node:path'
import { createHash, randomUUID } from 'node:crypto'
import { spawnSync } from 'node:child_process'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import type { FilmController } from '../../src/film/player'
import type { FilmProject } from '../../src/film/core'

const [dir, out, mode] = process.argv.slice(2)
if (!dir || !out || !['block', 'final'].includes(mode!))
  throw Error(
    'Expected study directory, new output directory and block or final',
  )
mkdirSync(out)
const read = (p: string) => JSON.parse(readFileSync(join(dir, p), 'utf8'))
const cases: { name: string; kind: string; action: string }[] =
  read('cases.json')
const bundle = await build({
  entryPoints: ['src/film/player.ts'],
  bundle: true,
  platform: 'browser',
  format: 'iife',
  globalName: 'actingPlayer',
  write: false,
})
const hash = (b: Buffer) => createHash('sha256').update(b).digest('hex')
declare global {
  interface Window {
    take: FilmController
    actingPlayer: typeof import('../../src/film/player')
  }
}
const browser = await chromium.launch({ args: ['--disable-partial-raster'] })
try {
  const page = await browser.newPage({
    viewport: { width: 960, height: 540 },
    offline: true,
    reducedMotion: 'no-preference',
  })
  await page.setContent(
    '<style>body{margin:0}main{width:960px;height:540px}</style><main></main>',
  )
  await page.addScriptTag({ content: bundle.outputFiles[0]!.text })
  const session = await page.context().newCDPSession(page)
  const capture = async () =>
    Buffer.from(
      (
        await session.send('Page.captureScreenshot', {
          format: 'png',
          optimizeForSpeed: true,
        })
      ).data,
      'base64',
    )
  const report = []
  for (const { name, kind, action } of cases) {
    const film: FilmProject = read(
      name + (mode === 'block' ? '.blocking.json' : '.film.json'),
    )
    await page.evaluate(async (f) => {
      window.take?.destroy()
      window.take = await window.actingPlayer.createFilm(
        document.querySelector('main')!,
        f,
        { observeVisibility: false },
      )
    }, film)
    const code = randomUUID().slice(0, 12)
    const frames = join(out, code)
    mkdirSync(frames)
    const hashes: string[] = []
    let maxRadius = 0
    const selection =
      mode === 'block'
        ? [0, 24, 52, 64, 83, 97, 110, 140]
        : Array.from({ length: 144 }, (_, i) => i)
    for (const frame of selection) {
      const radius = await page.evaluate(async (f) => {
        await window.take.seek(f / 24)
        if (window.take.diagnostics.length)
          throw Error(JSON.stringify(window.take.diagnostics))
        const svg = Array.from(document.querySelectorAll('main svg')).find(
          (s) => getComputedStyle(s).visibility === 'visible',
        )!
        for (const prefix of ['mask-', 'lip-'])
          if (
            Array.from(
              svg.querySelectorAll<SVGGElement>('g[id^="' + prefix + '"]'),
            ).filter((el) => Number(getComputedStyle(el).opacity) > 0)
              .length !== 1
          )
            throw Error('Non-exclusive ' + prefix)
        return Math.max(
          ...[0, 1].map((i) => {
            const eye = svg.querySelector<SVGEllipseElement>(
              '#lid' + i + ' > ellipse',
            )!
            const iris = svg.querySelector<SVGEllipseElement>(
              '#pupil' + i + ' > ellipse',
            )!
            const center = new DOMPoint(
              iris.cx.baseVal.value,
              iris.cy.baseVal.value,
            )
              .matrixTransform(iris.getScreenCTM()!)
              .matrixTransform(eye.getScreenCTM()!.inverse())
            return Math.hypot(
              (center.x - eye.cx.baseVal.value) / eye.rx.baseVal.value,
              (center.y - eye.cy.baseVal.value) / eye.ry.baseVal.value,
            )
          }),
        )
      }, frame)
      if (!Number.isFinite(radius) || radius > 0.42)
        throw Error(name + ' detached pupil ' + frame + ' ' + radius)
      maxRadius = Math.max(radius, maxRadius)
      const data = await capture()
      hashes[frame] = hash(data)
      writeFileSync(join(frames, String(frame).padStart(3, '0') + '.png'), data)
    }
    for (const frame of [140, 64, 0]) {
      await page.evaluate((f) => window.take.seek(f / 24), frame)
      if (hash(await capture()) !== hashes[frame])
        throw Error(name + ' reverse mismatch at ' + frame)
    }
    let video: string | undefined
    if (mode === 'final') {
      const path = join(out, code + '.mp4')
      const r = spawnSync('ffmpeg', [
        '-v',
        'error',
        '-framerate',
        '24',
        '-i',
        join(frames, '%03d.png'),
        '-an',
        '-c:v',
        'libx264',
        '-preset',
        'fast',
        '-pix_fmt',
        'yuv420p',
        '-crf',
        '16',
        '-movflags',
        '+faststart',
        path,
      ])
      if (r.status !== 0) throw Error(String(r.stderr))
      video = hash(readFileSync(path))
    }
    report.push({
      name,
      code,
      kind,
      action,
      hashes,
      maxRadius,
      video,
      renderer: browser.version(),
      frames: selection.length,
      reverse: [140, 64, 0],
    })
    writeFileSync(join(out, 'private.json'), JSON.stringify(report))
    console.log(name, selection.length, maxRadius.toFixed(3))
  }
} finally {
  await browser.close()
}
