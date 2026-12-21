import { test, expect } from '@playwright/test'
test.beforeEach(async ({ page }) => {
  await page.goto('/motion-harness.html')
  await page.waitForFunction(() => Boolean((window as any).createSvgMotion))
})
test('screen-pixel translation survives flip, rotation, skew and unequal scales; revert is exact', async ({
  page,
}) => {
  const result = await page.evaluate(async () => {
    const host = document.querySelector('#modern')!
    host.innerHTML =
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><g transform="translate(256 256) scale(2 -3) rotate(25) skewX(12)"><rect id="part" x="10" y="10" width="20" height="30" transform="translate(3 4) rotate(-16)" style="opacity:0.8"/></g></svg>'
    const svg = host.querySelector('svg')!,
      el = svg.querySelector('#part')!
    const original = svg.outerHTML
    const center = () => {
      const r = el.getBoundingClientRect()
      return [r.left + r.width / 2, r.top + r.height / 2]
    }
    const a = center()
    const spec = {
      version: 1,
      seed: 1,
      previewDuration: 6,
      presets: [],
      sequences: [],
      tracks: [
        {
          id: 'x',
          target: 'part',
          property: 'x',
          keys: [{ time: 0, value: 7 }],
        },
        {
          id: 'y',
          target: 'part',
          property: 'y',
          keys: [{ time: 0, value: 3 }],
        },
      ],
    }
    const player = await (window as any).createSvgMotion(
      svg,
      { kind: 'svg', source: original },
      spec,
      { observeVisibility: false },
    )
    player.seek(1)
    const b = center()
    player.revert()
    const restored = svg.outerHTML
    player.destroy()
    return { dx: b[0]! - a[0]!, dy: b[1]! - a[1]!, original, restored }
  })
  expect(result.dx).toBeCloseTo(7, 4)
  expect(result.dy).toBeCloseTo(-3, 4)
  expect(result.restored).toBe(result.original)
})
test('missing targets are skipped with diagnostics and resize keeps pixel amplitudes', async ({
  page,
}) => {
  const result = await page.evaluate(async () => {
    const host = document.querySelector('#modern')!
    host.innerHTML =
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect id="part" x="20" y="20" width="10" height="10"/></svg>'
    const svg = host.querySelector('svg')!,
      el = svg.querySelector('#part')!
    const spec = {
      version: 1,
      presets: [
        { id: 'bob', target: 'part', verb: 'bob', amount: 3, period: 2 },
        { id: 'missing', target: 'gone', verb: 'wag', period: 1 },
      ],
    }
    const player = await (window as any).createSvgMotion(
      svg,
      { kind: 'svg', source: svg.outerHTML },
      spec,
      { observeVisibility: false },
    )
    player.seek(1)
    // Wait for layout and the player's resize handler even under load.
    const resized = new Promise<void>((resolve) => {
      const observer = new ResizeObserver(([entry]) => {
        if (entry?.contentRect.width !== 256 || entry.contentRect.height !== 256)
          return
        observer.disconnect()
        requestAnimationFrame(() => resolve())
      })
      observer.observe(svg)
    })
    svg.style.width = '256px'
    svg.style.height = '256px'
    await resized
    const moved = el.getBoundingClientRect().top
    player.revert()
    const rest = el.getBoundingClientRect().top
    const diagnostics = player.diagnostics
    player.destroy()
    return { dy: moved - rest, diagnostics }
  })
  expect(result.dy).toBeCloseTo(-3, 3)
  expect(result.diagnostics).toHaveLength(1)
  expect(result.diagnostics[0].target).toBe('gone')
})
test('offscreen playback freezes time and resumes without catching up', async ({
  page,
}) => {
  const result = await page.evaluate(async () => {
    const host = document.querySelector('#modern') as HTMLElement
    host.style.position = 'absolute'
    host.style.top = '2000px'
    host.innerHTML =
      '<svg xmlns="http://www.w3.org/2000/svg"><rect id="part" width="20" height="20"/></svg>'
    const svg = host.querySelector('svg')!
    const player = await (window as any).createSvgMotion(
      svg,
      { kind: 'svg', source: svg.outerHTML },
      {
        version: 1,
        presets: [{ id: 'p', target: 'part', verb: 'bob', period: 2 }],
      },
    )
    await new Promise((r) => setTimeout(r, 80))
    player.play()
    await new Promise((r) => setTimeout(r, 150))
    const hidden = player.time
    host.scrollIntoView()
    await new Promise((r) => setTimeout(r, 100))
    const resumed = player.time
    player.destroy()
    return { hidden, resumed }
  })
  expect(result.hidden).toBe(0)
  expect(result.resumed).toBeGreaterThan(0)
  expect(result.resumed).toBeLessThan(0.2)
})
