import { chromium } from '@playwright/test'
import { pathToFileURL } from 'node:url'
import { resolve, join } from 'node:path'
import { mkdirSync, writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
const folder = process.argv[3]!
mkdirSync(folder)
const browser = await chromium.launch({
  args: ['--disable-background-timer-throttling'],
})
try {
  const page = await browser.newPage({
    offline: true,
    viewport: { width: 960, height: 720 },
  })
  const errors: string[] = [],
    network: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('request', (req) => {
    if (/^https?:/.test(req.url())) network.push(req.url())
  })
  await page.goto(pathToFileURL(resolve(process.argv[2]!)).href)
  await page.getByText('Play', { exact: true }).click()
  const start = Date.now()
  const captures = []
  for (let i = 0; i < 60; i++) {
    await page.waitForFunction(
      (f) => Number(document.querySelector('input')!.value) >= f,
      24 * (i * 3 + 1),
      { timeout: 15000 },
    )
    const frame = Number(await page.locator('input').inputValue())
    await page
      .locator('#stage')
      .screenshot({ path: join(folder, i + '.jpg'), quality: 90 })
    captures.push({ frame, seconds: (Date.now() - start) / 1000 })
    if (i % 10 === 0) console.log(frame)
  }
  await page.waitForFunction(
    () => Number(document.querySelector('input')!.value) === 4319,
  )
  const seconds = (Date.now() - start) / 1000
  const report = { seconds, captures, errors, network }
  writeFileSync(join(folder, 'playback.json'), JSON.stringify(report, null, 2))
  assert.deepEqual(errors, [])
  assert.deepEqual(network, [])
  assert.ok(Math.abs(seconds - 180) < 2)
  console.log('Playback', seconds)
} finally {
  await browser.close()
}
