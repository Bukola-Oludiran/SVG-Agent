import { test, expect } from '@playwright/test'
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { join } from 'node:path'

test('compare static studies offline, review one view and reopen the evidence', async ({ page }, info) => {
  const dir = 'examples/illustration/benchmark/'
  const run = (folder: string, review?: string) => {
    const out = info.outputPath(folder)
    execFileSync(process.execPath, [
      '--import',
      'tsx',
      'cli.ts',
      'illustration',
      'benchmark',
      dir + 'Solar-Tide.svg',
      dir + 'Nova.svg',
      '--plan',
      dir + 'portrait.json',
      '--out',
      out,
      ...(review ? ['--review', review] : []),
    ])
    return pathToFileURL(join(out, 'index.html')).href
  }
  await page.goto(run('initial', dir + 'review.json'))
  await expect(page.locator('#progress')).toHaveText('8 / 8 reviewed')
  await page.getByRole('button', { name: 'Expression' }).click()
  for (const mode of ['values', 'edges', 'small', 'locate', 'color']) {
    await page.locator('[data-mode="' + mode + '"]').click()
    const width = await page.locator('#candidate').evaluate((c: HTMLCanvasElement) => c.width)
    expect(width).toBe(mode === 'small' ? 112 : mode === 'locate' ? 1280 : mode === 'color' ? 291 : 192)
  }
  await page.locator('#review summary').click()
  page.once('dialog', (box) => box.accept())
  await page.locator('#fresh').click()
  await page.locator('#reviewer').fill('Reviewer')
  await page.locator('#verdict').selectOption('revise')
  await page.locator('#save').click()
  await expect(page.locator('#message')).toContainText('evidence')
  const evidence = 'The trim is flat. </script><img src="x">'
  await page.locator('#note').fill(evidence)
  await page.locator('#action').fill('Curve the trim around the sleeve.')
  await page.locator('#control').fill('Control the curve by hand.')
  const download = page.waitForEvent('download')
  await page.locator('#save').click()
  const file = info.outputPath('review.json')
  await (await download).saveAs(file)
  const notes = JSON.parse(readFileSync(file, 'utf8'))
  expect(notes.decisions[0].evidence).toBe(evidence)
  expect(notes.decisions[0].control).toBe('Control the curve by hand.')
  await page.goto(run('updated', file))
  await expect(page.locator('#evidence')).toHaveText(evidence)
  await expect(page.locator('img')).toHaveCount(0)
  await expect(page.locator('#progress')).toHaveText('1 / 8 reviewed')
  await page.setViewportSize({ width: 390, height: 844 })
  await page.locator('#stack').click()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
})
