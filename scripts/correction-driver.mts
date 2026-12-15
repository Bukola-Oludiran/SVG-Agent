import { chromium } from '@playwright/test'
import { build } from 'esbuild'
import { fileURLToPath } from 'node:url'
import { createHash } from 'node:crypto'
import { type FilmProject, evaluateFilm } from '../src/film/core'
import { inspectSequence } from '../src/film/continuity/inspect'
import { inside } from '../src/film/visual-review'
import { observedSnow, type Driver, type Row, type Target } from '../src/film/correction'
import { measureCrop } from '../src/illustration/benchmark'
import type * as Browser from '../src/film/correction-browser'

declare global {
  interface Window {
    correction: typeof Browser
  }
}
type RecordFrame = { png: string; hidden: Map<string, string> }
const hash = (s: string) => createHash('sha256').update(s, 'base64').digest('hex')
export async function openDriver(width: number, height: number) {
  const bundle = await build({
    entryPoints: [fileURLToPath(new URL('../src/film/correction-browser.ts', import.meta.url))],
    write: false,
    bundle: true,
    platform: 'browser',
    format: 'iife',
    globalName: 'correction',
  })
  const browser = await chromium.launch({ args: ['--disable-partial-raster'] })
  try {
    const page = await browser.newPage({
      viewport: { width, height },
      deviceScaleFactor: 1,
      offline: true,
      serviceWorkers: 'block',
    })
    await page.setContent('<body style="margin:0;width:100vw;height:100vh"></body>')
    await page.addScriptTag({ content: bundle.outputFiles[0]!.text })
    const cdp = await page.context().newCDPSession(page)
    const shots = new WeakMap<FilmProject, Map<number, RecordFrame>>()
    let renders = 0
    async function capture() {
      renders++
      return (await cdp.send('Page.captureScreenshot', { format: 'png', optimizeForSpeed: true })).data
    }
    function frame(film: FilmProject, f: number) {
      const result = shots.get(film)?.get(f)
      if (!result) throw Error('Missing verification frame ' + f)
      return result
    }
    const snapshots = new WeakMap<Row[], Map<number, RecordFrame>>()
    const driver: Driver = {
      async scan(film, plan, frames, previous) {
        if (width !== film.width || height !== film.height) throw Error('Viewport changed')
        await page.evaluate((film) => window.correction.mount(film), film)
        const continuity = plan.sequence ? inspectSequence(film, plan.sequence).findings : []
        const out = previous?.filter((r) => !frames.includes(r.frame)) ?? []
        const images = new Map<number, RecordFrame>(previous ? snapshots.get(previous) : undefined)
        shots.set(film, images)
        for (const f of frames) {
          const checks = plan.targets.filter((t) => inside(f, t.range))
          const starts = checks.filter((t) => t.detector.kind === 'jump')
          const points = new Map<string, number[]>()
          if (starts.length) {
            await page.evaluate((frame) => window.correction.seek(frame), f - 1)
            for (const t of starts)
              points.set(t.id, await page.evaluate((t) => window.correction.landmarks(t)[0]!, t))
          }
          await page.evaluate((f) => window.correction.seek(f), f)
          const png = await capture()
          const hidden = new Map<string, string>()
          images.set(f, { png, hidden })
          for (const t of checks) {
            const d = t.detector
            const positions = await page.evaluate((t) => window.correction.landmarks(t), t)
            await page.evaluate(
              (t) => window.correction.isolate(t.source, t.shot, 'without', t.detector.kind === 'snow'),
              t,
            )
            const minus = await capture()
            hidden.set(t.id, minus)
            await page.evaluate(() => window.correction.reset())
            let value: number
            if (d.kind === 'empty' || d.kind === 'leak' || d.kind === 'snow') {
              const pixels = await page.evaluate(
                ({ png, minus, crop }) => window.correction.contribution(png, minus, crop),
                { png, minus, crop: t.crop },
              )
              value =
                d.kind === 'leak'
                  ? pixels
                  : d.kind === 'empty'
                    ? Number(!pixels)
                    : Number(
                        !pixels ||
                          !observedSnow(film, t, f) ||
                          continuity.some((i) => i.shot === t.shot && i.rule === d.rule),
                      )
            } else {
              const a = positions[0]!,
                b = positions[1] ?? points.get(t.id)!
              const distance = Math.hypot(a[0] - b[0]!, a[1] - b[1]!)
              const zoom = evaluateFilm(film, f).camera.scale
              value = d.kind === 'shrink' ? Math.max(0, d.minimum - distance / zoom) : distance
            }
            out.push({ id: t.id, frame: f, value, image: hash(png) })
          }
        }
        snapshots.set(out, images)
        return out
      },
      async compare(before, after, t, frames) {
        const result = []
        for (const f of frames) {
          const a = frame(before, f),
            b = frame(after, f)
          const active = inside(f, t.range)
          const box =
            active || (t.detector.kind === 'snow' && t.dependents.includes(evaluateFilm(after, f).shotId))
          const counts =
            a.png === b.png
              ? { changed: 0, protected: 0 }
              : await page.evaluate(({ a, b, t, lock }) => window.correction.compare(a, b, t, lock), {
                  a: a.png,
                  b: b.png,
                  t,
                  lock: !box,
                })
          if (active && a.hidden.get(t.id) !== b.hidden.get(t.id)) {
            const layer = await page.evaluate(({ a, b, t }) => window.correction.compare(a, b, t, true), {
              a: a.hidden.get(t.id)!,
              b: b.hidden.get(t.id)!,
              t,
            })
            counts.protected += layer.changed
          }
          result.push({ frame: f, ...counts })
        }
        return result
      },
    }
    async function plate(film: FilmProject, t: Target, f: number) {
      const image = frame(film, f),
        minus = image.hidden.get(t.id)!
      const local = evaluateFilm(film, f).localFrame
      const neighbor = shots.get(film)?.get(local ? f - 1 : f + 1)?.png ?? image.png
      const { raw, ...modes } = await page.evaluate(
        ({ a, b, other, crop }) => window.correction.plates(a, b, other, crop),
        { a: image.png, b: minus, other: neighbor, crop: t.crop },
      )
      const thumbnail = await page.evaluate((png) => window.correction.resize(png, 320), image.png)
      const stats = measureCrop(
        { bytes: Buffer.from(raw, 'base64'), width: t.crop[2], height: t.crop[3] },
        [0, 0, 1, 1],
      ).stats
      return { modes: { ...modes, thumbnail: thumbnail.png }, stats }
    }
    return {
      driver,
      frame,
      plate,
      stats: () => ({ chromium: browser.version(), renders, width, height }),
      close: () => browser.close(),
    }
  } catch (e) {
    await browser.close()
    throw e
  }
}
