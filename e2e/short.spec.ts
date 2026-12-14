import { test, expect } from '@playwright/test'
import { execFileSync } from 'node:child_process'
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { screen, collect } from '../scripts/short/responses.mjs'

test('record time and dissent on a first viewing without a server or story hints', async ({
  page,
}, info) => {
  const file = info.outputPath('sample.mp4'),
    dir = info.outputPath('screen'),
    replies = info.outputPath('notes')
  mkdirSync(replies)
  execFileSync('ffmpeg', [
    '-v',
    'error',
    '-f',
    'lavfi',
    '-i',
    'color=c=blue:s=320x180:d=3:r=24',
    '-c:v',
    'libvpx-vp9',
    '-f',
    'mp4',
    file,
  ])
  const cut = screen(file, dir)
  await page.context().setOffline(true)
  await page.goto(pathToFileURL(join(dir, 'index.html')).href)
  await expect(page.locator('body')).not.toContainText(
    /wick|lantern|fox|owl|tower/i,
  )
  await page.locator('video').evaluate((v) => (v as HTMLVideoElement).play())
  await page.keyboard.press('m')
  await page.getByRole('button', { name: 'Record impressions' }).click()
  await page.locator('article textarea').fill('A blue field')
  await page.locator('#approval').selectOption('No')
  const download = page.waitForEvent('download')
  await page.getByText('Download anonymous response').click()
  await (await download).saveAs(join(replies, 'response.json'))
  const report = collect(file, replies, 2)
  expect(report).toMatchObject({
    cut,
    received: 1,
    missing: 1,
    uninterrupted: 0,
    votes: { no: 1 },
  })
  expect(report.rows[0]?.marks[0]?.meaning).toBe('A blue field')
})
