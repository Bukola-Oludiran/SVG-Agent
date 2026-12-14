import { test, expect } from '@playwright/test'
import { emptyMotion } from '../src/motion/core'
import lake from '../examples/dynamics/lake.dynamics.json' with { type: 'json' }

test('Wind preview, pins, rendered seams, revision fallback and undo', async ({
  page,
}) => {
  await page.goto('/studio.html')
  const art =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 960 540">' +
    [...lake.chains, ...lake.water]
      .flatMap((c) =>
        c.targets.map(
          (t) =>
            '<g id="' +
            t +
            '" data-motion-units="document"><circle cx="600" cy="240" r="8"/></g>',
        ),
      )
      .join('') +
    '</svg>'
  const load = async (id: string, data: unknown) =>
    page.locator(id).setInputFiles({
      name: 'data.json',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify(data)),
    })
  await load('#open', {
    version: 1,
    source: { kind: 'svg', text: art },
    asset: { kind: 'svg', source: art },
    motion: { ...emptyMotion(), previewDuration: 8 },
  })
  await page.locator('#dynamics summary').click()
  await load('#dyn-file', lake)
  const bake = page.locator('#dyn-bake'),
    status = page.locator('#dyn-message')
  await bake.click()
  await expect(status).toContainText('961 ticks')
  const drift = await page.evaluate((chains) => {
    const player = (window as any).motionStudio.player
    let max = 0
    for (const fps of [24, 30, 60])
      for (let i = 0; i < 8 * fps; i += 3) {
        const svg = document.querySelector<SVGSVGElement>('#stage svg')!
        svg.style.transform =
          i < fps ? '' : 'translate(-140px, 35px) scale(2.25)'
        player.seek(i / fps)
        for (const c of chains) {
          let last = new DOMPoint(...c.rest[0])
          c.targets.forEach((target, j) => {
            const m = document
              .querySelector<SVGGElement>('#stage #' + target)!
              .transform.baseVal.consolidate()!.matrix
            const point = new DOMPoint(...c.rest[j]).matrixTransform(m)
            max = Math.max(max, Math.hypot(point.x - last.x, point.y - last.y))
            last = new DOMPoint(...c.rest[j + 1]).matrixTransform(m)
          })
        }
      }
    return max
  }, lake.chains)
  expect(drift).toBeLessThan(0.5)
  await page.locator('#dyn-gust').selectOption({ index: 1 })
  await page.locator('#dyn-fx').fill('900')
  await bake.click()
  await expect(status).toContainText('601 ticks')
  await expect(status).toContainText('previous')
  await page.locator('#scrub').fill('1')
  await page.locator('#dyn-x').fill('610')
  await page.locator('#dyn-pin').click()
  await expect(status).toContainText('keys')
  const x = () =>
    page.evaluate(() => {
      const api = (window as any).motionStudio
      api.player.seek(1)
      return (
        new DOMPoint(605, 240).matrixTransform(
          document
            .querySelector<SVGGElement>('#stage #silk1')!
            .transform.baseVal.consolidate()!.matrix,
        ).x - 605
      )
    })
  expect(await x()).toBeCloseTo(5)
  await page.locator('#dyn-compare').click()
  expect(await x()).toBeCloseTo(0)
  await page.locator('#dyn-compare').click()
  expect(await x()).toBeCloseTo(5)
  await page.locator('#dyn-fx').fill('100001')
  await bake.click()
  await expect(status).toContainText('Kept the last bake')
  expect(await x()).toBeCloseTo(5)
  await page.locator('#undo').click()
  await expect.poll(x).toBeCloseTo(0)
})

test('Woven strip and reflections survive reverse seeks and Studio reload', async ({
  page,
}, info) => {
  const { execFileSync } = await import('node:child_process')
  const dir = info.outputPath('silk')
  execFileSync(process.execPath, [
    '--import',
    'tsx',
    'scripts/dynamics.mts',
    'examples/dynamics/silk.svg',
    'examples/dynamics/silk.dynamics.json',
    dir,
  ])
  await page.goto('/studio.html')
  await page.locator('#open').setInputFiles(dir + '/baked.project.json')
  await expect(
    page.locator('#stage [data-strip-profile]').first(),
  ).toBeAttached()
  await page.waitForFunction(() => !!(window as any).motionStudio?.player)
  const pose = (time: number) =>
    page.evaluate((t) => {
      const player = (window as any).motionStudio.player
      player.seek(t)
      const outline = document.querySelector(
        '#stage [data-motion-strip^="silk"] path',
      )!
      const glint = document.querySelector<SVGGElement>('#stage #wave10')!
      return {
        outline: outline.getAttribute('d'),
        opacity: glint.style.opacity,
        transform: glint.getAttribute('transform'),
      }
    }, time)
  const peak = await pose(2.25),
    settled = await pose(7.6)
  expect(peak.outline).not.toBe(settled.outline)
  expect(peak.opacity).not.toBe(settled.opacity)
  expect(peak.transform).not.toBe(settled.transform)
  expect(await pose(2.25)).toEqual(peak)
  const pending = page.waitForEvent('download')
  await page.click('#save')
  const saved = await pending
  const file = info.outputPath('reopened.project.json')
  await saved.saveAs(file)
  await page.reload()
  await page.locator('#open').setInputFiles(file)
  await expect(
    page.locator('#stage [data-strip-profile]').first(),
  ).toBeAttached()
  await page.waitForFunction(() => !!(window as any).motionStudio?.player)
  expect(await pose(2.25)).toEqual(peak)
})
