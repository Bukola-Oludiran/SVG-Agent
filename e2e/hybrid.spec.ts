import { test, expect } from '@playwright/test'
import { pathToFileURL } from 'node:url'
import { join } from 'node:path'
import { readFileSync } from 'node:fs'

test('courier contacts survive the foreground matte, offline revision and reverse seeks', async ({
  page,
  context,
}, info) => {
  test.setTimeout(180000)
  const { courier, production } = await import('../scripts/hybrid/demo.mts')
  const { verify } = await import('../scripts/spatial/verify.mts')
  const { review } = await import('../scripts/hybrid/review.mts')
  const scene = production(courier())
  const out = info.outputPath('hybrid')
  await context.setOffline(true)
  const result = await verify(page, out, scene)
  expect(result.maxGrip).toBeLessThan(0.02)
  await review(out, scene)
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto(pathToFileURL(join(out, 'review.html')).href)
  expect(errors).toEqual([])
  const seek = async (frame: number) => {
    await page.locator('#seek').fill(String(frame))
    await expect(page.locator('#time')).toHaveText(
      'F ' + String(frame).padStart(3, '0'),
    )
  }
  const mask = () => page.locator('#worktop-mask').getAttribute('points')
  await seek(149)
  const original = await mask()
  expect(original).toBeTruthy()
  expect(await page.locator('#worktop-rim').getAttribute('points')).toBe(
    original,
  )
  const probe = () =>
    page.evaluate(() => {
      const svg = document.querySelector('svg')!
      const ctm = svg.getScreenCTM()!
      for (let y = 350; y < 530; y += 5)
        for (let x = 520; x < 880; x += 6) {
          const p = new DOMPoint(x, y).matrixTransform(ctm)
          const hits = document.elementsFromPoint(p.x, p.y)
          if (
            hits[0]?.closest('#worktop') &&
            hits.some((el) => el.closest('[id^="sol-"]'))
          )
            return [p.x, p.y]
        }
      return []
    })
  const p = await probe()
  expect(p.length).toBe(2)
  await page.locator('#counter').uncheck()
  expect(
    await page.evaluate(
      ([x, y]) => !!document.elementFromPoint(x!, y!)?.closest('[id^="sol-"]'),
      p,
    ),
  ).toBe(true)
  await page.locator('#counter').check()
  await seek(0)
  const start = await mask()
  expect(start).not.toBe(original)
  await seek(149)
  expect(await mask()).toBe(original)
  await page.locator('#truck').fill('14')
  await page.locator('#apply').click()
  await expect(page.locator('#status')).toContainText('112–162', {
    timeout: 30000,
  })
  expect(await mask()).not.toBe(original)
  const saved = page.waitForEvent('download')
  await page.locator('#save').click()
  const keys = JSON.parse(readFileSync(await (await saved).path(), 'utf8'))
  expect(keys[3].position[0]).toBe(scene.stage.camera[3]!.position[0] + 14)
  await seek(0)
  expect(await mask()).toBe(start)
  await page.locator('#reset').click()
  await expect(page.locator('#status')).toHaveText('Original camera', {
    timeout: 30000,
  })
  await seek(149)
  expect(await mask()).toBe(original)
  expect(errors).toEqual([])
})
