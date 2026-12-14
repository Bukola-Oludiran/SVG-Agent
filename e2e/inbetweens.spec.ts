import { test, expect } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import type { PoseInterval } from '../src/characters/interval'

for (const id of ['reach', 'walk', 'turn', 'flight']) {
  test('Composition-space pose landmarks: ' + id, async ({ page }, info) => {
    const dir = info.outputPath(id)
    const base = 'examples/poses/' + id
    const plan: PoseInterval = JSON.parse(
      readFileSync(base + '.poses.json', 'utf8'),
    )
    execFileSync(process.execPath, [
      '--import',
      'tsx',
      'scripts/inbetweens.mts',
      base + '.project.json',
      base + '.poses.json',
      dir,
    ])
    await page.goto('/studio.html')
    await page.locator('#open').setInputFiles(dir + '/baked.project.json')
    await expect(page.locator('#stage #pilot')).toBeAttached()
    await page.waitForFunction(() => !!(window as any).motionStudio?.player)
    const result = await page.evaluate((p) => {
      const api = (window as any).motionStudio,
        svg = document.querySelector<SVGSVGElement>('#stage svg')!
      function at(id: string, x: number, y: number) {
        const el = svg.querySelector<SVGGraphicsElement>('#' + id)!
        return new DOMPoint(x, y)
          .matrixTransform(el.getScreenCTM()!)
          .matrixTransform(svg.getScreenCTM()!.inverse())
      }
      let contact = 0,
        hard = 0,
        secondary = 0
      for (let frame = 0; frame <= p.keys.at(-1)!.frame; frame++) {
        api.player.seek(frame / p.fps)
        const key = p.keys.find((k) => k.frame === frame)
        for (const [role, l] of Object.entries(p.character.limbs)) {
          const [x, y] = l.chain.tip
          const point = at(
            l.lower,
            p.character.facing === 'left' ? 800 - x : x,
            y,
          )
          const error = ([a, b]: number[]) =>
            Math.hypot(point.x - a!, point.y - b!)
          if (key) hard = Math.max(hard, error(key.goals[role]!))
          const pin = p.contacts.find(
            (c) => c.limb === role && c.start <= frame && c.end >= frame,
          )
          if (pin)
            contact = Math.max(
              contact,
              error(pin.point ?? p.character.props[pin.prop!]!.handle),
            )
        }
        if (p.secondary) {
          const body = at('pilot', 344, 207),
            cloth = at('tail0', 344, 207)
          secondary = Math.max(
            secondary,
            Math.hypot(body.x - cloth.x, body.y - cloth.y),
          )
        }
      }
      return { contact, hard, secondary }
    }, plan)
    expect(result.contact).toBeLessThanOrEqual(1)
    expect(result.hard).toBeLessThan(0.001)
    expect(result.secondary).toBeLessThan(0.02)
    console.log(id, JSON.stringify(result))
  })
}
test('Studio compares spacings, revises a local breakdown and undoes a range', async ({
  page,
}) => {
  await page.goto('/studio.html')
  await page.locator('#open').setInputFiles('examples/poses/reach.project.json')
  await page.locator('#poses summary').click()
  await page
    .locator('#pose-file')
    .setInputFiles('examples/poses/reach.poses.json')
  const message = page.locator('#pose-report')
  await expect(message).toContainText('A · max contact')
  await page.locator('#scrub').fill('0.5')
  const pose = () => page.locator('#stage #pilot').getAttribute('transform')
  const a = await pose()
  await page.click('#pose-view-b')
  expect(await pose()).not.toBe(a)
  await page.click('#pose-view-a')
  expect(await pose()).toBe(a)
  await page.fill('#pose-frame', '21')
  await page.click('#pose-move')
  await expect(message).toContainText('2 intervals rebuilt')
  await page.fill('#pose-from', '12')
  await page.fill('#pose-to', '34')
  await page.click('#pose-step')
  await expect(page.locator('#time')).toHaveText('0.54s')
  await page.click('#pose-accept')
  await expect(message).toContainText('Accepted frames 12–34')
  const count = () =>
    page.evaluate(
      () => (window as any).motionStudio.project.motion.tracks.length,
    )
  expect(await count()).toBeGreaterThan(1)
  await page.click('#undo')
  await expect.poll(count).toBe(1)
  await page.fill('#pose-x', '300')
  await page.click('#pose-move')
  await expect(message).toContainText('Unreachable')
  await page.click('#pose-accept')
  await expect(message).toContainText('Cannot accept')
  expect(await count()).toBe(1)
})

test('Blind review only reveals methods after two choices and saves locally', async ({
  page,
}, info) => {
  const { pathToFileURL } = await import('node:url')
  const html = info.outputPath('review.html')
  execFileSync(process.execPath, [
    '--import',
    'tsx',
    'scripts/pose-review.mts',
    html,
  ])
  await page.context().setOffline(true)
  await page.goto(pathToFileURL(html).href)
  await expect(page.locator('article svg')).toHaveCount(2)
  await page.click('#step')
  await expect(page.locator('#count')).toHaveText('Frame 1')
  await page.getByRole('button', { name: 'Tie' }).click()
  await expect(page.locator('#report')).toBeDisabled()
  await page.selectOption('#study', { label: 'Walk' })
  await page.getByRole('button', { name: 'Tie' }).click()
  await expect(page.locator('#summary')).toBeEmpty()
  const pending = page.waitForEvent('download')
  await page.click('#report')
  const saved = await pending
  const data = JSON.parse(readFileSync(await saved.path(), 'utf8'))
  expect(data.results.map((row: { choice: string }) => row.choice)).toEqual([
    'tie',
    'tie',
  ])
  await expect(page.locator('#summary')).toContainText('frames corrected')
})
