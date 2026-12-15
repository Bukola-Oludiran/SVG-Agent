import { test, expect } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { emptyMotion } from '../src/motion/core'

test('preview an animated cuff, apply and undo with history intact', async ({ page }) => {
  const text = readFileSync('examples/illustration/phase-6/northstar.svg', 'utf8')
  const motion = emptyMotion()
  motion.tracks.push({
    id: 'swing',
    target: 'left-arm',
    property: 'rotation',
    keys: [
      { time: 0, value: 0 },
      { time: 1, value: 5 },
    ],
  })
  const project = { version: 1, source: { kind: 'svg', text }, asset: { kind: 'svg', source: text }, motion }
  await page.goto('/studio.html')
  await page
    .locator('#open')
    .setInputFiles({
      name: 'northstar.json',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify(project)),
    })
  await expect(page.locator('#stage #left-stripe')).toBeVisible()
  const panel = page.getByRole('dialog', { name: 'Layer revisions' })
  const left = panel.locator('#canvas #left-stripe')
  const open = () => page.locator('#layers-open').click()
  await open()
  await panel.locator('#layers').selectOption('left-stripe')
  await panel.locator('#frame').fill('24')
  const arm = panel.locator('#canvas #left-arm')
  const matrix = await arm.getAttribute('transform')
  expect(matrix).toContain('matrix')
  await panel.locator('#local').click()
  await expect(left).toHaveAttribute('fill', 'url(#trim-local)')
  await expect(panel.locator('#canvas #right-stripe')).toHaveAttribute('fill', 'url(#trim)')
  await expect(arm).toHaveAttribute('transform', matrix!)
  await expect(page.locator('#stage #left-stripe')).toHaveAttribute('fill', 'url(#trim)')
  await panel.locator('#accept').click()
  await panel.locator('#apply').click()
  await expect(page.locator('#stage #left-stripe')).toHaveAttribute('fill', 'url(#trim-local)')
  await open()
  await panel.locator('#undo').click()
  await expect(left).toHaveAttribute('fill', 'url(#trim)')
  await panel.locator('#redo').click()
  await expect(left).toHaveAttribute('fill', 'url(#trim-local)')
})
