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
const cases: {
  name: string
  kind: string
  action: string
  blinkEvents?: {
    frame: number
    last: number
    eye: string
    suppressed: boolean
  }[]
}[] = read('cases.json')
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
  for (const { name, kind, action, blinkEvents } of cases) {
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
    const drawings = film.projects.scene!.motion.tracks.some((t) =>
      t.target.startsWith('lid0-pose-'),
    )
    const lids =
      drawings ||
      film.projects.scene!.motion.tracks.some((t) => t.target === 'upper0')
    const closed = action === 'wake' ? 33 : 8
    const open = action === 'wake' ? 80 : 20
    const occlusionChecks: { frame: number; eye: number; covered: boolean }[] =
      []
    let maxRadius = 0
    const selection =
      mode === 'block'
        ? [0, 24, 52, 64, 83, 97, 110, 140]
        : Array.from({ length: 144 }, (_, i) => i)
    for (const frame of selection) {
      const measurements = await page.evaluate(async (f) => {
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
        return [0, 1].map((i) => {
          const socket = svg.querySelector('#lid' + i)!
          const stack = Array.from(
            socket.querySelectorAll('[id^="lid' + i + '-pose-"]'),
          )
          const shown = stack.filter(
            (e) => Number(getComputedStyle(e).opacity) > 0,
          )
          if (stack.length && shown.length !== 1)
            throw Error('Expected one eye drawing at ' + f)
          const active = shown[0]
          if (active && !active.querySelector('[id^="lid' + i + '-inside-"]')) {
            if (
              active !== stack.at(-1) ||
              active.querySelector('g,ellipse,circle')
            )
              throw Error('Invalid closed drawing at ' + f)
            return { closed: true, radius: 0 }
          }
          const eye = (active ?? socket).querySelector<SVGEllipseElement>(
            active
              ? '[id^="lid' + i + '-inside-"] > ellipse'
              : ':scope > ellipse',
          )!
          const iris = (active ?? socket).querySelector<SVGEllipseElement>(
            active
              ? '[id^="lid' + i + '-pupil-"] > ellipse'
              : '#pupil' + i + ' > ellipse',
          )!
          if (active || svg.querySelector('#upper' + i)) {
            const face = svg
              .querySelector<SVGGElement>('#features')!
              .getScreenCTM()!
              .inverse()
            for (const shape of [eye, iris]) {
              const m = face.multiply(shape.getScreenCTM()!)
              if (
                Math.max(
                  Math.abs(m.a - 1),
                  Math.abs(m.d - 1),
                  Math.abs(m.b),
                  Math.abs(m.c),
                ) > 1e-5
              )
                throw Error('Distorted eye at frame ' + f)
            }
          }
          const center = new DOMPoint(
            iris.cx.baseVal.value,
            iris.cy.baseVal.value,
          )
            .matrixTransform(iris.getScreenCTM()!)
            .matrixTransform(eye.getScreenCTM()!.inverse())
          return {
            closed: false,
            radius: Math.hypot(
              (center.x - eye.cx.baseVal.value) / eye.rx.baseVal.value,
              (center.y - eye.cy.baseVal.value) / eye.ry.baseVal.value,
            ),
          }
        })
      }, frame)
      const radius = Math.max(...measurements.map((v) => v.radius))
      if (!Number.isFinite(radius) || radius > 0.42)
        throw Error(name + ' detached pupil ' + frame + ' ' + radius)
      maxRadius = Math.max(radius, maxRadius)
      const data = await capture()
      hashes[frame] = hash(data)
      const held =
        blinkEvents?.filter(
          (e) => !e.suppressed && e.frame <= frame && frame <= e.last,
        ) ?? []
      if (
        lids &&
        ((drawings && held.length > 0) ||
          measurements.some((m) => m.closed) ||
          frame === closed ||
          frame === open ||
          (action === 'wave' && frame === 91))
      ) {
        // Compare the entire eye interior, including the white and all glints.
        for (const i of [0, 1]) {
          const hidden = await page.addStyleTag({
            content:
              (drawings ? '[id^="lid' + i + '-inside-"]' : '#pupil' + i) +
              '{opacity:0!important}',
          })
          const covered = hash(await capture()) === hashes[frame]
          await hidden.evaluate((el) => (el as HTMLStyleElement).remove())
          const expected = held.length
            ? held.some(
                (e) => e.eye === 'both' || e.eye === (i ? 'right' : 'left'),
              )
            : frame === closed ||
              (action === 'wave' && frame === 91
                ? i === 1
                : drawings && frame !== open && measurements[i]!.closed)
          if (covered !== expected)
            throw Error(
              'Unexpected eye coverage ' + name + ' ' + frame + ' ' + i,
            )
          occlusionChecks.push({ frame, eye: i, covered })
        }
      }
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
      occlusionChecks,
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
