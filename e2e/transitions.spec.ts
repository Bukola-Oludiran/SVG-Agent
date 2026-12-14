import { test, expect, type Page } from '@playwright/test'
import { buildSync } from 'esbuild'
import { execFileSync } from 'node:child_process'
import { pathToFileURL } from 'node:url'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { FilmController, FilmOptions } from '../src/film/player'
import picture from '../examples/transitions/lens.film.json' with { type: 'json' }
import recipe from '../examples/transitions/lens.transitions.json' with { type: 'json' }

declare global {
  interface Window {
    lens: FilmController
    mountLens: (opts: FilmOptions) => Promise<FilmController>
  }
}
async function setup(page: Page) {
  const script = buildSync({
    stdin: {
      contents: `import {createFilm} from './src/film/player'
 window.mountLens=async opts=>window.lens=await createFilm(document.body,${JSON.stringify(picture)},opts)`,
      resolveDir: process.cwd(),
    },
    bundle: true,
    write: false,
  }).outputFiles[0]!.text
  await page.setContent(
    '<style>body{width:100vw;height:100vh;margin:0;background:#00ff00}</style>',
  )
  await page.addScriptTag({ content: script })
}
for (const width of [320, 640])
  for (const span of [5, 11])
    for (const kind of ['match', 'dissolve', 'mask']) {
      test(`${kind} at ${width}px across ${span} frames`, async ({ page }) => {
        await page.setViewportSize({ width, height: (width * 9) / 16 })
        await setup(page)
        const r = recipe.transitions[0]!,
          frames = kind === 'match' ? 0 : span
        const plan = {
          ...recipe,
          transitions: [
            {
              ...r,
              kind,
              frames,
              handles: {
                head: Math.floor(frames / 2),
                tail: Math.ceil(frames / 2),
              },
              mask: kind === 'mask' ? r.mask : undefined,
            },
          ],
        }
        await page.evaluate(async (transitions) => {
          await window.mountLens({ transitions })
        }, plan)
        const radius = (span - 1) / 2
        const results = new Map<number, Buffer>()
        for (const d of [
          -radius - 1,
          -radius,
          0,
          radius,
          radius + 1,
          0,
          -radius,
        ]) {
          const count = await page.evaluate(async (frame) => {
            await window.lens.seek(frame / 24)
            return window.lens.mountedScenes
          }, 48 + d)
          expect(count).toBe(Math.abs(d) <= radius && frames ? 2 : 1)
          const png = await page.screenshot()
          const previous = results.get(d)
          if (previous && !png.equals(previous)) {
            // Chromium can re-rasterize a few antialiased circle-edge pixels
            // when an SVG is mounted again at 2x. Require exact plate pixels.
            const delta = await page.evaluate(
              async (pair) => {
                async function pixels(data: string) {
                  const image = new Image()
                  image.src = 'data:image/png;base64,' + data
                  await image.decode()
                  const canvas = document.createElement('canvas')
                  canvas.width = image.width
                  canvas.height = image.height
                  const ctx = canvas.getContext('2d')!
                  ctx.drawImage(image, 0, 0)
                  return ctx.getImageData(0, 0, image.width, image.height).data
                }
                const a = await pixels(pair[0]!),
                  b = await pixels(pair[1]!)
                let changed = 0,
                  max = 0
                for (let i = 0; i < a.length; i += 4) {
                  if (
                    a[i] === b[i] &&
                    a[i + 1] === b[i + 1] &&
                    a[i + 2] === b[i + 2] &&
                    a[i + 3] === b[i + 3]
                  )
                    continue
                  if ((!a[i + 1] && !b[i + 1]) || a[i + 3] !== b[i + 3])
                    throw Error('Plate or coverage changed')
                  changed++
                  for (let j = 0; j < 3; j++)
                    max = Math.max(max, Math.abs(a[i + j]! - b[i + j]!))
                }
                return { changed, max }
              },
              [png.toString('base64'), previous.toString('base64')],
            )
            expect(delta.changed).toBeLessThanOrEqual(4)
            expect(delta.max).toBeLessThanOrEqual(12)
          }
          results.set(d, png)
          const colors = await page.evaluate(async (data) => {
            const img = new Image()
            img.src = 'data:image/png;base64,' + data
            await img.decode()
            const c = document.createElement('canvas')
            c.width = img.width
            c.height = img.height
            const ctx = c.getContext('2d')!
            ctx.drawImage(img, 0, 0)
            return [0.25, 0.5, 0.75].map((x) =>
              Array.from(
                ctx.getImageData(c.width * x, c.height / 2, 1, 1).data,
              ),
            )
          }, png.toString('base64'))
          for (const [i, pixel] of colors.entries()) {
            const alpha =
              d < 0
                ? 0
                : d > 0 || kind === 'match'
                  ? 1
                  : kind === 'dissolve'
                    ? 0.5
                    : i === 1
                      ? 0
                      : 1
            const target = [128 * (1 - alpha), 0, 128 * alpha, 255]
            pixel.forEach((v, j) =>
              expect(Math.abs(v - target[j]!)).toBeLessThanOrEqual(2),
            )
          }
        }
      })
    }
