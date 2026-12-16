import { test, expect } from '@playwright/test'
import { join } from 'node:path'
import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { weightCommand } from '../scripts/body/weight.mts'

test('preview, edit, save, reopen and restore both casts offline', async ({
  page,
}, info) => {
  const out = info.outputPath('weight')
  weightCommand('weight-demo', [out])
  await page.goto(pathToFileURL(join(out, 'review.html')).href)
  await expect(page.locator('svg')).toHaveCount(2)
  await page.getByText('Transfer', { exact: true }).click()
  await expect(page.locator('#ownership0')).toHaveText('receiver')
  await page.locator('#before').click()
  await expect(page.locator('#ownership1')).toHaveText('sender')
  await page.locator('#guide').check()
  await page.locator('#close').check()
  await expect(page.locator('#detail0')).toContainText('hand planted')
  await expect(page.locator('#image0 svg')).toHaveAttribute(
    'viewBox',
    /185 119$/,
  )
  await page.locator('#reverse').check()
  await page.locator('#match').check()
  await page.locator('#mode').selectOption('0')
  await expect(page.locator('#take1')).toBeHidden()
  await page.locator('summary').click()
  const input = page.locator('#source')
  const value = JSON.parse(await input.inputValue())
  value.pass = 107
  await input.fill(JSON.stringify(value))
  await page.locator('#apply').click()
  await expect(page.locator('#status')).toContainText('576')
  await expect(page.locator('#ownership0')).toHaveText('receiver')
  const pending = page.waitForEvent('download')
  await page.locator('#save').click()
  const file = await (await pending).path()
  expect(JSON.parse(readFileSync(file, 'utf8'))).toEqual(value)
  await page.locator('#restore').click()
  await expect(page.locator('#ownership0')).toHaveText('sender')
  await page.locator('#open').setInputFiles(file)
  await expect(page.locator('#ownership0')).toHaveText('receiver')
  await input.fill('{"version":2}')
  await page.locator('#apply').click()
  await expect(page.locator('#status')).toContainText('Previous preview kept')
  await page.locator('#pass').click()
  await expect(page.locator('#time')).toHaveText('107 / 143')
})
