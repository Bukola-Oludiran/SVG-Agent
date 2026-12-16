import { test, expect } from '@playwright/test'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { readFileSync } from 'node:fs'
import { overlapCommand } from '../scripts/performance/overlap-cli.mts'
test('Revelation and the accessory gesture stay attached at two scales and accept a late edit', async ({
  page,
}, info) => {
  test.setTimeout(90000)
  const folder = info.outputPath('review')
  const proof = await overlapCommand('overlap-demo', [folder])
  expect(proof.passed).toBe(true)
  for (const t of proof.takes) {
    expect(t.drift).toBeLessThan(0.01)
    if (t.kind === 'archive')
      expect(t.failures).toEqual(['armL3 attachment', 'armR3 attachment'])
    else expect(t.failures).toEqual([])
    if (t.kind === 'spring')
      expect(t.stats.map((a) => a.tipStop - a.rootStop)).toEqual(
        Array(8).fill(10),
      )
    if (t.kind === 'offset')
      expect(new Set(t.stats.map((a) => a.reverse)).size).toBe(8)
  }
  expect(proof.gear.every((t) => t.passed)).toBe(true)
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto(pathToFileURL(join(folder, 'review.html')).href)
  await expect(page.locator('#delays input')).toHaveCount(8)
  await page.locator('[data-frame="76"]').click()
  await expect(page.locator('#time')).toContainText('163')
  await page.locator('#guides').check()
  await expect(page.locator('.overlay')).toHaveCount(3)
  const arm = page.locator('#player1 #armL0')
  const initial = await arm.getAttribute('transform')
  await page.locator('#delay-armL0').press('ArrowRight')
  await page.locator('#apply').click()
  await expect(arm).not.toHaveAttribute('transform', initial!)
  const save = page.waitForEvent('download')
  await page.locator('#save').click()
  const file = await (await save).path()
  expect(JSON.parse(readFileSync(file, 'utf8')).parts[0].delay).toBe(1)
  await page.locator('#restore').click()
  await expect(page.locator('#delay-armL0')).toHaveValue('0')
  await page.locator('#file').setInputFiles(file)
  await expect(page.locator('#delay-armL0')).toHaveValue('1')
  await page.locator('#mode').selectOption('2')
  await page.locator('#end').click()
  await expect(page.locator('#time')).toContainText('204')
  await page.locator('summary').click()
  await page.locator('#recipe').fill('{}')
  await page.locator('#apply').click()
  await expect(page.locator('#status')).toContainText('Edit rejected')
  expect(errors).toEqual([])
})
