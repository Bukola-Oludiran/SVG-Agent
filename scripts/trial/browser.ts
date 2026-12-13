import type { Page } from '@playwright/test'
import type { FilmProject } from '../../src/film/core'
import { totalFrames } from '../../src/film/core'
import type { Brief } from './fixtures'
import { digest } from '../../src/project/exchange'
import assert from 'node:assert/strict'

export async function loadFilm(page: Page, film: FilmProject) {
  await page.evaluate(
    async (film) => (window as any).filmCapture.load(film),
    film,
  )
}

export async function probe(
  page: Page,
  film: FilmProject,
  frame: number,
  target: string,
) {
  await loadFilm(page, film)
  const mark = await page.evaluate(
    async ({ frame, target }) => {
      const api = (window as any).filmCapture
      await api.seek(frame / 24)
      const node = Array.from(
        document.querySelectorAll<SVGGraphicsElement>('#stage [id]'),
      ).find(
        (n) => n.id === target && getComputedStyle(n).visibility === 'visible',
      )!
      const { a, b, c, d, e, f } = node.getScreenCTM()!
      node.dataset.trial = 'selected'
      return [a, b, c, d, e, f]
    },
    { frame, target },
  )
  const image = await page.screenshot()
  await page
    .locator('[data-trial="selected"]')
    .evaluate((el) => el.setAttribute('visibility', 'hidden'))
  const protectedHash = digest(await page.screenshot())
  return { image, protectedHash, mark }
}

export function compareProbe(
  before: Awaited<ReturnType<typeof probe>>,
  after: Awaited<ReturnType<typeof probe>>,
) {
  assert.equal(
    before.protectedHash,
    after.protectedHash,
    'Pixels changed with edited part hidden',
  )
  assert.deepEqual(before.mark, after.mark, 'Target transform changed')
  assert.notEqual(digest(before.image), digest(after.image), 'Invisible edit')
  return { protectedHash: after.protectedHash, frameHash: digest(after.image) }
}

export async function checkGrip(
  page: Page,
  brief: Brief,
  film: FilmProject,
  delayed: boolean,
) {
  const grip = brief.grip
  if (!grip) return
  await loadFilm(page, film)
  const result = await page.evaluate(
    async ({ grip, count, end }) => {
      const api = (window as any).filmCapture
      const stage = document.getElementById('stage')!
      if (
        stage.clientWidth !== 1280 ||
        stage.clientHeight !== 720 ||
        devicePixelRatio !== 1
      )
        throw Error('Unexpected reference viewport')
      const samples: number[][] = []
      let maxGap = 0,
        maxDrift = 0,
        checks = 0
      const times: number[] = []
      for (const reverse of [false, true]) {
        for (let i = 0; i < count; i++) {
          const frame = reverse ? count - i - 1 : i
          const start = performance.now()
          await api.seek(frame / 24)
          const [a, b] = [grip.hand, grip.prop].map(([id, x, y]) => {
            const node = Array.from(
              stage.querySelectorAll<SVGGraphicsElement>('[id]'),
            ).find(
              (n) =>
                n.id === id && getComputedStyle(n).visibility === 'visible',
            )!
            const p = new DOMPoint(x, y).matrixTransform(node.getScreenCTM()!)
            return [p.x, p.y]
          }) as [[number, number], [number, number]]
          if (!reverse && i >= 12) times.push(performance.now() - start)
          const coords = [...a, ...b]
          if (reverse)
            coords.forEach((v, j) => {
              maxDrift = Math.max(maxDrift, Math.abs(v - samples[frame]![j]!))
            })
          else samples.push(coords)
          if (frame >= 48 && frame < end) {
            maxGap = Math.max(maxGap, Math.hypot(a[0] - b[0], a[1] - b[1]))
            checks++
          }
        }
      }
      times.sort((a, b) => a - b)
      const travel =
        Math.max(...samples.map((s) => s[3]!)) -
        Math.min(...samples.map((s) => s[3]!))
      return {
        maxGap,
        maxDrift,
        checks,
        travel,
        frames: count,
        p95SeekMs: times[Math.ceil(times.length * 0.95) - 1],
        seekSamples: times.length,
      }
    },
    { grip, count: totalFrames(film), end: delayed ? 126 : 120 },
  )
  assert.ok(
    result.maxGap <= 1 &&
      result.maxDrift <= 1e-5 &&
      result.travel > 30 &&
      result.checks === (delayed ? 156 : 144),
    JSON.stringify(result),
  )
  return result
}
