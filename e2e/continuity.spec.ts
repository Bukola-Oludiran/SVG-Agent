import { test, expect } from '@playwright/test'
import film from '../examples/continuity/ferry.film.json' with { type: 'json' }
import sequence from '../examples/continuity/ferry.sequence.json' with { type: 'json' }

test('compare weather without changing the film, apply, retime, undo and declare a reset offline', async ({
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
  await page.locator('#continuity summary').first().click()
  await page
    .locator('#seq-open')
    .setInputFiles({
      name: 'sequence.json',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify(sequence)),
    })
  const status = page.locator('#seq-status'),
    message = page.locator('#seq-message')
  await expect(status).toContainText('missing layer')
  const compare = async () => {
    await expect(page.locator('#seq-apply')).toBeEnabled()
    await expect(page.locator('#seq-after canvas')).toBeVisible()
    await page.locator('#seq-scrub').press('ArrowLeft')
    await page.locator('#seq-lock').uncheck()
  }
  await page.locator('#seq-fix').click()
  await compare()
  expect(await snapshot()).toBe(original)
  await page.locator('#seq-apply').click()
  await expect(status).toContainText('48 · passed')
  const fixed = await snapshot()
  expect(JSON.parse(fixed).shots[1].particles.frameOffset).toBe(48)
  await page.locator('#seq-move').click()
  await compare()
  await page.locator('#seq-apply').click()
  await expect(status).toContainText('54 · passed')
  expect(JSON.parse(await snapshot()).shots[1].particles.fadeOut).toEqual([
    30, 41,
  ])
  await page.locator('#seq-undo').click()
  await expect(status).toContainText('48 · passed')
  expect(await snapshot()).toBe(fixed)
  await page.locator('#seq-undo').click()
  await expect(status).toContainText('missing layer')
  expect(await snapshot()).toBe(original)
  await page.locator('#seq-reset').click()
  await expect(message).toContainText('Enter a reason')
  await page.locator('#seq-reason').fill('Cut below deck')
  await page.locator('#seq-reset').click()
  await expect(page.locator('#seq-apply')).toBeEnabled()
  await page.locator('#seq-apply').click()
  await expect(status).toContainText('Cut below deck')
  expect(await snapshot()).toBe(original)
})
