import { test, expect } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { rehearsalCommand } from '../scripts/dialogue/rehearse.mts'

test('a glance through glasses, a closed lid and an offline retake', async ({
  page,
  context,
}, info) => {
  test.setTimeout(90000)
  const dir = info.outputPath('call')
  rehearsalCommand([dir])
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await context.setOffline(true)
  await page.setViewportSize({ width: 1400, height: 1000 })
  await page.goto(pathToFileURL(join(dir, 'review.html')).href)
  const ui = (id: string) => page.locator('#' + id)
  await expect(ui('status')).toContainText('128 frames')
  const seek = async (f: number) => {
    await ui('seek').fill(String(f))
    await expect(ui('clock')).toHaveText(f + ' / 127')
  }
  // Rasterize the actual player's scoped SVG after each seek, at 3x scale.
  // Use fixed coordinates so camera resampling and scroll cannot shift the crop.
  const crop = async (id: string, hide = false) =>
    page.locator('#stage svg:visible').evaluate(
      async (el, { id, hide }) => {
        const svg = el.cloneNode(true) as SVGSVGElement
        if (hide)
          svg
            .querySelectorAll(
              '#' + id + ' g[id$="Open"],#' + id + ' g[id$="Half"]',
            )
            .forEach((n) => n.remove())
        svg.removeAttribute('style')
        svg.setAttribute(
          'viewBox',
          id === 'agentturn' ? '1300 260 400 260' : '711 380 400 260',
        )
        const c = document.createElement('canvas')
        c.width = 1200
        c.height = 780
        svg.setAttribute('width', String(c.width))
        svg.setAttribute('height', String(c.height))
        const img = new Image()
        img.src =
          'data:image/svg+xml;charset=utf-8,' +
          encodeURIComponent(new XMLSerializer().serializeToString(svg))
        await img.decode()
        const ctx = c.getContext('2d')!
        ctx.drawImage(img, 0, 0)
        return c.toDataURL()
      },
      { id, hide },
    )
  // A control on an open frame must differ when both globe stacks are removed.
  for (const [prefix, closed, open] of [
    ['agent', 23, 20],
    ['j', 3, 6],
  ] as const) {
    for (const f of [closed, open]) {
      await seek(f)
      const id = prefix + 'turn'
      const before = await crop(id)
      const after = await crop(id, true)
      expect(before === after, prefix + f).toBe(f === closed)
    }
  }
  const eyes = async () => {
    const frames: string[] = []
    for (let f = 19; f <= 25; f++) {
      await seek(f)
      frames.push(await crop('agentturn'))
    }
    return frames
  }
  await seek(19)
  const paint = async (id: string) =>
    page
      .locator('#stage svg:visible #' + id)
      .evaluate((n) => getComputedStyle(n).opacity)
  expect(await paint('hail')).toBe('1')
  expect(await paint('rest')).toBe('0')
  expect(await paint('specs')).toBe('1')
  await seek(56)
  expect(await paint('hail')).toBe('0')
  expect(await paint('rest')).toBe('1')
  const base = await eyes()
  await page.locator('[data-at="19"]').click()
  await expect(ui('result')).toContainText('Closed lids hide frames 22, 23, 24')
  const early = await eyes()
  expect(base.map((b, i) => b === early[i])).toEqual([
    false,
    false,
    false,
    true,
    true,
    true,
    true,
  ])
  await ui('cancel').click()
  await expect(ui('status')).toContainText('Current edit')
  await ui('lock').check()
  await ui('call').selectOption('long')
  await ui('preview').click()
  await expect(ui('status')).toContainText('Protected cut')
  await expect(ui('apply')).toBeDisabled()
  await ui('lock').uncheck()
  await ui('preview').click()
  await expect(ui('diff')).toContainText('63 → 112')
  await expect(ui('save')).toBeDisabled()
  await ui('apply').click()
  await expect(ui('status')).toHaveText('Current edit · 177 frames')
  const event = page.waitForEvent('download')
  await ui('save').click()
  const path = await (await event).path()
  expect(JSON.parse(readFileSync(path, 'utf8')).call).toBe('long')
  await ui('undo').click()
  await expect(ui('status')).toHaveText('Current edit · 128 frames')
  await ui('load').setInputFiles(path!)
  await expect(ui('status')).toHaveText('Preview only · 177 frames')
  await ui('cancel').click()
  await expect(ui('status')).toHaveText('Current edit · 128 frames')
  await page.locator('summary').first().click()
  await ui('keys').fill('[[0,[0,0]],[39,[-30,10]]]')
  await ui('edit').click()
  await expect(ui('diff')).toContainText('25 → 39')
  await ui('cancel').click()
  await expect(ui('status')).toContainText('Current edit')
  await page.locator('summary').last().click()
  await ui('wav').setInputFiles('examples/performance/phase-7/call/long.wav')
  await ui('meta').fill(
    JSON.stringify({
      id: 'retake',
      speaker: 'Junior',
      language: 'en',
      words: 'A test',
      terms: 'Test',
      source: 'Kokoro',
      cues: [{ frame: 0, shape: 'rest' }],
    }),
  )
  await ui('import').click()
  await expect(ui('status')).toContainText('177 frames')
  await expect(ui('call')).toHaveValue('retake')
  expect(errors).toEqual([])
})
