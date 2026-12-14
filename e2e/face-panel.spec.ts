import { test, expect, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { bakeFace } from '../src/characters/face'

const file = (name: string, value: unknown) => ({
  name,
  mimeType: 'application/json',
  buffer: Buffer.from(JSON.stringify(value)),
})
const count = (page: Page) =>
  page.evaluate(() => (window as any).motionStudio.project.motion.tracks.length)

async function open(page: Page, project: unknown) {
  await page.goto('/studio.html')
  await page.locator('#open').setInputFiles(file('turn.json', project))
  await page.locator('#face-panel > summary').click()
}

test('facial acting follows the turn, previews one drawing, saves the draft and undoes one bake', async ({
  page,
}) => {
  const { example } = await import('../scripts/face/demo.mts')
  const { base, rig, takes } = example()
  // A custom mouth exists only on the starting three-quarter view.
  const custom = rig.views
    .find((v) => v.name === 'front-right')!
    .mouth!.drawings.find((d) => d.name === 'smirk')!
  custom.name = 'aside'
  const take = takes[0]!
  const { sample } = bakeFace(base, rig, take)
  await open(page, base)
  await page.locator('#face-rig').setInputFiles(file('face.json', rig))
  await expect(page.locator('#face-load')).toBeVisible()
  await page.locator('#face-take').setInputFiles(file('take.json', take))
  const apply = page.locator('#face-apply')
  await expect(apply).toBeEnabled()
  await page.locator('#face-cancel').click()
  await expect(apply).toBeDisabled()
  expect(await count(page)).toBe(base.motion.tracks.length)
  await page.locator('#face-preview').click()
  await expect(apply).toBeEnabled()
  const first = sample(0)
  const next = take.keys.findIndex((k) => sample(k.frame).view !== first.view)
  expect(next).toBeGreaterThan(0)
  const key = page.locator('#face-key')
  await key.selectOption({ index: next })
  const other = rig.views.find(
    (v) => v.name === sample(take.keys[next]!.frame).view,
  )!
  await expect(page.locator('#stage #' + other.target)).toHaveCSS(
    'opacity',
    '1',
  )
  await page.getByText('One-frame mouth', { exact: true }).click()
  const aside = page.locator('#face-drawing option[value="aside"]')
  await expect(aside).toHaveCount(0)
  await key.selectOption({ index: 0 })
  await expect(aside).toHaveCount(1)
  await page.locator('#face-frame').fill('12')
  await expect(aside).toHaveCount(0)
  await page.locator('#face-frame').fill('0')
  const view = rig.views.find((v) => v.name === first.view)!
  await expect(page.locator('#stage #' + view.target)).toHaveCSS('opacity', '1')
  await page.locator('#face-expression').selectOption('disbelief')
  await page.locator('#face-strength').fill('1.7')
  await page.getByText('Fine controls', { exact: true }).click()
  await page.locator('#face-lidL').fill('-0.1')
  await expect(apply).toBeDisabled()
  await page.locator('#face-preview').click()
  await expect(page.locator('#face-report[data-error]')).toBeVisible()
  await page.locator('#face-lidL').fill('0.85')
  await page.locator('#face-jaw').fill('0.5')
  await page.locator('#face-preview').click()
  await expect(apply).toBeEnabled()
  const scrub = page.locator('#scrub')
  const seek = (frame: number) =>
    scrub.fill(String(Math.ceil((frame * 100) / take.fps) / 100))
  await page.locator('#face-frame').fill(String(take.frames))
  await expect(page.locator('#face-drawing')).toBeDisabled()
  await seek(2)
  await page.locator('#face-now').click()
  await expect(page.locator('#face-frame')).toHaveValue('2')
  await page.locator('#face-drawing').selectOption('round')
  await page.locator('#face-preview').click()
  await expect(apply).toBeEnabled()
  const mouth = page.locator(
    '#stage #' + view.mouth!.drawings.find((d) => d.name === 'round')!.target,
  )
  await expect(mouth).toHaveCSS('opacity', '1')
  await seek(3)
  await expect(mouth).toHaveCSS('opacity', '0')
  const saved = page.waitForEvent('download')
  await page.locator('#face-save').click()
  const draft = JSON.parse(readFileSync(await (await saved).path(), 'utf8'))
  expect(draft.keys[0]).toMatchObject({
    expression: 'disbelief',
    strength: 1.7,
    controls: { lidL: 0.85, jaw: 0.5 },
  })
  expect(draft.keys.slice(1)).toEqual(take.keys.slice(1))
  expect(draft.speech).toEqual(take.speech)
  expect(draft.edits).toContainEqual({ frame: 2, drawing: 'round' })
  const tracks = base.motion.tracks.length
  expect(await count(page)).toBe(tracks)
  await apply.click()
  const baked = bakeFace(base, rig, draft).project.motion.tracks.length
  await expect.poll(() => count(page)).toBe(baked)
  await expect(page.locator('#face-tools')).toBeHidden()
  await page.locator('#undo').click()
  await expect.poll(() => count(page)).toBe(tracks)
  await expect(page.locator('#face-strength')).toHaveValue('1.7')
  await expect(apply).toBeDisabled()
  await page.locator('#redo').click()
  await expect.poll(() => count(page)).toBe(baked)
  await page.locator('#demo').click()
  await expect(page.locator('#face-save')).toBeHidden()
  await expect(page.locator('#face-load')).toBeHidden()
})

test('facial acting rejects a changed pin and a face already baked into a project', async ({
  page,
}) => {
  const { example } = await import('../scripts/face/demo.mts')
  const { base, rig, takes } = example()
  const baked = bakeFace(base, rig, takes[0]).project
  await open(page, baked)
  const input = page.locator('#face-rig')
  const error = page.locator('#face-report[data-error]')
  await input.setInputFiles(
    file('changed.json', { ...rig, artHash: '0'.repeat(64) }),
  )
  await expect(error).toContainText('artwork has changed')
  await input.setInputFiles(file('face.json', rig))
  await expect(error).toContainText('Motion already owns')
  await expect(page.locator('#face-load')).toBeHidden()
  expect(await count(page)).toBe(baked.motion.tracks.length)
})
