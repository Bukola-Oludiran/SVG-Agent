import { chromium } from '@playwright/test'
import { buildSync } from 'esbuild'
import { fileURLToPath } from 'node:url'
import { evaluateFilm, type FilmProject } from '../../src/film/core'
import { inside } from '../../src/film/visual-review'
import {
  stageReport,
  type Mark,
  type StagingPlan,
  type Reading,
  type ShotFrame,
} from '../../src/film/staging'

declare global {
  interface Window {
    staging: typeof import('./browser')
  }
}
const bundle = () =>
  buildSync({
    entryPoints: [fileURLToPath(new URL('browser.ts', import.meta.url))],
    bundle: true,
    write: false,
    platform: 'browser',
    globalName: 'staging',
  }).outputFiles[0]!.text
export async function driver() {
  const browser = await chromium.launch({ args: ['--disable-partial-raster'] })
  try {
    const page = await browser.newPage({ deviceScaleFactor: 1 })
    await page.route('**/*', (r) => r.abort())
    const errors: string[] = []
    page.on('pageerror', (e) => errors.push(e.message))
    await page.setContent('<style>body{margin:0;height:100vh}</style>')
    await page.addScriptTag({ content: bundle() })
    async function mount(film: FilmProject) {
      await page.setViewportSize({ width: film.width, height: film.height })
      await page.evaluate((f) => window.staging.mount(f), film)
    }
    async function seek(frame: number) {
      await page.evaluate((f) => window.staging.seek(f), frame)
      if (errors.length) throw Error(errors.join('\n'))
    }
    const shot = async (
      clip?: { x: number; y: number; width: number; height: number },
      alpha = false,
    ) =>
      (await page.screenshot({ clip, omitBackground: alpha })).toString(
        'base64',
      )
    async function measure(
      src: string,
      m: Mark,
      frame: number,
      weather = false,
      region?: Mark,
    ): Promise<Reading> {
      const { width, height } = page.viewportSize()!
      const { center, scale, clip } = weather
        ? {
            center: [width / 2, height / 2] as [number, number],
            scale: 1,
            clip: { x: 0, y: 0, width, height },
          }
        : await page.evaluate((v) => window.staging.box(v), region ?? m)
      const data = { id: m.id, frame, center, scale }
      if (!clip) return { ...data, support: 0, changed: 0, mask: '', crop: '' }
      const isolate = (mode: 'without' | 'only') =>
        page.evaluate(
          ([target, mode, w]) =>
            window.staging.isolate(target, undefined, mode, w),
          [m.target, mode, weather] as const,
        )
      try {
        await isolate('without')
        const minus = await shot(clip)
        let only: string | undefined
        if (!weather) {
          await isolate('only')
          only = await shot(clip, true)
        }
        const pixels = await page.evaluate((v) => window.staging.pixels(v), {
          src,
          minus,
          only,
          clip,
        })
        return { ...data, ...pixels }
      } finally {
        await page.evaluate(() => window.staging.reset())
      }
    }
    async function capture(film: FilmProject, p: StagingPlan) {
      await mount(film)
      const rows: Reading[] = [],
        frames: ShotFrame[] = []
      const schedule = new Set(p.cuts.flatMap((c) => [c.frame - 1, c.frame]))
      for (const b of p.beats)
        for (let i = b.range[0]; i < b.range[1]; i++) schedule.add(i)
      for (const frame of [...schedule].sort((a, b) => a - b)) {
        await seek(frame)
        const src = await shot(),
          beat = p.beats.find((b) => inside(frame, b.range))
        const views = await page.evaluate((s) => window.staging.views(s), src)
        frames.push({ frame, shot: evaluateFilm(film, frame).shotId, ...views })
        for (const m of beat?.marks ?? []) {
          if (!inside(frame, m.range)) continue
          const r = await measure(src, m, frame),
            cue = m.exceptions.find((e) => inside(frame, e.range))
          if (cue)
            r.witness = (
              await measure(
                src,
                { ...m, target: cue.witness, rect: undefined },
                frame,
                false,
                cue.kind === 'covered' ? m : undefined,
              )
            ).changed
          rows.push(r)
        }
        if (frames.length % 25 === 0)
          console.log('Sampled', frames.length, 'of', schedule.size)
      }
      if (errors.length) throw Error(errors.join('\n'))
      return { rows, frames, ...stageReport(p, rows, film.width) }
    }
    return {
      page,
      mount,
      seek,
      shot,
      measure,
      capture,
      close: () => browser.close(),
      version: browser.version(),
    }
  } catch (e) {
    await browser.close()
    throw e
  }
}
export type Driver = Awaited<ReturnType<typeof driver>>
