import { test, expect } from '@playwright/test'
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'

test('Studio preserves the seeded plan, motion controls and undo across shots', async ({
  page,
}, info) => {
  const out = info.outputPath('demo')
  execFileSync(process.execPath, [
    '--import',
    'tsx',
    'scripts/secondary-study.mts',
    out,
  ])
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/studio.html')
  const open = async (id: string) => {
    await page.locator('#open').setInputFiles(out + '/' + id + '.project.json')
    await expect(page.locator('#undo')).toBeDisabled()
    await page
      .locator('#secondary-file')
      .setInputFiles(out + '/' + id + '.secondary.json')
  }
  const value = async (id: string) =>
    page.evaluate((target) => {
      const api = (window as any).motionStudio
      api.player.seek(1.3)
      return document
        .querySelector('#stage #' + target)!
        .getAttribute('transform')
    }, id)
  await open('ornaments')
  await expect(page.locator('#wind-reverse')).toBeVisible()
  const before = await value('pagoda-lamp5529')
  await page.locator('#wind-reverse').click()
  await expect(page.locator('#secondary-result')).toContainText('16 tracks')
  expect(await value('pagoda-lamp5529')).not.toEqual(before)
  await page.locator('#undo').click()
  await expect(page.locator('#redo')).toBeEnabled()
  expect(await value('pagoda-lamp5529')).toEqual(before)
  await page.locator('#swing-angle').fill('15')
  await page.locator('#swing-override').click()
  const saved = page.waitForEvent('download')
  await page.locator('#secondary-save').click()
  const p = JSON.parse(readFileSync((await (await saved).path())!, 'utf8'))
  expect(p.swings[0].overrides[0].angle).toBe(15)
  await open('cranes')
  await expect(page.locator('#flight-glide')).toBeVisible()
  await expect(page.locator('#wind-reverse')).toBeHidden()
  const prior = await value('crane12wing0-elbow')
  await page.locator('#flight-glide').fill('.85')
  await page.locator('#secondary-bake').click()
  await expect(page.locator('#secondary-result')).toContainText('40 tracks')
  expect(await value('crane12wing0-elbow')).not.toBe(prior)
})
