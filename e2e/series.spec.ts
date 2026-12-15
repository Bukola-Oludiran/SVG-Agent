import { test, expect } from '@playwright/test'
import { readFileSync, mkdirSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { join } from 'node:path'
import { applyReplacement } from '../src/film/series'

test('the night edition preserves custody, audio and the entire first scene offline', async ({
  page,
  context,
}, info) => {
  test.setTimeout(180000)
  const { debut } = await import('../scripts/series/library.mts')
  const { review } = await import('../scripts/series/review.mts')
  const { checkpoints } = await import('../scripts/series/export.mts')
  const { first, result } = debut()
  const left = checkpoints(first.film),
    right = checkpoints(result.film)
  expect(
    left.chunks
      .filter((c, i) => c.source !== right.chunks[i]!.source)
      .map((c) => c.start),
  ).toEqual([216, 288, 325, 355])
  expect(result.report.transfers).toEqual([
    { frame: 146, from: 'mira', to: 'sol', prop: 'crate' },
  ])
  const dir = info.outputPath('series')
  mkdirSync(dir, { recursive: true })
  await review(dir, result)
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await context.setOffline(true)
  await page.goto(pathToFileURL(join(dir, 'review.html')).href)
  await expect(page.locator('#play')).toBeEnabled({ timeout: 30000 })
  const seek = async (f: number) => {
    await page.locator('#seek').fill(String(f))
    await expect(page.locator('#time')).toHaveText(
      'F ' + String(f).padStart(3, '0'),
    )
  }
  const violet = page.locator('#mira-near-arm [fill="#8c76ff"]').first()
  await seek(145)
  await expect(page.locator('#owner')).toContainText('Mira')
  await seek(146)
  await expect(page.locator('#owner')).toContainText('Sol')
  await seek(242)
  await expect(violet).toBeVisible()
  await page.locator('#change').click()
  await expect(violet).toBeHidden()
  await expect(page.locator('#status')).toContainText('Preview only')
  const download = page.waitForEvent('download')
  await page.locator('#save').click()
  const request = JSON.parse(
    readFileSync(await (await download).path(), 'utf8'),
  )
  expect(applyReplacement(result.report, request)).toEqual(first.report.source)
  await page.locator('#change').click()
  await expect(violet).toBeVisible()
  await seek(342)
  await expect(page.locator('#owner')).toContainText('Sol')
  await page.locator('#asset').selectOption('bay')
  await expect(page.locator('#usage button')).toHaveCount(4)
  await seek(0)
  await expect(page.locator('#owner')).toContainText('Mira')
  expect(errors).toEqual([])
})
