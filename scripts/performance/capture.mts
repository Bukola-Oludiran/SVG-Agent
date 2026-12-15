import { chromium } from '@playwright/test'
import { build } from 'esbuild'
import { fileURLToPath } from 'node:url'
import { createHash } from 'node:crypto'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { FilmProject } from '../../src/film/core'
import type { FilmController } from '../../src/film/player'
import {
  root,
  pad,
  mark,
  joint,
  wrist,
  knuckle,
  contacts,
  lows,
} from './switch.mts'
import type { Point } from '../../src/motion/spaces'

type Landmark = [string, Point]
export const digest = (s: Buffer | string) =>
  createHash('sha256').update(s).digest('hex')
export const distance = (a: Point, b: Point) =>
  Math.hypot(a[0] - b[0], a[1] - b[1])
export const save = (dir: string, name: string, x: unknown) =>
  writeFileSync(join(dir, name + '.json'), JSON.stringify(x, null, 2) + '\n')
export interface Row {
  frame: number
  points: Record<string, Point>
  hash?: string
}
declare global {
  interface Window {
    m84: { createFilm: typeof import('../../src/film/player').createFilm }
    film: FilmController
  }
}
export function switchMarks(split: boolean): Record<string, Landmark> {
  return {
    shoulder: [split ? 'sleeve' : 'reach', root],
    tip: [split ? 'finger' : 'reach', pad],
    surface: ['skipSwitch', mark],
    ...(split
      ? {
          elbow: ['sleeve', joint],
          socket: ['forearm', joint],
          wrist: ['forearm', wrist],
          hand: ['palm', wrist],
          base: ['palm', knuckle],
          index: ['finger', knuckle],
        }
      : {}),
  }
}
export function scoreSwitch(rows: Row[], limit = 2) {
  if (rows.length !== 27 || rows.some((r, i) => r.frame !== 459 + i))
    throw Error('Incomplete switch sample')
  const fixed = rows[0]!.points.shoulder!,
    rest = rows[0]!.points.surface!
  const series = rows.map(({ frame, points: p }) => {
    const seams = p.socket
      ? Math.max(
          distance(p.socket, p.elbow!),
          distance(p.wrist!, p.hand!),
          distance(p.base!, p.index!),
        )
      : 0
    const gap = distance(p.tip!, p.surface!),
      travel = p.surface![1] - rest[1]
    return {
      frame,
      travel,
      gap,
      seams,
      drift: distance(fixed, p.shoulder!),
      contact: contacts.includes(frame),
    }
  })
  const peak = Math.max(...series.map((s) => s.travel))
  const bottom = series
    .filter((s) => Math.abs(s.travel - peak) < 0.01)
    .map((s) => s.frame)
  const max = (k: 'drift' | 'gap' | 'seams', frames = series) =>
    Math.max(...frames.map((s) => s[k]))
  const misses = series
    .filter((s) => s.contact && s.gap > limit)
    .map((s) => s.frame)
  // The return spring can continue to rise after separation.
  const early = series
    .filter(
      (s, i) =>
        i > 0 && s.travel > series[i - 1]!.travel + 0.01 && s.gap > limit,
    )
    .map((s) => s.frame)
  const ok =
    bottom.join() === lows.join() &&
    max('drift') <= 1 &&
    max('seams') < 0.05 &&
    !misses.length &&
    !early.length
  return {
    ok,
    bottom,
    early,
    misses,
    maxDrift: max('drift'),
    maxSeam: max('seams'),
    maxGap: max(
      'gap',
      series.filter((s) => s.contact),
    ),
    series,
  }
}

export async function openStage() {
  const bundle = await build({
    entryPoints: [
      fileURLToPath(new URL('../../src/film/player.ts', import.meta.url)),
    ],
    write: false,
    bundle: true,
    format: 'iife',
    globalName: 'm84',
    platform: 'browser',
  })
  const browser = await chromium.launch({ args: ['--disable-partial-raster'] })
  try {
    const page = await browser.newPage({
      viewport: { width: 1920, height: 1080 },
      deviceScaleFactor: 1,
    })
    const errors: string[] = []
    page.on('pageerror', (e) => errors.push(e.message))
    await page.route('**/*', (route) => route.abort())
    await page.setContent(
      '<style>*{margin:0}#shot{width:1920px;height:1080px}</style><main id="shot"></main>',
    )
    await page.addScriptTag({ content: bundle.outputFiles[0]!.text })
    const capture = async (
      film: FilmProject,
      marks: Record<string, Landmark>,
      dir?: string,
      at?: number[],
    ) => {
      if (film.shots.length !== 1) throw Error('One shot per trial')
      const { durationFrames: n, motionStartFrame: start = 0 } = film.shots[0]!
      const width = ['Switch', 'Revelation'].includes(film.shots[0]!.id)
        ? 1920
        : 960
      await page.setViewportSize({ width, height: (width * 9) / 16 })
      await page.evaluate((w) => {
        document.getElementById('shot')!.style.cssText =
          'width:' + w + 'px;height:' + (w * 9) / 16 + 'px'
      }, width)
      if (dir) mkdirSync(dir, { recursive: true })
      await page.evaluate(async (f) => {
        window.film?.destroy()
        window.film = await window.m84.createFilm(
          document.getElementById('shot')!,
          f,
          { respectReducedMotion: false, observeVisibility: false },
        )
      }, film)
      const rows: Row[] = []
      const seek = async (frame: number) =>
        page.evaluate(
          async ({ time, marks }) => {
            await window.film.seek(time)
            // Match film render --fresh-svg before reading the composed pose.
            for (const svg of Array.from(
              document.querySelectorAll('#shot svg'),
            )) {
              if (svg.parentElement?.closest('svg')) continue
              const parent = svg.parentNode!,
                sibling = svg.nextSibling
              svg.remove()
              parent.insertBefore(svg, sibling)
            }
            const points: Record<string, Point> = {}
            for (const [key, [id, p]] of Object.entries(marks)) {
              const el = document.getElementById(
                id,
              ) as SVGGraphicsElement | null
              const m = el?.getScreenCTM()
              if (!m) throw Error('Missing landmark ' + id)
              const { x, y } = new DOMPoint(...p).matrixTransform(m)
              if (!Number.isFinite(x + y)) throw Error('Nonfinite mark ' + id)
              points[key] = [x, y]
            }
            return points
          },
          { time: (frame - start) / film.fps, marks },
        )
      for (const frame of at ??
        Array.from({ length: n }, (_, i) => start + i)) {
        const points = await seek(frame)
        const png = dir
          ? await page.screenshot({ path: join(dir, frame + '.png') })
          : undefined
        rows.push({ frame, points, ...(png ? { hash: digest(png) } : {}) })
      }
      const repeat = [
        rows.at(-1)!,
        rows[0]!,
        rows[Math.floor(rows.length / 2)]!,
      ]
      for (const r of repeat) {
        const back = await seek(r.frame)
        if (JSON.stringify(back) !== JSON.stringify(r.points))
          throw Error('Coordinate mismatch ' + r.frame)
        if (r.hash) {
          const trial = await page.screenshot()
          if (r.hash !== digest(trial)) {
            writeFileSync(join(dir!, 'mismatch-' + r.frame + '.png'), trial)
            throw Error('Seek mismatch ' + r.frame)
          }
        }
      }
      const diagnostics = await page.evaluate(() => window.film.diagnostics)
      if (errors.length || diagnostics.length)
        throw Error(JSON.stringify([errors, diagnostics]))
      return rows
    }
    return { capture, version: browser.version(), close: () => browser.close() }
  } catch (e) {
    await browser.close()
    throw e
  }
}
