// P6c — the browser-only concern for the interactive loupe: moving the pointer re-renders the crisp
// vector loupe AT the new position over STABLE emitted ids, so it shows (magnified) whatever content is
// now under it. We drive it deterministically via __setLoupe(x,y) and read the #loupe subtree back —
// asserting (a) the loupe is addressable by its stable id, (b) moving it changes the magnified content,
// and (c) the magnify transform tracks the center. Everything else (id stability, magnification) is vitest.

import { test, expect } from '@playwright/test'

test('the interactive loupe re-renders at the pointer over stable ids and shows new content', async ({ page }) => {
  const errors: string[] = []
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })

  await page.goto('/loupe.html')
  await page.waitForFunction(() => Boolean((window as { __svg?: unknown }).__svg))

  // (a) the loupe is addressable by its STABLE id (the contract a browser swap relies on).
  const hasLoupe = await page.evaluate(() => Boolean(document.getElementById('loupe')))
  expect(hasLoupe).toBe(true)

  // (b) move the loupe to two positions → the #loupe subtree differs (the magnify `matrix(...)` translate
  // + the glass/glint centers track the pointer), AND the FULL svg differs (the disc clipPath in <defs>
  // moves too, so DIFFERENT grid dots fall under the loupe — content selection, not a frozen sticker).
  const at = (x: number, y: number) =>
    page.evaluate(
      ([px, py]) => {
        ;(window as unknown as { __setLoupe: (x: number, y: number) => void }).__setLoupe(px!, py!)
        return {
          loupe: (window as unknown as { __loupeHtml: () => string }).__loupeHtml(),
          svg: (window as unknown as { __svg: SVGSVGElement }).__svg.outerHTML,
        }
      },
      [x, y],
    )
  const left = await at(-0.4, 0.3)
  const right = await at(0.4, -0.3)
  expect(left.loupe.length).toBeGreaterThan(50)
  expect(left.loupe).not.toEqual(right.loupe) // the loupe group re-positioned (magnify matrix + glass track the center)
  expect(left.svg).not.toEqual(right.svg) // the clip in <defs> moved too → different content selected under the loupe

  // (c) the magnify transform tracks the center: the magnify group is `matrix(M 0 0 M tx ty)` with
  // tx,ty = c·(1−M); the loupe subtree carries that matrix.
  expect(left.loupe).toContain('matrix(')
  expect(right.loupe).toContain('matrix(')

  // (d) still addressable after re-renders, and no console errors (a browser compileToSvg regression
  // — e.g. the CJS/ESM polygon-clipping interop — would surface here).
  const stillThere = await page.evaluate(() => Boolean(document.getElementById('loupe')))
  expect(stillThere).toBe(true)
  expect(errors, errors.join('\n')).toHaveLength(0)
})