test('single-scene fallback needs approval', async ({ page }) => {
  await setup(page)
  const result = await page.evaluate(async (plan) => {
    try {
      await window.mountLens({ transitions: plan, maxScenes: 1 })
      return 'accepted'
    } catch (e) {
      return String(e)
    }
  }, recipe)
  expect(result).toContain('unsupported')
  expect(
    await page.evaluate(
      async (plan) => {
        const p = await window.mountLens({ transitions: plan, maxScenes: 1 })
        await p.seek(2)
        return [p.transitionFallback, p.mountedScenes]
      },
      {
        ...recipe,
        transitions: [{ ...recipe.transitions[0], fallback: 'reviewed-cut' }],
      },
    ),
  ).toEqual([true, 1])
})
test('Film Studio shows handles and a cue sheet before an A/B preview', async ({
  page,
}) => {
  await page.goto('/film.html')
  await page
    .locator('#open')
    .setInputFiles('examples/transitions/lens.film.json')
  await expect(page.locator('#title')).toHaveText(picture.title)
  await page.locator('#transitions').click()
  const dialog = page.locator('dialog[open]')
  await dialog.locator('#kind').selectOption('dissolve')
  await dialog.locator('#check').click()
  await expect(dialog.locator('#sheet')).toContainText('84 frames')
  await dialog.locator('#timing').selectOption('fixed')
  await dialog.locator('#check').click()
  await expect(dialog.locator('#status')).toContainText('handle')
  for (const name of ['head', 'tail'])
    await dialog.locator('#' + name).fill('6')
  await dialog.locator('#check').click()
  await expect(dialog.locator('#sheet')).toContainText('96 frames')
  await dialog.locator('#effect').click()
  await expect(dialog.locator('[data-shot]')).toHaveCount(2)
  await dialog.locator('#cut').click()
  await expect(dialog.locator('[data-shot]')).toHaveCount(1)
  await dialog.getByText('Return to film').click()
  await expect(page.locator('#stage svg')).toHaveCount(2)
})
test('offline player uses the editable film and versioned plan', async ({
  page,
}, info) => {
  const dir = info.outputPath('offline')
  execFileSync(process.execPath, [
    '--import',
    'tsx',
    'scripts/transitions.mts',
    'examples/transitions/lens.film.json',
    'examples/transitions/lens.transitions.json',
    dir,
  ])
  const read = (file: string) =>
    JSON.parse(readFileSync(join(dir, file), 'utf8'))
  expect(read('manifest.json').player).toBe('two-shot-1')
  expect(read('cue-sheet.json').frames).toBe(96)
  await page.context().setOffline(true)
  await page.goto(pathToFileURL(join(dir, 'index.html')).href)
  await expect(page.locator('[data-shot]')).toHaveCount(2)
  await page.locator('#next').click()
  await expect(page.locator('output')).toContainText('49 / 95')
})
