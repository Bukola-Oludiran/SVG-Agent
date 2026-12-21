// Probe the packaged player offline. Both landmark positions and actual paint matter.
import { chromium } from '@playwright/test'
import { join, resolve } from 'node:path'
import { writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'
const dir = resolve(process.argv[2])
const browser = await chromium.launch({ args: ['--disable-gpu'] })
try {
  const page = await browser.newPage({
    viewport: { width: 1920, height: 1080 },
  })
  const missing = []
  page.on('pageerror', (err) => missing.push(String(err)))
  page.on('requestfailed', (r) => missing.push(r.url()))
  await page.context().setOffline(true)
  await page.goto(pathToFileURL(join(dir, 'offline/film.html')).href)
  await page.waitForFunction(() => window.filmCapture?.player?.time === 0)
  await page.click('#play')
  await page.waitForFunction(() => window.filmCapture.player.time > 0.1)
  await page.click('#play')
  const rows = await page.evaluate(async () => {
    const ctl = window.filmCapture
    const values = []
    async function compare(first, end, front, a, b, back, c, d) {
      let peak = 0,
        miss = []
      for (let f = first; f < end; f++) {
        await ctl.seek(f / 24)
        const root = [...document.querySelectorAll('#stage svg')].find(
          (svg) => getComputedStyle(svg).visibility === 'visible',
        )
        const A = root.querySelector('#' + front),
          B = root.querySelector('#' + back)
        const pt = (el, x, y) =>
          new DOMPoint(x, y).matrixTransform(el.getScreenCTM())
        const p = pt(A, a, b),
          q = pt(B, c, d)
        const gap =
          (Math.hypot(p.x - q.x, p.y - q.y) * 1920) /
          root.closest('#stage').getBoundingClientRect().width
        peak = Math.max(peak, gap)
        const hit = document.elementsFromPoint(p.x, p.y)
        if (
          !hit.some((el) => A.contains(el)) ||
          !hit.some((el) => B.contains(el))
        )
          miss.push(f)
      }
      values.push({ first, end, front, back, peak, miss })
    }
    await compare(336, 421, 'violet-thumb', 499, 281, 'token', 499, 281)
    await compare(420, 504, 'thumb', 470, 302, 'token', 470, 302)
    for (const [a, b] of [
      [782, 794],
      [860, 936],
    ]) {
      await compare(a, b, 'nearhand', 20, -8, 'parcel', -88, 64)
      await compare(a, b, 'farhand', 20, -8, 'parcel', 56, 64)
    }
    for (let f of [
      1439, 1320, 1319, 1277, 1128, 1001, 936, 935, 860, 794, 793, 696, 695,
      504, 503, 336, 335, 144, 143, 0,
    ])
      await ctl.seek(f / 24)
    return values
  })
  console.log(JSON.stringify(rows), missing)
  writeFileSync(join(dir, 'contacts.json'), JSON.stringify(rows, null, 2))
  assert.equal(missing.length, 0)
  for (const r of rows) {
    assert.ok(r.peak < 0.5)
    assert.deepEqual(r.miss, [])
  }
} finally {
  await browser.close()
}
