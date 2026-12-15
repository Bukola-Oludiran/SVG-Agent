import { test, expect } from '@playwright/test'
import { drawEye } from '../src/characters/draw-eye'
import { emptyMotion } from '../src/motion/core'
import { compileExposures, exposureBook } from '../src/characters/exposures'

test('exposure edits, registered overlays and clean Studio playback', async ({ page }) => {
  const eye = drawEye({ id: 'eye', x: 100, y: 80, rx: 45, ry: 32, count: 3 })
  const svg =
    '<svg xmlns="http://www.w3.org/2000/svg" width="200" height="160" viewBox="0 0 200 160"><g id="head" data-motion-units="document">' +
    eye.svg +
    '</g></svg>'
  const base = {
    version: 1,
    source: { kind: 'svg', text: svg },
    asset: { kind: 'svg', source: svg },
    motion: {
      ...emptyMotion(),
      previewDuration: 1,
      tracks: [
        {
          id: 'look',
          target: 'head',
          property: 'x',
          keys: [
            { time: 0, value: 0 },
            { time: 1, value: 80 },
          ],
        },
      ],
    },
  }
  const book = exposureBook(base, {
    version: 1,
    fps: 24,
    frames: 24,
    anchors: [{ id: 'head', target: 'head', x: 100, y: 80 }],
    layers: [
      {
        id: 'eye',
        drawings: eye.rig.poses.map((p) => p.target),
        eye: eye.rig,
        gap: 'hold',
        ranges: [{ start: 0, end: 1, drawing: 'eye-pose-0' }],
      },
    ],
  })
  await page.goto('/studio.html')
  await page
    .locator('#open')
    .setInputFiles({
      name: 'blink.exposures.json',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify(book)),
    })
  const panel = page.getByRole('dialog', { name: 'Drawing exposures' })
  const el = (id: string) => panel.locator('#' + id)
  await el('drawing').selectOption('eye-pose-2')
  await el('from').fill('6')
  await el('to').fill('8')
  await el('correct').click()
  await expect(el('note')).toContainText('eye-pose-0')
  await el('previous').check()
  await el('next').check()
  await el('registration').selectOption('head')
  const center = async (id: string) =>
    panel
      .locator('#' + id + ' #head')
      .evaluate(
        (node) => new DOMPoint(100, 80).matrixTransform((node as SVGGraphicsElement).getScreenCTM()!).x,
      )
  const x = await center('art')
  expect(await center('previous-art')).toBeCloseTo(x, 2)
  expect(await center('next-art')).toBeCloseTo(x, 2)
  await el('registration').selectOption('')
  expect(await center('previous-art')).toBeLessThan(x)
  await el('undo').click()
  await expect(el('active')).toContainText('eye-pose-0')
  await el('redo').click()
  await expect(el('active')).toContainText('eye-pose-2')
  const [download] = await Promise.all([page.waitForEvent('download'), el('save').click()])
  await el('load').setInputFiles(await download.path())
  await expect(el('scrub')).toHaveValue('0')
  await el('scrub').fill('7')
  const [exported] = await Promise.all([page.waitForEvent('download'), el('export').click()])
  const { readFileSync } = await import('node:fs')
  const saved = JSON.parse(readFileSync(await download.path(), 'utf8'))
  const playback = JSON.parse(readFileSync(await exported.path(), 'utf8'))
  expect(playback).toEqual(compileExposures(saved).project)
  expect(playback.asset.source).not.toMatch(/exposure-tint|feFlood/)
  await el('apply').click()
  await expect(page.locator('#stage #eye-pose-2')).toHaveCSS('opacity', '1')
  await expect(page.locator('#stage #eye-pose-0')).toHaveCSS('opacity', '0')
  await page.locator('#exposures-open').click()
  await expect(el('scrub')).toHaveValue('7')
  await page.setViewportSize({ width: 390, height: 844 })
  await expect(el('art').locator('svg')).toBeVisible()
  await el('step').click()
  await expect(el('active')).toContainText('eye-pose-0')
})
