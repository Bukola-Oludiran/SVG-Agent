import { test, expect } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { learnAction, retargetAction } from '../src/characters/actions'
import { emptyMotion, parseProject } from '../src/motion/core'
function example() {
  const read = (name: string) => readFileSync('examples/' + name, 'utf8')
  const json = (name: string) => JSON.parse(read(name))
  const text = read('repertoire/fox.svg')
  const project = parseProject({
    version: 1,
    asset: { kind: 'svg', source: text },
    source: { kind: 'svg', text },
    motion: emptyMotion(),
  })
  const recipe = learnAction(
    json('pickup/action.json'),
    json('repertoire/robot.json'),
    { limb: 'arm.right', hand: 'grasp', prop: 'drink' },
  )
  const mapped = retargetAction(project, json('repertoire/fox.json'), recipe)
  return {
    id: 'test',
    title: 'Fox',
    version: 1,
    width: 1280,
    height: 720,
    fps: 24,
    background: '#123456',
    projects: { main: mapped.project },
    shots: [0, 60].map((start, i) => ({
      id: i ? 'lift' : 'reach',
      motionStartFrame: start,
      durationFrames: i ? 84 : 60,
      project: 'main',
      performance: mapped.performance,
      camera: [{ frame: 0, x: 640, y: 360, scale: i ? 1.25 : 1 }],
    })),
  }
}
test('holds one performance from the shot editor and keeps the paw on the handle', async ({
  page,
}) => {
  await page.goto('/film.html')
  await page.waitForFunction(() => !!(window as any).filmCapture)
  await page.evaluate((f) => (window as any).filmCapture.load(f), example())
  const sample = (frames: number[]) =>
    page.evaluate(async (list) => {
      const api = (window as any).filmCapture,
        results = []
      for (const f of list) {
        await api.seek(f / 24)
        const at = (id: string, x: number, y: number) => {
          const node = [
            ...document.querySelectorAll<SVGGraphicsElement>('#stage #' + id),
          ].find((el) => getComputedStyle(el).visibility === 'visible')!
          return new DOMPoint(x, y).matrixTransform(node.getScreenCTM()!)
        }
        const a = at('paw', 860, 363),
          b = at('teacup', 817, 477)
        // Opening the timing panel can scroll the document. Compare stage coordinates.
        const stage = document.querySelector('#stage')!.getBoundingClientRect()
        results.push({
          x: a.x - stage.x,
          y: a.y - stage.y,
          gap: Math.hypot(a.x - b.x, a.y - b.y),
        })
      }
      return results
    }, frames)
  const [one, two, three] = await sample([59, 60, 104])
  await page.locator('#direction summary').click()
  await page.locator('#timing-shot').selectOption('lift')
  await page.locator('#timing-start').fill('24')
  await page.locator('#timing-duration').fill('6')
  await page.locator('#apply-hold').click()
  await expect(page.locator('#status')).toContainText('Applied timing to lift')
  const [moved, cut, prior, ...contact] = await sample([
    110,
    60,
    59,
    ...Array.from({ length: 78 }, (_, i) => 125 - i),
  ])
  const samePose = (actual: typeof moved, expected: typeof moved) => {
    expect(actual.x).toBeCloseTo(expected.x, 5)
    expect(actual.y).toBeCloseTo(expected.y, 5)
  }
  samePose(moved, three)
  samePose(cut, two)
  samePose(prior, one)
  expect(Math.max(...contact.map((p) => p.gap))).toBeLessThan(1)
  await expect(page.locator('#cut-list')).toContainText('frames 59 / 60')
  const file = page.waitForEvent('download')
  await page.locator('#portable').click()
  const path = await (await file).path()
  const downloaded = JSON.parse(readFileSync(path!, 'utf8'))
  expect(downloaded.shots[1].performance).toBeUndefined()
  await page.locator('#undo-hold').click()
  await expect(page.locator('#status')).toContainText(
    'Previous timing restored',
  )
  samePose((await sample([104]))[0], three)
  await page.evaluate((f) => (window as any).filmCapture.load(f), downloaded)
  samePose((await sample([110]))[0], three)
})
