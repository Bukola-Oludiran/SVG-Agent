import { test, expect } from '@playwright/test'
import { mkdirSync, readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { parseProject } from '../src/motion/core'
import { parseStage } from '../src/spatial/schema'
import { bakeStage } from '../src/spatial/compile'
import { fingerprint } from '../src/film/continuity/schema'

test('offline perspective edits preserve shared grips and reject unreachable targets', async ({
  page,
  context,
}, info) => {
  const { spatialExample } = await import('../scripts/spatial/demo.mts')
  const { editor } = await import('../scripts/spatial/editor.mts')
  const { base, rig, plan, stage } = spatialExample()
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('request', (req) => {
    if (!req.url().startsWith('file:')) errors.push(req.url())
  })
  mkdirSync(info.outputDir, { recursive: true })
  await editor(info.outputDir, base, rig, plan, stage)
  await context.setOffline(true)
  await page.goto(pathToFileURL(info.outputPath('review.html')).href)
  const field = (id: string) => page.locator('#' + id)
  const click = (id: string) => field(id).click()
  const number = (id: string, value: number) => field(id).fill(String(value))
  const download = async (id: string) => {
    const file = page.waitForEvent('download')
    await click(id)
    return JSON.parse(
      readFileSync(await (await file).path(), 'utf8'),
    ) as unknown
  }
  await expect(field('status')).toContainText(
    'Verified all ' + plan.frames + ' frames',
  )
  await click('play')
  await expect(field('seek')).not.toHaveValue('0')
  await click('play')
  // At a head change, expose exactly one view and close both eyes on
  // either side of the switch. Seek out of order to test held drawings.
  const changes = base.motion.tracks.find(
    (t) => t.target === 'turned' && t.property === 'visible',
  )!.keys
  expect(changes).toHaveLength(3)
  for (const key of changes.slice(1)) {
    const cut = Math.round(key.time * plan.fps)
    for (const frame of [cut, cut - 1]) {
      await number('seek', frame)
      const frontal = frame === cut ? !!key.value : !key.value
      await expect(field('turned')).toHaveCSS('opacity', frontal ? '1' : '0')
      await expect(field('three-quarter')).toHaveCSS(
        'opacity',
        frontal ? '0' : '1',
      )
      for (const side of ['L', 'R']) {
        const prefix =
          (frontal ? 'turn-' : '') + 'mira-face-eye' + side + '-lid-'
        const levels = await page.evaluate(
          (name) =>
            Array.from(
              { length: 9 },
              (_, i) =>
                getComputedStyle(document.getElementById(name + i)!).opacity,
            ),
          prefix,
        )
        expect(levels).toEqual([...Array(8).fill('0'), '1'])
      }
    }
  }
  await click('jump')
  const transfer = plan.props[0]!.owners[1]!.frame
  await expect(field('seek')).toHaveValue(String(transfer))
  await expect(field('count')).toHaveText('2')
  await click('guides')
  await expect(field('overlay')).toBeVisible()
  await click('compare')
  await expect(field('overlay')).toBeHidden()
  await expect(field('seek')).toHaveValue(String(transfer))
  await click('spatial')
  await expect(field('overlay')).toBeVisible()
  await expect(field('seek')).toHaveValue(String(transfer))
  // Keep the verified scene on screen after a bad draft. No draft can be exported.
  await number('propZ', stage.props[0]!.depth[0]!.z + 1000)
  await expect(field('save')).toBeDisabled()
  await click('apply')
  await expect(field('status')).toContainText(/frame 0\b/i)
  await expect(field('project')).toBeDisabled()
  await expect(field('seek')).toHaveValue('0')
  await click('reset')
  await field('camera').selectOption({ index: 1 })
  const lens = stage.camera[1]!
  await expect(field('seek')).toHaveValue(String(lens.frame))
  await number('focal', lens.focal + 1)
  await field('parcel').selectOption({ index: 1 })
  const prop = stage.props[0]!.depth[1]!
  await number('yaw', prop.yaw + 0.05)
  await click('apply')
  await expect(field('status')).toContainText('Verified all')
  const result = parseStage(await download('save'), rig, plan)
  expect(result.stage.camera[1]!.focal).toBe(lens.focal + 1)
  expect(result.stage.props[0]!.depth[1]!.yaw).toBe(prop.yaw + 0.05)
  const project = parseProject(await download('project'))
  expect(fingerprint(project)).toBe(
    fingerprint(bakeStage(base, rig, plan, result.stage).project),
  )

  await click('jump')
  // Measure the emitted transforms, independently of the 3D solver and guides.
  for (const width of [1270, 390, 320, 950]) {
    await page.setViewportSize({ width, height: 910 })
    const gap = await page.evaluate(async () => {
      await new Promise(requestAnimationFrame)
      await new Promise(requestAnimationFrame)
      if (document.documentElement.scrollWidth > window.innerWidth)
        throw Error('Horizontal overflow')
      const point = (id: string, x: number) =>
        new DOMPoint(x, 0).matrixTransform(
          document.querySelector<SVGGElement>('#stage #' + id)!.getScreenCTM()!,
        )
      return Math.max(
        ...['mira', 'sol'].map((actor, i) => {
          const hand = point(actor + '-near-hand', 18),
            handle = point('crate', i ? 60 : -60)
          return Math.hypot(hand.x - handle.x, hand.y - handle.y)
        }),
      )
    })
    expect(gap).toBeLessThan(0.02)
  }
  expect(errors).toEqual([])
})
