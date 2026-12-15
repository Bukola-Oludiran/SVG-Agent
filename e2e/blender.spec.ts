import { test, expect } from '@playwright/test'
import { readFileSync, writeFileSync } from 'node:fs'
import { resolve, join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { inspectProjection } from '../src/spatial/blender'
import { parseProject } from '../src/motion/core'
import { fingerprint } from '../src/film/continuity/schema'

test('the rendered wrist follows the exported socket through a physical occluder in both directions', async ({
  page,
  context,
}, info) => {
  test.setTimeout(90000)
  const { command } = await import('../scripts/blender/cli.mts')
  const out = info.outputPath('offline')
  const file = resolve('examples/blender/cafe.json')
  const { cache } = inspectProjection(JSON.parse(readFileSync(file, 'utf8')))
  const samples = cache.rows.map((row) =>
    row.samples.find((s) => s.id === 'handle')!,
  )
  const errors: string[] = []
  await context.setOffline(true)
  page.on('request', (r) => {
    if (/^https?:/.test(r.url())) errors.push(r.url())
  })
  page.on('pageerror', (e) => errors.push(e.message))
  await command(['replay', file, out])
  await page.setViewportSize({ width: 1600, height: 1120 })
  await page.goto(pathToFileURL(join(out, 'review.html')).href)
  expect(errors).toEqual([])
  const field = (id: string) => page.locator('#' + id)
  await expect(field('time')).toHaveText('F 00')
  const rows = await page.evaluate((samples) => {
    const svg = document.querySelector('#stage svg') as SVGSVGElement
    const seek = document.querySelector<HTMLInputElement>('#seek')!
    const sign = document.querySelector<HTMLInputElement>('#obstacle')!
    function read(i: number, enabled: boolean) {
      if (sign.checked !== enabled) {
        sign.checked = enabled
        sign.dispatchEvent(new Event('change'))
      }
      seek.value = String(i)
      seek.dispatchEvent(new Event('input'))
      const world = DOMMatrix.fromMatrix(svg.getScreenCTM()!),
        inverse = world.inverse()
      const point = (id: string, x: number, y: number) =>
        inverse
          .multiply(
            svg.querySelector<SVGGraphicsElement>('#' + id)!.getScreenCTM()!,
          )
          .transformPoint({ x, y })
      const hand = point('hand', 876, 350),
        mug = point('mug', 843, 478),
        tip = point('lower', 876, 350)
      const {
        point: [x, y],
        hit,
      } = samples[i]!
      const p = world.transformPoint({ x, y })
      const surface = document.elementFromPoint(p.x, p.y)
      const covered = Boolean(surface?.closest('#medallion'))
      if (
        covered !== (enabled && !!hit) ||
        (!covered && !surface?.closest('#hand'))
      )
        throw Error('Wrong painted surface at ' + i + ': ' + surface?.localName)
      if (
        document.getElementById('paint')!.textContent !==
        (covered ? 'Covered' : 'Clear')
      )
        throw Error('Incorrect viewer reading at ' + i)
      return {
        frame: i,
        enabled,
        covered,
        wrist: Math.hypot(tip.x - x, tip.y - y),
        hand: Math.hypot(hand.x - x, hand.y - y),
        mug: Math.hypot(mug.x - x, mug.y - y),
        gap: Math.hypot(tip.x - mug.x, tip.y - mug.y),
      }
    }
    return [false, true].flatMap((enabled) => {
      const forward = samples.map((_, i) => read(i, enabled))
      for (let i = samples.length - 1; i >= 0; i--)
        if (JSON.stringify(read(i, enabled)) !== JSON.stringify(forward[i]))
          throw Error('Reverse disagreement at ' + i)
      return forward
    })
  }, samples)
  const hidden = rows.filter((r) => r.covered).map((r) => r.frame)
  expect(hidden).toEqual([52, 53, 54, 55, 56])
  const max = (key: 'wrist' | 'hand' | 'mug' | 'gap') =>
    Math.max(...rows.map((r) => r[key]))
  const report = {
    forward: rows.length,
    reverse: rows.length,
    hidden,
    maxWrist: max('wrist'),
    maxHand: max('hand'),
    maxMug: max('mug'),
    maxGap: max('gap'),
  }
  console.log(report)
  expect(
    Math.max(report.maxWrist, report.maxHand, report.maxMug, report.maxGap),
  ).toBeLessThan(0.001)
  writeFileSync(
    join(out, 'measurements.json'),
    JSON.stringify({ ...report, rows }, null, 2),
  )
  await field('play').click()
  await expect(field('play')).toHaveText('Pause')
  await expect(field('seek')).toHaveValue('71', { timeout: 10000 })
  await page.locator('[data-f="54"]').click()
  await field('guide').check()
  await expect(field('paint')).toHaveText('Covered')
  await page.screenshot({ path: join(out, 'review.png'), fullPage: true })
  await field('obstacle').uncheck()
  await expect(field('paint')).toHaveText('Clear')
  const download = async (id: string) => {
    const pending = page.waitForEvent('download')
    await field(id).click()
    return JSON.parse(readFileSync(await (await pending).path(), 'utf8'))
  }
  expect(fingerprint(inspectProjection(await download('cache')).cache)).toBe(
    fingerprint(cache),
  )
  const saved = parseProject(await download('save'))
  expect(fingerprint(saved)).toEqual(
    fingerprint(
      parseProject(JSON.parse(readFileSync(join(out, 'project.json'), 'utf8'))),
    ),
  )
  for (const width of [900, 390, 320]) {
    await page.setViewportSize({ width, height: 920 })
    await field('obstacle').check()
    await page.locator('[data-f="54"]').click()
    await expect(field('paint')).toHaveText('Covered')
    await page.locator('[data-f="57"]').click()
    await expect(field('paint')).toHaveText('Clear')
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width)
  }
  expect(errors).toEqual([])
})

