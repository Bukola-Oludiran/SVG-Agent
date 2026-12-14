import { test, expect } from '@playwright/test'
import base from '../examples/acting/fox-poses.film.json' with { type: 'json' }
import sheet from '../examples/acting/fox-poses.acting.json' with { type: 'json' }

test.use({ launchOptions: { args: ['--disable-partial-raster'] } })
test('scrub a closed drawing, make a wink, apply it and restore both eyes offline', async ({
  page,
  context,
}) => {
  await page.goto('/film.html')
  await page.waitForFunction(() => !!(window as any).filmCapture)
  await context.setOffline(true)
  await page.evaluate((f) => (window as any).filmCapture.load(f), base)
  await page.locator('#acting summary').click()
  const el = (name: string) => page.locator('#act-' + name)
  await el('open').setInputFiles({
    name: 'fox.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(sheet)),
  })
  await expect(el('apply')).toBeEnabled()
  const eyes = async () =>
    el('pose').evaluate((element) => {
      const svg = Array.from(element.querySelectorAll('svg')).find(
        (s) => getComputedStyle(s).visibility === 'visible',
      )!
      return [0, 1].map((side) => {
        const active = Array.from(
          svg.querySelectorAll('#lid' + side + ' > g'),
        ).filter((g) => Number(getComputedStyle(g).opacity) > 0)
        return {
          count: active.length,
          interiors: active[0]!.querySelectorAll('[clip-path]').length,
        }
      })
    })
  const closed = { count: 1, interiors: 0 },
    open = { count: 1, interiors: 1 }
  await el('see').click()
  await expect(el('drawings')).toContainText('Right · closed (24/24)')
  await expect.poll(eyes).toEqual([closed, closed])
  await el('scrub').press('ArrowRight')
  await expect.poll(eyes).toEqual([open, open])
  await el('scrub').press('ArrowLeft')
  await expect.poll(eyes).toEqual([closed, closed])
  await el('apply').click()
  await expect(el('undo')).toBeEnabled()
  await el('eye').selectOption('left')
  await el('see').click()
  await expect(el('apply')).toBeEnabled()
  await expect.poll(eyes).toEqual([closed, open])
  await el('apply').click()
  await expect(el('undo')).toBeEnabled()
  await el('undo').click()
  await expect(el('eye')).toHaveValue('both')
  await el('see').click()
  await expect(el('apply')).toBeEnabled()
  await expect.poll(eyes).toEqual([closed, closed])
})
