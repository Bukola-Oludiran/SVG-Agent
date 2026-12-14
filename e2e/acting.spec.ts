import { test, expect } from '@playwright/test'
import film from '../examples/acting/fox.film.json' with { type: 'json' }
import sheet from '../examples/acting/fox.acting.json' with { type: 'json' }

test('direct a silent take offline, change one expression, undo and reject overlapping beats', async ({
  page,
  context,
}) => {
  await page.goto('/film.html')
  await page.waitForFunction(() => !!(window as any).filmCapture)
  await context.setOffline(true)
  await page.evaluate((data) => (window as any).filmCapture.load(data), film)
  const snapshot = () =>
    page.evaluate(() => JSON.stringify((window as any).filmCapture.project))
  const original = await snapshot()
  await page.locator('#acting summary').click()
  await page
    .locator('#act-open')
    .setInputFiles({
      name: 'acting.json',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify(sheet)),
    })
  const apply = page.locator('#act-apply'),
    undo = page.locator('#act-undo')
  await expect(apply).toBeEnabled()
  await expect(page.locator('#act-strip button')).toHaveCount(
    sheet.beats.length,
  )
  await page.locator('#act-onion').check()
  await expect(page.locator('#act-ghost')).toHaveCSS('opacity', '0.32')
  await expect(page.locator('#act-ghost svg').first()).toBeAttached()
  expect(await snapshot()).toBe(original)
  await apply.click()
  await expect(undo).toBeEnabled()
  const first = await snapshot()
  expect(first).not.toBe(original)
  await page.locator('#act-face').selectOption('joy')
  await expect(apply).toBeDisabled()
  await page.locator('#act-preview').click()
  await expect(apply).toBeEnabled()
  expect(await snapshot()).toBe(first)
  await apply.click()
  await expect(page.locator('#act-face')).toHaveValue('joy')
  await expect(undo).toBeEnabled()
  await expect.poll(snapshot).not.toBe(first)
  await undo.click()
  await expect(page.locator('#act-face')).toHaveValue('alert')
  expect(await snapshot()).toBe(first)
  await page.locator('#act-frame').fill('12')
  await page.locator('#act-preview').click()
  await expect(page.locator('#act-note')).toContainText('Invalid timing')
  await expect(apply).toBeDisabled()
  await undo.click()
  await expect(page.locator('#act-editor')).toBeHidden()
  expect(await snapshot()).toBe(original)
})