// A cached replay stays part of every Studio run. Opt into a fresh export
// on a workstation that also has Blender.
if (process.env.SVG_AGENT_BLENDER) {
  test('reopening an actual Blender scene reproduces the handle and obstacle', async ({}, info) => {
    test.setTimeout(180000)
    const { command } = await import('../scripts/blender/cli.mts')
    const bin = process.env.SVG_AGENT_BLENDER!
    const demo = info.outputPath('authored'),
      again = info.outputPath('reopened')
    await command(['demo', demo, bin])
    await command([
      'export',
      join(demo, 'cafe.blend'),
      join(demo, 'points.json'),
      again,
      bin,
    ])
    const read = (folder: string, name: string) =>
      JSON.parse(readFileSync(join(folder, name + '.json'), 'utf8'))
    const a = inspectProjection(read(demo, 'cache')),
      b = inspectProjection(read(again, 'cache'), read(demo, 'expected'))
    expect(a.report.revision).toBe(b.report.revision)
    expect(b.report.points[0]!.occluded).toEqual([52, 53, 54, 55, 56])
    const old = inspectProjection(read('examples/blender', 'cafe'))
    for (const [i, r] of b.cache.rows.entries()) {
      const [x, y] = r.samples[0]!.point,
        [u, v] = old.cache.rows[i]!.samples[0]!.point
      expect(Math.hypot(x - u, y - v)).toBeLessThan(0.01)
    }
    const bad = read(demo, 'points')
    bad.points[0].object = 'MissingSocket'
    const invalid = info.outputPath('invalid.json')
    writeFileSync(invalid, JSON.stringify(bad))
    await expect(
      command([
        'export',
        join(demo, 'cafe.blend'),
        invalid,
        info.outputPath('missing'),
        bin,
      ]),
    ).rejects.toThrow(/Missing object MissingSocket at Blender frame 1/)
  })
}
