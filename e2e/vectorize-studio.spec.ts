// The Vectorize Studio (web/vectorize.html) — the Picasso raster→vector lane wired into the web app.
// Proves the page traces a multi-colour raster part into an editable Sanji IR Document, compiles it to
// SVG that actually renders in the browser, and that the controls re-vectorize: smooth→cubic béziers vs
// polygons, and colour count. The deterministic tracing/IR/curve-fit is covered by `npm test`.

import { test, expect } from '@playwright/test'

type W = { __ready?: boolean; __svg?: string; __pathCount?: number; __doc?: { root: { children: unknown[] } } }

test('the vectorize studio traces a raster part into editable SVG layers, controls re-vectorize', async ({ page }) => {
  const errors: string[] = []
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) })

  await page.goto('/vectorize.html')
  await page.waitForFunction(() => (window as unknown as W).__ready === true, undefined, { timeout: 20_000 })

  // (1) It rendered real vector paths into the stage (a recovered, layered subject — not a flat blob).
  const paths = await page.evaluate(() => document.querySelectorAll('#stage svg path').length)
  expect(paths).toBeGreaterThan(1) // multiple colour layers recovered
  const named = await page.evaluate(() => (window as unknown as W).__doc!.root.children.length)
  expect(named).toBe(1) // one named part group ("critter")

  // (2) Smooth (default) emits cubic béziers (C); turning it off → polygons (no C).
  const hasC = (): Promise<boolean> => page.evaluate(() => ((window as unknown as W).__svg ?? '').includes('C'))
  expect(await hasC()).toBe(true)
  await page.uncheck('#smooth')
  await page.dispatchEvent('#smooth', 'change')
  await page.waitForFunction(() => !((window as unknown as W).__svg ?? '').includes('C'))
  expect(await hasC()).toBe(false) // polygon mode → straight segments only
  await page.check('#smooth')
  await page.dispatchEvent('#smooth', 'change')
  await page.waitForFunction(() => ((window as unknown as W).__svg ?? '').includes('C'))

  // (3) Changing the colour count re-vectorizes (still valid, still multiple paths).
  await page.fill('#colors', '3')
  await page.dispatchEvent('#colors', 'change')
  await page.waitForFunction(() => Boolean((window as unknown as W).__svg?.includes('<path')))
  expect(await page.evaluate(() => document.querySelectorAll('#stage svg path').length)).toBeGreaterThan(0)
  await expect(page.locator('#status')).toContainText('3 colours')

  expect(errors, errors.join('\n')).toHaveLength(0)
})
