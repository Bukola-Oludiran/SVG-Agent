import { chromium } from '@playwright/test'
import { pathToFileURL } from 'node:url'
import { readFileSync } from 'node:fs'
import { parseFilm, totalFrames, type FilmProject } from '../src/film/core'

const [player, reference] = process.argv.slice(2)
if (!player || !reference)
  throw Error('Supply packaged film.html and original film.project.json')
const film = parseFilm(JSON.parse(readFileSync(reference, 'utf8')))
if (totalFrames(film) !== 384 || film.fps !== 24)
  throw Error('Expected the original 384-frame short')
const browser = await chromium.launch({ args: ['--disable-partial-raster'] })
try {
  const page = await browser.newPage({ offline: true })
  await page.goto(pathToFileURL(player).href)
  await page.waitForFunction(() => !!(window as any).filmCapture?.player)
  const errors = await page.evaluate(async (original) => {
    const api = (window as any).filmCapture as {
      load: (f: FilmProject) => Promise<void>
      seek: (seconds: number) => Promise<void>
    }
    const targets = [
      'leviathan',
      'wing',
      'distantFin',
      'peduncle',
      'flukes',
      'iris',
      'fringe',
      'pendant',
    ]
    // Compare document matrices. The two films intentionally have different cameras.
    const current: number[][][] = []
    const previous: number[][][] = []
    for (const frames of [current, previous]) {
      if (frames === previous) await api.load(original)
      for (let frame = 0; frame < 384; frame++) {
        await api.seek(frame / 24)
        const svg = Array.from(
          document.querySelectorAll<SVGSVGElement>('#stage svg'),
        ).find((s) => getComputedStyle(s).visibility === 'visible')
        if (!svg) throw Error('Missing stage at ' + frame)
        const ref = svg.getScreenCTM()!.inverse()
        frames.push(
          targets.map((id) => {
            const node = svg.querySelector<SVGGraphicsElement>('#' + id)
            if (!node) throw Error('Missing ' + id)
            const m = ref.multiply(node.getScreenCTM()!)
            return [m.a, m.b, m.c, m.d, m.e, m.f]
          }),
        )
      }
    }
    return targets.map((id, i) => {
      let max = 0,
        frame = 0
      for (let f = 0; f < 384; f++) {
        const delta = Math.max(
          ...current[f]![i]!.map((n, k) => Math.abs(n - previous[f]![i]![k]!)),
        )
        if (!Number.isFinite(delta)) throw Error('Invalid pose at ' + f)
        if (delta > max) {
          max = delta
          frame = f
        }
      }
      return { id, max, frame }
    })
  }, film)
  const tolerance = 1e-6
  console.log(
    JSON.stringify(
      {
        frames: 384,
        metric:
          'Maximum absolute difference per document transform matrix coefficient',
        tolerance,
        errors,
      },
      null,
      2,
    ),
  )
  if (errors.some((e) => e.max > tolerance)) throw Error('Whale motion changed')
} finally {
  await browser.close()
}
