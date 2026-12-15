import { chromium } from '@playwright/test'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'
import { createHash } from 'node:crypto'
import assert from 'node:assert/strict'
const browser = await chromium.launch({
  headless: true,
  args: ['--disable-gpu'],
})
const page = await browser.newPage({
  offline: true,
  viewport: { width: 1100, height: 870 },
})
const issues = []
page.on('pageerror', (e) => issues.push(String(e)))
page.on('request', (req) => {
  if (/^http/.test(req.url())) issues.push(req.url())
})
try {
  await page.goto(pathToFileURL(resolve(process.argv[2])).href, {
    timeout: 100000,
  })
  await page.waitForFunction(
    () =>
      window.pilot ||
      !document.getElementById('message').textContent.startsWith('Loading'),
    undefined,
    { timeout: 90000 },
  )
  assert.equal(await page.locator('#message').textContent(), '')
  const hashes = {}
  for (const f of [0, 504, 5300, 5696, 6000, 7199, 6000, 5696, 5300, 504, 0]) {
    await page.evaluate((t) => window.pilot.seek(t / 24), f)
    assert.equal(await page.evaluate(() => window.pilot.diagnostics.length), 0)
    const data = await page.locator('#stage').screenshot({ timeout: 60000 })
    const hash = createHash('sha256').update(data).digest('hex')
    if (hashes[f]) assert.equal(hash, hashes[f], 'Reverse mismatch at ' + f)
    hashes[f] = hash
    console.log(f, hash)
  }
  await page.evaluate(() => window.pilot.seek(7.5))
  await page.locator('#cc').click()
  assert.match(await page.locator('#line').innerText(), /Bix/)
  await page.locator('#play').click({ timeout: 90000 })
  await page.waitForFunction(() => window.pilot.time > 8.1, undefined, {
    timeout: 100000,
  })
  await page.locator('#play').click()
  await page.locator('summary').first().click()
  await page.locator('textarea').first().fill('Local check')
  const download = page.waitForEvent('download')
  await page.locator('#review button').click()
  assert.equal((await download).suggestedFilename(), 'screening-notes.json')
  assert.deepEqual(issues, [])
  console.log(
    'PASS. Offline open, captions, playback, reverse seeks and local notes.',
  )
} finally {
  await browser.close()
}
