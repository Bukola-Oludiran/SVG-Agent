import { test, expect } from '@playwright/test'

const file = (data: unknown) => ({
  name: 'plan.json',
  mimeType: 'application/json',
  buffer: Buffer.from(JSON.stringify(data)),
})
const source =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 40 100 60"><g id="sky"><rect x="0" width="110" height="60" y="40" fill="#ffbc71"/></g><g id="tree"><rect id="twig" x="50" width="12" height="30" y="70"/></g></svg>'
const film = {
  version: 1,
  id: 'track',
  title: 'Track',
  width: 100,
  height: 60,
  fps: 2,
  background: '#102435',
  projects: {
    pass: {
      version: 1,
      source: { kind: 'svg', text: source },
      asset: { kind: 'svg', source },
      motion: {
        version: 1,
        tracks: [
          {
            id: 'twig-x',
            target: 'twig',
            property: 'x',
            keys: [{ time: 0, value: 4 }],
          },
        ],
      },
    },
  },
  shots: [
    {
      id: 'pass',
      project: 'pass',
      durationFrames: 5,
      camera: [
        { frame: 0, x: 50, y: 30, scale: 1 },
        { frame: 4, x: 70, y: 30, scale: 1 },
      ],
    },
  ],
}
const plan = {
  version: 1,
  shot: 'pass',
  referenceDepth: 1,
  layers: [
    {
      target: 'sky',
      depth: 2,
      overscan: { x: 0, y: 0, width: 110, height: 60 },
    },
    { target: 'tree', depth: 1, local: { x: 2, scale: 0.5 } },
  ],
}

test('depth editor preserves the playhead, applies child motion before projection and restores coverage on undo', async ({
  page,
}) => {
  await page.goto('/film.html')
  await page.locator('#open').setInputFiles(file(film))
  await expect(page.locator('#status')).toContainText('Ready')
  await page.evaluate(() => (window as any).filmCapture.seek(2))
  await page.locator('#planes summary').click()
  await page.locator('#open-depth').setInputFiles(file(plan))
  await expect(page.locator('#coverage')).toContainText('covers all 5')
  const x = () =>
    page.evaluate(() => {
      const svg = document.querySelector('#stage svg')!
      const rect = svg.getBoundingClientRect()
      return (
        ((document.querySelector('#twig')!.getBoundingClientRect().left -
          rect.left) *
          100) /
        rect.width
      )
    })
  expect(await x()).toBeCloseTo(34, 3)
  await page.locator('#distance').fill('1')
  await page.locator('#apply-depth').click()
  await expect(page.locator('#coverage')).toContainText('gap at frame 3')
  expect(await x()).toBeCloseTo(34, 3)
  await page.locator('#undo-depth').click()
  await expect(page.locator('#coverage')).toContainText('covers all 5')
  await page.locator('#plane').selectOption('tree')
  await page.locator('#distance').fill('0.5')
  await page.locator('#apply-depth').click()
  await expect(page.locator('#undo-depth')).toBeEnabled()
  expect(await x()).toBeCloseTo(14, 3)
  await page.locator('#distance').fill('0')
  await page.locator('#apply-depth').click()
  await expect(page.locator('#coverage')).toContainText('greater than 0')
  expect(await x()).toBeCloseTo(14, 3)
  const saved = page.waitForEvent('download')
  await page.locator('#save-depth').click()
  expect((await saved).suggestedFilename()).toBe('pass.depth.json')
  await page.locator('#open').setInputFiles(file({ ...film, title: 'Other' }))
  await expect(page.locator('#plane-editor')).toBeHidden()
})
