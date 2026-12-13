import { test, expect } from '@playwright/test'
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'

test('bake, retune and correct a swim with undo and saved plan', async ({
  page,
}, info) => {
  const dir = info.outputPath('study')
  execFileSync(process.execPath, [
    '--import',
    'tsx',
    'scripts/swim-study.mts',
    dir,
  ])
  await page.goto('/studio.html')
  await page.locator('#open').setInputFiles(dir + '/whale.rest.json')
  await expect(page.locator('#swim-panel')).toBeVisible()
  await page.locator('#swim-file').setInputFiles(dir + '/ascent.swim.json')
  await expect(page.locator('#swim-amplitude')).toHaveValue('10')
  await page.locator('#swim-apply').click()
  await expect(page.locator('#swim-apply')).toHaveText('Update stroke')
  const tracks = () =>
    page.evaluate(() => (window as any).motionStudio.project.motion.tracks)
  const initial = await tracks()
  await page.locator('#swim-amplitude').fill('6')
  await page.locator('#swim-apply').click()
  const changed = await tracks()
  expect(changed).not.toEqual(initial)
  expect(changed.filter((t: any) => t.target === 'leviathan')).toEqual(
    initial.filter((t: any) => t.target === 'leviathan'),
  )
  await page.locator('#swim-joint').selectOption('tail')
  await page.evaluate(() => (window as any).motionStudio.player.seek(1.5))
  await page.locator('#swim-correct').click()
  expect(await tracks()).not.toEqual(changed)
  const pending = page.waitForEvent('download')
  await page.locator('#swim-save').click()
  const saved = JSON.parse(
    readFileSync((await (await pending).path())!, 'utf8'),
  )
  expect(saved.corrections[0].joint).toBe('tail')
  await page.locator('#undo').click()
  expect(await tracks()).toEqual(changed)
  await page.locator('#undo').click()
  expect(await tracks()).toEqual(initial)
  await expect(page.locator('#swim-amplitude')).toHaveValue('10')
  await page.goto('/film.html')
  await page.locator('#open').setInputFiles(dir + '/film.project.json')
  await page.waitForFunction(() => !!(window as any).filmCapture?.player)
  const ids = await page.evaluate(async () => {
    const api = (window as any).filmCapture
    const result = []
    for (const time of [6, 12, 6]) {
      await api.seek(time)
      const svg = Array.from(document.querySelectorAll('#stage svg')).find(
        (e) => getComputedStyle(e).visibility === 'visible',
      )!
      const sky = svg.querySelector('rect')!.getAttribute('fill')!
      const def = document.getElementById(sky.slice(5, -1))!
      if (!svg.contains(def))
        throw Error('A different shot supplied this gradient')
      result.push(def.querySelector('stop')!.getAttribute('stop-color'))
    }
    return result
  })
  expect(ids).toEqual(['#2a8493', '#633a64', '#2a8493'])
})
