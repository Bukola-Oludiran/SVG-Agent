import { test, expect } from '@playwright/test'
import { cpSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { rehearsal } from '../scripts/delivery/rehearsal.mjs'
import { pack, verify } from '../scripts/delivery/offline.mjs'
import { openRenderer } from '../scripts/delivery/render.mjs'
import { resume } from '../scripts/delivery/resume.mjs'
import { sheets } from '../scripts/delivery/sheets.mjs'
import { reviseDelivery } from '../src/film/delivery/plan'
import { openPackage, repack } from '../src/film/delivery/package'

test('relocate the offline player, browse shared paint with an excluded reel and reopen both revisions', async ({
  page,
}, info) => {
  const source = info.outputPath('master'),
    portable = info.outputPath('package'),
    root = info.outputPath('new path')
  const d = rehearsal(source, true)
  const first = await pack(source, portable)
  cpSync(portable, root, { recursive: true })
  expect(verify(root)).toEqual(first)
  const requests: string[] = []
  page.on('request', (r) => {
    if (/^https?:/.test(r.url())) requests.push(r.url())
  })
  await page.context().setOffline(true)
  await page.goto(pathToFileURL(join(root, 'index.html')).href)
  await page.getByText('Play', { exact: true }).click()
  await page.waitForFunction(
    () => Number(document.querySelector('input')!.value) > 3,
  )
  await page.getByText('Pause', { exact: true }).click()
  await page.locator('input').press('End')
  await expect(page.locator('output')).toHaveText('Frame 143 / 143')
  await page.getByRole('link').click()
  await expect(page.locator('article')).toHaveCount(6)
  await page.locator('#omit').selectOption('reel2')
  await expect(page.locator('#impact')).toContainText('1 affected shot')
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Save edit request' }).click()
  const edit = JSON.parse(readFileSync(await (await download).path(), 'utf8'))
  const next = reviseDelivery(d, edit)
  expect(next.affected).toEqual(['shot1'])
  expect(next.rebuild).toEqual([0, 12, 24])
  expect(
    repack(join(root, 'source'), info.outputPath('edited'), next.result)
      .revision,
  ).toEqual(next.result.revision)
  expect(openPackage(source).revision).toEqual(d.revision)
  await page.locator('#scope').selectOption('local')
  await page.locator('#item').selectOption('shot4')
  await expect(page.locator('article.yes')).toHaveCount(1)
  expect(requests).toEqual([])
  writeFileSync(join(root, 'mix.wav'), 'damaged')
  expect(() => verify(root)).toThrow(/checksum/)
})
test('restart from verified chunks, compare joins and downscale a 62-frame index', async ({
  page,
}, info) => {
  test.setTimeout(90000)
  const d = rehearsal(info.outputPath('source'), true)
  const r = await openRenderer(d)
  const cache = info.outputPath('cache'),
    out = info.outputPath('sheets')
  try {
    expect((await resume(d, cache, r, { stopAfter: 3 })).complete).toBe(false)
    const complete = await resume(d, cache, r)
    expect(complete.metrics.hits).toBe(3)
    if (!complete.complete) throw Error('Missing frame sequence')
    expect(complete.index.frames).toHaveLength(144)
    expect(complete.index.joins).toHaveLength(22)
    expect(sheets(d, cache, out)).toMatchObject({ count: 62, batches: 6 })
    await page.goto(pathToFileURL(join(out, 'index.html')).href)
    await expect(page.locator('img')).toHaveCount(62)
    await expect(page.locator('img').first()).toHaveJSProperty(
      'naturalWidth',
      240,
    )
  } finally {
    await r.close()
  }
})
