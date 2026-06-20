// Slice E — the ONE browser-only concern for kinetic typography / stroke draw-on: the emitted SMIL
// actually PLAYS. We drive the SVG's SMIL timeline deterministically (pauseAnimations +
// setCurrentTime) and read the SMIL-resolved stroke-dashoffset, asserting the stroke draws on as the
// clock advances (offset 1 → 0). Everything else (emission, codec, poster) is covered by vitest.

import { test, expect } from '@playwright/test'

// Read the SMIL-resolved stroke-dashoffset (the *presentation* value the animation is driving) at a
// paused timeline position. pathLength=1 normalization → dashoffset runs 1 (hidden) → 0 (drawn).
async function dashAt(page: import('@playwright/test').Page, t: number): Promise<number> {
  return page.evaluate((tt) => {
    const svg = (window as unknown as { __svg: SVGSVGElement }).__svg
    svg.pauseAnimations()
    svg.setCurrentTime(tt)
    const path = svg.querySelector('#stroke') as SVGPathElement
    return parseFloat(getComputedStyle(path).strokeDashoffset)
  }, t)
}

test('a stroke draw-on progressively reveals as the SMIL timeline advances', async ({ page }) => {
  const errors: string[] = []
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })

  await page.goto('/anim-e2e.html')
  await page.waitForFunction(() => Boolean((window as { __svg?: unknown }).__svg))

  // The compiled SVG carries the SMIL draw-on (proves emission reached the browser).
  const markup = await page.evaluate(() => (window as { __svg: SVGSVGElement }).__svg.outerHTML)
  expect(markup).toContain('stroke-dashoffset')
  expect(markup).toContain('<animate')

  // dur=2s: near t=0 the dashoffset≈1 (hidden); near t=2 it is ≈0 (fully drawn).
  const early = await dashAt(page, 0.1)
  const late = await dashAt(page, 1.95)
  expect(early).toBeGreaterThan(late + 0.3) // the stroke is being drawn on over time
  expect(late).toBeLessThan(0.1) // nearly fully drawn near the end

  expect(errors, errors.join('\n')).toHaveLength(0)
})
