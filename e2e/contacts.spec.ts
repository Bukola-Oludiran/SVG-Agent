import { test, expect } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { parseProject, emptyMotion } from '../src/motion/core'
import { bakeReach } from '../src/motion/ik'
const read = (path: string) =>
  JSON.parse(readFileSync('examples/' + path, 'utf8'))
const brace = read('plant/action.json'),
  motion = read('plant/motion.json'),
  toast = read('pickup/action.json')
function load(path: string, animation: unknown) {
  const text = readFileSync('examples/' + path, 'utf8')
  return parseProject({
    version: 1,
    asset: { kind: 'svg', source: text },
    source: { kind: 'svg', text },
    motion: animation,
  })
}
test('a planted foot follows the ground under zoom, pan, mirror and parent motion', async ({
  page,
}) => {
  const baked = bakeReach(load('plant/leg.svg', motion), brace).project
  await page.goto('/film.html')
  await page.waitForFunction(() => !!(window as any).filmCapture)
  await page.evaluate(
    (p) =>
      (window as any).filmCapture.load({
        version: 1,
        id: 'ground',
        title: 'Contact',
        width: 1280,
        height: 720,
        fps: 24,
        background: '#112236',
        projects: { main: p },
        shots: [
          {
            id: 'pan',
            project: 'main',
            durationFrames: 72,
            camera: [
              { frame: 0, x: 640, y: 360, scale: 1 },
              { frame: 71, x: 530, y: 380, scale: 1.35 },
            ],
          },
        ],
      }),
    baked,
  )
  for (const width of [1440, 840]) {
    await page.setViewportSize({ width, height: 920 })
    const result = await page.evaluate(async () => {
      await new Promise<void>((done) =>
        requestAnimationFrame(() => requestAnimationFrame(() => done())),
      )
      const center = (id: string) => {
        const r = document
          .querySelector('#stage #' + id)!
          .getBoundingClientRect()
        return { x: r.left + r.width / 2, y: r.top + r.height / 2 }
      }
      const marks: number[] = []
      let worst = 0
      for (const frame of [
        35,
        2,
        45,
        ...Array.from({ length: 72 }, (_, i) => 71 - i),
      ]) {
        await (window as any).filmCapture.seek(frame / 24)
        const a = center('foot'),
          b = center('mark')
        worst = Math.max(worst, Math.hypot(a.x - b.x, a.y - b.y))
        marks.push(b.x)
      }
      return { worst, pan: Math.max(...marks) - Math.min(...marks) }
    })
    expect(result.pan).toBeGreaterThan(40)
    expect(result.worst).toBeLessThan(1)
  }
})
test('a wrist-driven rotation keeps the prop handle attached across fractional seeks', async ({
  page,
}) => {
  const baked = bakeReach(load('pickup/cafe.svg', emptyMotion()), {
    ...toast,
    grip: { ...toast.grip, rotateWithWrist: true },
  }).project
  await page.goto('/studio.html')
  await page.waitForFunction(() => !!(window as any).motionStudio)
  await page.evaluate((p) => (window as any).motionStudio.load(p), baked)
  const worst = await page.evaluate(() => {
    let max = 0
    const at = (id: string, x: number, y: number) =>
      new DOMPoint(x, y).matrixTransform(
        document
          .querySelector<SVGGraphicsElement>('#stage #' + id)!
          .getScreenCTM()!,
      )
    for (let f = 119.75; f >= 48; f -= 0.25) {
      ;(window as any).motionStudio.player.seek(f / 24)
      const hand = at('hand', 876, 350),
        mug = at('mug', 843, 478)
      max = Math.max(max, Math.hypot(hand.x - mug.x, hand.y - mug.y))
    }
    return max
  })
  expect(worst).toBeLessThan(1)
})

test('the contact check detects a broken track and never accepts a missing landmark', async ({
  page,
}) => {
  const baked = bakeReach(load('plant/leg.svg', motion), brace).project
  await page.goto('/motion-capture.html')
  await page.waitForFunction(() => !!(window as any).motionCapture)
  const check = (project: typeof baked) =>
    page.evaluate(
      async ({ project, action }) => {
        const api = (window as any).motionCapture
        await api.load({ kind: 'json', source: JSON.stringify(project) })
        return api.contacts(action)
      },
      { project, action: brace },
    )
  expect((await check(baked))[0]).toMatchObject({ checked: 75, ok: true })
  baked.motion.tracks.find((t) => t.target === 'thigh')!.keys[35]!.value += 8
  expect((await check(baked))[0]).toMatchObject({ worstFrame: 35, ok: false })
  await expect(
    page.evaluate((a) => (window as any).motionCapture.contacts(a), {
      ...brace,
      lower: 'missing',
    }),
  ).rejects.toThrow(/Missing contact landmark/)
})
