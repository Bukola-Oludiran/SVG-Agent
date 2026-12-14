import { test, expect } from '@playwright/test'
import film from '../examples/acting/fox.film.json' with { type: 'json' }
import sheet from '../examples/acting/fox.acting.json' with { type: 'json' }

test.use({ launchOptions: { args: ['--disable-partial-raster'] } })

test('preview a blink and wink offline, scrub, change one lid and save the edit', async ({
  page,
  context,
}) => {
  await page.goto('/film.html')
  await page.waitForFunction(() => !!(window as any).filmCapture)
  await context.setOffline(true)
  await page.evaluate((f) => (window as any).filmCapture.load(f), film)
  await page.locator('#acting summary').click()
  const el = (name: string) => page.locator('#act-' + name)
  await el('open').setInputFiles({
    name: 'fox.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(sheet)),
  })
  await expect(el('apply')).toBeEnabled()
  await el('see').click()
  await expect(el('time')).toHaveText('8')
  const covered = async (i: number) => {
    // Restrict comparisons to the socket. Unrelated scenery can repaint on scroll.
    const eye = el('pose')
      .locator('#lid' + i + ' > ellipse:visible')
      .first()
    const original = await eye.screenshot()
    const tag = await page.addStyleTag({
      content: '#act-pose #pupil' + i + '{opacity:0!important}',
    })
    const hidden = await eye.screenshot()
    await tag.evaluate((el) => (el as HTMLStyleElement).remove())
    return original.equals(hidden)
  }
  expect(await covered(0)).toBe(true)
  expect(await covered(1)).toBe(true)
  await el('eye').selectOption('right')
  await el('hold').fill('3')
  await expect(el('apply')).toBeDisabled()
  await el('see').click()
  await expect(el('apply')).toBeEnabled()
  expect(await covered(0)).toBe(false)
  expect(await covered(1)).toBe(true)
  await el('scrub').press('ArrowRight')
  await expect(el('time')).toHaveText('9')
  expect(await covered(1)).toBe(true)
  await el('blink').selectOption('1')
  await el('see').click()
  await expect(el('note')).toContainText('Blink suppressed at frame 20')
  await el('add').click()
  await expect(el('blink').locator('option')).toHaveCount(6)
  await el('remove').click()
  await expect(el('blink').locator('option')).toHaveCount(5)
  await el('face').selectOption('tired')
  await el('left-upper').fill('70')
  await expect(el('left-upper-out')).toHaveText('70%')
  await expect(el('right-upper-out')).toHaveText('63%')
  await el('lid-reset').click()
  await expect(el('left-upper-out')).toHaveText('63%')
  await el('right-lower').fill('40')
  await el('preview').click()
  await el('apply').click()
  await expect(el('save')).toBeEnabled()
  const saved = page.waitForEvent('download')
  await el('save').click()
  const download = await saved
  const { readFileSync } = await import('node:fs')
  const data = JSON.parse(readFileSync(await download.path(), 'utf8'))
  expect(data.blinks[0]).toMatchObject({
    frame: 8,
    eye: 'right',
    holdFrames: 3,
  })
  expect(data.beats[2].override.eyes).toEqual({ right: { lower: 0.4 } })
})
