import { chromium } from '@playwright/test'
import { readFileSync, writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { join } from 'node:path'
import assert from 'node:assert/strict'
import { secondarySchema } from '../src/motion/secondary'
import { parseFilm, totalFrames } from '../src/film/core'

const [dir, html] = process.argv.slice(2)
if (!dir || !html)
  throw Error('Supply the study directory and packaged film.html')
const read = (id: string) =>
  JSON.parse(readFileSync(join(dir, id + '.json'), 'utf8'))
const film = parseFilm(read('film.project'))
assert.equal(totalFrames(film), 336)
const swings = secondarySchema.parse(read('ornaments.secondary')).swings
const flight = secondarySchema.parse(read('cranes.secondary')).flight!
assert.equal(swings.length, 16)
assert.equal(flight.wings.length, 10)
const browser = await chromium.launch()
try {
  const page = await browser.newPage({
    offline: true,
    viewport: { width: 1920, height: 1440 },
  })
  await page.goto(pathToFileURL(html).href)
  await page.waitForFunction(
    () => !!(window as any).filmCapture?.player,
    null,
    { timeout: 10000 },
  )
  await page.addStyleTag({
    content:
      'body,main{margin:0;padding:0;max-width:none}main>*:not(#stage){display:none!important}#stage{width:1920px;height:1440px;border:0;box-shadow:none}',
  })
  await page.addScriptTag({ content: 'window.__name = fn => fn;' })
  const report = await page.evaluate(
    async ({ swings, flight }) => {
      const api = (window as any).filmCapture
      const seen: string[] = []
      const drift: Record<string, number> = {}
      const projected: number[] = []
      let settle = 0,
        swing = 0
      for (let k = 0; k < 672; k++) {
        const f = k < 336 ? k : 671 - k
        await api.seek(f / 24)
        const svg = Array.from(document.querySelectorAll('#stage svg')).find(
          (s) => getComputedStyle(s).visibility === 'visible',
        )!
        const matrices: string[] = []
        const check = (id: string, x: number, y: number) => {
          const g = svg.querySelector<SVGGElement>('#' + id)!
          const m = g.getScreenCTM()!,
            parent = (
              g.parentElement as unknown as SVGGraphicsElement
            ).getScreenCTM()!
          const a = new DOMPoint(x, y).matrixTransform(m),
            b = new DOMPoint(x, y).matrixTransform(parent)
          const error = Math.hypot(a.x - b.x, a.y - b.y)
          if (!(error < 1))
            throw Error(id + ' detached by ' + error + ' at ' + f)
          drift[id] = Math.max(drift[id] ?? 0, error)
          matrices.push(
            [m.a, m.b, m.c, m.d, m.e, m.f].map((v) => v.toFixed(5)).join(','),
          )
          return m
        }
        if (f < 192) {
          for (const s of swings) {
            const group = svg.querySelector('#' + s.target)!
            const cord = group.querySelector('path')!
            const point = cord.getPointAtLength(0)
            const m = check(s.target, point.x, point.y)
            const world = Math.abs((Math.atan2(m.b, m.a) * 180) / Math.PI)
            if (f >= 186) settle = Math.max(settle, world)
            swing = Math.max(swing, world)
          }
        } else {
          for (const w of flight.wings) {
            const m = check(w.fold, 0, 0)
            check(w.shoulder, 0, 0)
            check(w.elbow, -17, 0)
            check(w.tip, -33, 0)
            const ratio = Math.hypot(m.c, m.d) / Math.hypot(m.a, m.b)
            if (!(ratio >= 0.18 && ratio <= 1.00001))
              throw Error('Invalid projected surface ' + w.fold)
            projected.push(ratio)
          }
        }
        const pose = matrices.join('|')
        if (k < 336) seen.push(pose)
        else if (seen[f] !== pose) throw Error('Reverse mismatch ' + f)
      }
      return {
        reverseFrames: seen.length,
        peakWorldDegrees: swing,
        lastSixFramesDegrees: settle,
        maxDriftPx: Math.max(...Object.values(drift)),
        drift,
        projectedAreaRange: [Math.min(...projected), Math.max(...projected)],
      }
    },
    { swings, flight },
  )
  assert.ok(report.lastSixFramesDegrees < 0.2 && report.peakWorldDegrees > 10)
  for (const [label, frame] of Object.entries({
    upstroke: 223,
    crossing: 231,
    downstroke: 239,
    recovery: 247,
    glide: 255,
  })) {
    await page.evaluate((f) => (window as any).filmCapture.seek(f / 24), frame)
    await page.locator('#stage').screenshot({ path: join(dir, label + '.png') })
  }
  writeFileSync(join(dir, 'verification.json'), JSON.stringify(report, null, 2))
  console.log({ ...report, drift: Object.keys(report.drift).length })
} finally {
  await browser.close()
}
