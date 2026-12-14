import { test, expect, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { fingerprint } from '../src/film/continuity/schema'

// Unnamed shapes exercise the sanitizer's extra part IDs with a raw file pin.
const art =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 80">' +
  '<g id="face"><g id="frontBody"><rect x="20" y="20" width="40" height="40"/></g></g>' +
  '<g id="side" opacity="0"><g id="sideBody"><rect x="30" y="20" width="20" height="40"/></g></g>' +
  '<g id="badge" data-motion-units="document"><circle cx="40" cy="20" r="2"/></g></svg>'
const sheet = {
  version: 1,
  id: 'guide',
  costume: 'blue',
  artHash: fingerprint(art),
  views: [
    ['front', 'face', 'frontBody'],
    ['right', 'side', 'sideBody'],
  ].map(([name, target, group]) => ({
    name,
    target,
    joints: [{ name: 'body', target: group, pivot: [40, 40] }],
    sockets: [{ name: 'tip', joint: 'body', point: [40, 20] }],
  })),
}
const plan = {
  version: 1,
  model: 'guide',
  fps: 24,
  frames: 192,
  cues: [
    { frame: 0, view: 'front' },
    { frame: 12, view: 'right' },
    { frame: 40, view: 'front' },
  ],
  attachments: [{ target: 'badge', socket: 'tip', point: [40, 20] }],
  channels: [
    {
      joint: 'body',
      keys: [
        { frame: 0, degrees: 0 },
        { frame: 24, degrees: 90 },
      ],
    },
  ],
}

const file = (name: string, value: unknown) => ({
  name,
  mimeType: 'application/json',
  buffer: Buffer.from(JSON.stringify(value)),
})
const svg = (value = art) => ({
  name: 'actor.svg',
  mimeType: 'image/svg+xml',
  buffer: Buffer.from(value),
})
async function load(page: Page) {
  await page.goto('/studio.html')
  await page.locator('#open').setInputFiles(svg())
  await page.locator('#model-sheet > summary').click()
  await page
    .locator('#model-file')
    .setInputFiles(file('guide.model.json', sheet))
  await expect(page.locator('#model-count')).toHaveText('2/8')
}
const count = (page: Page) =>
  page.evaluate(() => (window as any).motionStudio.project.motion.tracks.length)

test('model sheet previews the current pose in another view, edits a cue and undoes one bake', async ({
  page,
}) => {
  await load(page)
  const side = page.locator('#stage #side'),
    front = page.locator('#stage #face')
  const arrow = (name: string) =>
    page.locator('#model-angles').getByRole('button', { name, exact: true })
  await expect(arrow('Back')).toBeDisabled()
  await arrow('Right').click()
  await expect(side).toHaveCSS('opacity', '1')
  await expect(front).toHaveCSS('opacity', '0')
  await page.locator('#model-cancel').click()
  await expect(side).toHaveCSS('opacity', '0')
  await page.locator('#model-turn').setInputFiles(file('guide.turn.json', plan))
  const apply = page.locator('#model-apply')
  await expect(apply).toBeEnabled()
  await expect(page.locator('#scrub')).toHaveAttribute('max', '8')
  await page.locator('#model-cue').selectOption({ index: 1 })
  await expect(side).toHaveCSS('opacity', '1')
  const matrix = () =>
    page
      .locator('#stage #frontBody')
      .evaluate(
        (el) =>
          (el as SVGGraphicsElement).transform.baseVal.consolidate()?.matrix.a,
      )
  await arrow('Front').click()
  await expect(side).toHaveCSS('opacity', '0')
  expect(await matrix()).toBeCloseTo(Math.SQRT1_2, 4)
  await expect(apply).toBeDisabled()
  expect(await count(page)).toBe(0)
  await page.fill('#model-frame', '40')
  await page.click('#model-preview')
  await expect(page.locator('#model-report')).toContainText(
    'must start at frame zero',
  )
  await expect(apply).toBeDisabled()
  await page.fill('#model-frame', '24')
  await page.click('#model-preview')
  await expect(page.locator('#time')).toHaveText('1.00s')
  await page.locator('#scrub').fill('0.99')
  await expect(side).toHaveCSS('opacity', '0')
  await page.locator('#scrub').fill('1')
  await expect(side).toHaveCSS('opacity', '1')
  const prop = await page
    .locator('#stage #badge')
    .evaluate(
      (el) =>
        (el as SVGGraphicsElement).transform.baseVal.consolidate()?.matrix.e,
    )
  expect(prop).toBeCloseTo(20)
  await apply.click()
  await expect.poll(() => count(page)).toBe(6)
  await expect(page.locator('#model-report')).toContainText('Turn applied')
  const saved = page.waitForEvent('download')
  await page.click('#model-save')
  const output = JSON.parse(readFileSync(await (await saved).path(), 'utf8'))
  expect(output.cues[1]).toEqual({ frame: 24, view: 'right' })
  expect(output.channels).toEqual(plan.channels)
  expect(output.attachments).toEqual(plan.attachments)
  await page.click('#undo')
  await expect.poll(() => count(page)).toBe(0)
  await expect(side).toHaveCSS('opacity', '0')
  await expect(apply).toBeDisabled()
  await page.click('#redo')
  await expect.poll(() => count(page)).toBe(6)
  await expect(side).toHaveCSS('opacity', '1')
})

test('rejected turns and different artwork cannot apply the previous preview', async ({
  page,
}) => {
  await load(page)
  const turn = page.locator('#model-turn'),
    apply = page.locator('#model-apply')
  await turn.setInputFiles(file('guide.turn.json', plan))
  await expect(apply).toBeEnabled()
  await page.selectOption('#model-facing', 'right')
  await expect(apply).toBeDisabled()
  await page.click('#model-preview')
  await expect(page.locator('#stage #side')).toHaveCSS('opacity', '1')
  await expect(apply).toBeEnabled()
  await page.locator('#model-sheet > summary').click()
  await expect(page.locator('#stage #side')).toHaveCSS('opacity', '0')
  await page.locator('#model-sheet > summary').click()
  await expect(apply).toBeDisabled()
  await turn.setInputFiles(
    file('missing.turn.json', { ...plan, cues: [{ frame: 0, view: 'back' }] }),
  )
  await expect(page.locator('#model-report')).toContainText('back at frame 0')
  await expect(apply).toBeHidden()
  expect(await count(page)).toBe(0)
  await page
    .locator('#open')
    .setInputFiles(svg(art.replace('width="40"', 'width="39"')))
  await expect(page.locator('#model-info')).toBeHidden()
  await page
    .locator('#model-file')
    .setInputFiles(file('guide.model.json', sheet))
  await expect(page.locator('#model-report')).toContainText(
    'artwork has changed',
  )
  await expect(apply).toBeHidden()
})

test('the courier SVG keeps all eight views through Studio import and native playback', async ({
  page,
}) => {
  const { courier } = await import('../scripts/model/demo.mts')
  const { base, sheet, plan, turn } = courier()
  if (base.asset.kind !== 'svg') throw Error('Expected SVG')
  await page.goto('/studio.html')
  await page.locator('#open').setInputFiles(svg(base.asset.source))
  await page.locator('#model-sheet > summary').click()
  await page
    .locator('#model-file')
    .setInputFiles(file('mira.model.json', sheet))
  await expect(page.locator('#model-count')).toHaveText('8/8')
  await page.locator('#model-turn').setInputFiles(file('mira.turn.json', plan))
  await page.locator('#model-apply').click()
  await expect.poll(() => count(page)).toBe(turn.report.tracks.length)
  for (const cue of plan.cues) {
    await page
      .locator('#scrub')
      .fill(String(Math.ceil((100 * cue.frame) / plan.fps) / 100))
    await expect(page.locator('#stage #view-' + cue.view)).toHaveCSS(
      'opacity',
      '1',
    )
    await expect
      .poll(() =>
        page
          .locator('#stage [id^="view-"]')
          .evaluateAll(
            (nodes) =>
              nodes.filter((n) => getComputedStyle(n).opacity !== '0').length,
          ),
      )
      .toBe(1)
  }
})
