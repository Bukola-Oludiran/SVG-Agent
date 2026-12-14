import { chromium } from '@playwright/test'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'
import { compileDepth } from '../src/film/depth'
import { parseFilm } from '../src/film/core'

const [dir, html, baseline] = process.argv.slice(2)
if (!dir || !html)
  throw Error('Supply the study directory and packaged film.html')
const read = (name: string) =>
  JSON.parse(readFileSync(join(dir, name + '.json'), 'utf8'))
const browser = await chromium.launch({ args: ['--disable-partial-raster'] })
try {
  const page = await browser.newPage({
    offline: true,
    viewport: { width: 1920, height: 1080 },
  })
  await page.goto(pathToFileURL(html).href)
  await page.waitForFunction(() => !!(window as any).filmCapture?.player)
  await page.addStyleTag({
    content:
      'body,main{margin:0;padding:0;max-width:none}main>*:not(#stage){display:none!important}#stage{border:0;box-shadow:none}',
  })
  await page.addScriptTag({ content: 'window.__name=fn=>fn' })
  const open = async (name: string) => {
    const film = parseFilm(read(name))
    await page.setViewportSize({ width: film.width, height: film.height })
    await page.evaluate((f) => (window as any).filmCapture.load(f), film)
    return film.shots[0]!.durationFrames
  }
  const verify = async (name: string) => {
    const count = await open(name)
    const report = await page.evaluate(async (count) => {
      const api = (window as any).filmCapture
      const uncovered: number[] = []
      const positions: number[][] = []
      for (let i = 0; i < count * 2; i++) {
        const f = i < count ? i : count * 2 - i - 1
        await api.seek(f / api.project.fps)
        const box = (id: string) =>
          document.querySelector('#stage #' + id)!.getBoundingClientRect()
        const sky = box('skyPlate')
        if (
          i < count &&
          (sky.left > 0.001 ||
            sky.top > 0.001 ||
            sky.right < innerWidth - 0.001 ||
            sky.bottom < innerHeight - 0.001)
        )
          uncovered.push(f)
        const current = [
          'ridge0',
          'cloudbank',
          'cliffs',
          'carrier',
          'nearCranes',
        ].map((id) => box('plane-' + id).x)
        if (i < count) positions.push(current)
        else if (
          current.some((x, j) => Math.abs(x - positions[f]![j]!) > 0.001)
        )
          throw Error('Reverse mismatch ' + f)
      }
      const distance = positions[0]!.map(
        (x, i) => x - positions[count - 1]![i]!,
      )
      return {
        uncovered,
        reverseFrames: count,
        ridge: distance[0]!,
        clouds: distance[1]!,
        pines: distance[2]!,
      }
    }, count)
    assert.ok(report.pines > report.clouds && report.clouds > report.ridge)
    return report
  }
  const wide = await verify('film.project')
  const short = await verify('short.film')
  const crop = await verify('crop.film')
  assert.deepEqual(wide.uncovered, [])
  assert.deepEqual(crop.uncovered, [])
  assert.ok(short.uncovered.length)
  assert.deepEqual(
    short.uncovered,
    read('short.coverage').gaps.map((g: { frame: number }) => g.frame),
  )
  await page.evaluate(() => (window as any).filmCapture.seek(5.4))
  await page.locator('#stage').screenshot({ path: join(dir, 'crop.png') })
  // Compare a neutral pan, lens, haze and local placement with the same
  // unwrapped drawing. Keep the animated children and the nonzero shot offset.
  const source = parseFilm(read('source.film'))
  source.shots[0]!.camera = [{ frame: 0, x: 960, y: 540, scale: 1 }]
  const plan = read('depth')
  for (const layer of plan.layers) {
    layer.haze = 0
    delete layer.local
  }
  const flat = compileDepth(source, plan).film
  await page.setViewportSize({ width: 1920, height: 1080 })
  const capture = async (f: typeof source) => {
    await page.evaluate((f) => (window as any).filmCapture.load(f), f)
    const images = []
    for (const frame of [0, 96, 191]) {
      await page.evaluate(
        (t) => (window as any).filmCapture.seek(t),
        frame / source.fps,
      )
      images.push(await page.locator('#stage').screenshot())
    }
    return images
  }
  const original = await capture(source),
    projected = await capture(flat)
  const identical = projected.map((img, i) => img.equals(original[i]!))
  assert.ok(identical.every(Boolean), 'Stationary projection changed pixels')
  let originalWideMatch: boolean | null = null
  if (baseline) {
    const bell = parseFilm(JSON.parse(readFileSync(baseline, 'utf8')))
    // Isolate the second-half pose from the original reveal and lens.
    bell.shots = source.shots
    await page.evaluate((f) => (window as any).filmCapture.load(f), bell)
    const prior = await page.locator('#stage').screenshot()
    originalWideMatch = prior.equals(projected[0]!)
    assert.ok(originalWideMatch, 'Original wide composition changed')
  }
  const result = {
    originalWideMatch,
    wide,
    crop,
    short,
    stationaryFrames: [0, 96, 191],
    identical,
  }
  writeFileSync(join(dir, 'verification.json'), JSON.stringify(result, null, 2))
  console.log(result)
} finally {
  await browser.close()
}
