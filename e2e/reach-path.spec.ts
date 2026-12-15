import { test, expect } from '@playwright/test'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { writeFileSync } from 'node:fs'
import { reachDemo, reachCommand } from '../scripts/review/reach-cli.mts'
import {
  buildTake,
  tracePlan,
  verifyTake,
} from '../scripts/review/reach-session'
import {
  artwork,
  keyTrack,
  replaceArt,
} from '../scripts/performance/switch.mts'
import { mount, sampleFrame } from '../scripts/review/trace-cli.mts'

test('the other arm follows its moving shoulder in a different camera', async ({
  page,
}) => {
  const { source, rig, edits } = await reachDemo()
  const project = source.projects.bridge!
  replaceArt(
    project,
    artwork(project)
      .replace(
        '<g id="skipSwitch"',
        '<g transform="translate(1920 0) scale(-1 1)"><g id="skipSwitch"',
      )
      .replace('</svg>', '</g></svg>'),
  )
  project.motion.tracks.push(
    keyTrack('reach', 'x', [
      [0, 0],
      [459, 0],
      [477, -9],
      [485, -2],
    ]),
    keyTrack(
      'reach',
      'rotation',
      [
        [0, 0],
        [463, 0],
        [479, 3],
        [485, 0],
      ],
      [1456, 812],
    ),
  )
  source.shots[0]!.camera = [
    { frame: 0, x: 1030, y: 784, scale: 1.3 },
    { frame: 26, x: 1075, y: 790, scale: 1.75 },
  ]
  const take = buildTake(source, rig, edits)
  await mount(page, take.film, tracePlan(take.film, rig))
  const frames = []
  for (let i = 0; i < 27; i++) frames.push(await sampleFrame(page, i))
  const proof = verifyTake(take, rig, frames)
  expect(proof.checked).toBe(11)
  expect(proof.peak).toBeLessThan(0.01)
  expect(proof.lows).toEqual([468, 473, 481])
  expect(
    Math.max(...proof.measurements.map((r) => r.errors.shoulder)),
  ).toBeLessThan(0.01)
  expect(frames[0]!.measurements[1]!.subject.document![0]).not.toBeCloseTo(
    frames[18]!.measurements[1]!.subject.document![0]!,
  )
})
test('isolated editor keeps the accepted take on failure and can restore one lift', async ({
  page,
}, info) => {
  const dir = info.outputPath('desk')
  await reachCommand('reach-demo', [dir])
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto(pathToFileURL(join(dir, 'index.html')).href)
  const proof = page.locator('#proof')
  await expect(proof).toContainText('11 contacts')
  const { edits } = await reachDemo()
  edits.segments[0].shape = { kind: 'drawn', points: [[5000, 0]] }
  const file = info.outputPath('bad.json')
  writeFileSync(file, JSON.stringify(edits))
  await page.setInputFiles('#load', file)
  await expect(page.locator('#message')).toContainText('Frame 460')
  await expect(proof).toContainText('11 contacts')
  await page.selectOption('#segment', '2')
  await page.click('#restore')
  await expect(page.locator('#shape')).toHaveValue('reference')
  await expect(proof).toContainText('Verify in player')
  await page.click('#check')
  await expect(proof).toContainText('11 contacts')
  await page.click('#undo')
  await expect(page.locator('#shape')).toHaveValue('curve')
  await page.selectOption('#segment', '3')
  await page.selectOption('#shape', 'line')
  await expect(page.locator('#export')).toBeDisabled()
  await page.click('#check')
  await expect(page.locator('#export')).toBeEnabled()
  expect(errors).toEqual([])
})

test('the sleeve overlaps the shoulder and the wrist extends under the cuff through both reaches', async ({
  page,
}) => {
  // Sample the inside edge of this drawing in cuff coordinates. Coincident
  // joint pivots alone could still leave the back of the hand exposed.
  const { source, rig, edits } = await reachDemo()

  for (const e of [{ version: 1, segments: [] }, edits]) {
    const { film } = buildTake(source, rig, e)

    await mount(page, film, tracePlan(film, rig))
    const counts = []
    for (let f = 0; f < 27; f++) {
      await sampleFrame(page, f)
      counts.push(
        await page.evaluate(() => {
          const rim =
            document.querySelector<SVGGeometryElement>('#cuff-front path')!
          const palm = Array.from(
            document.querySelectorAll<SVGGeometryElement>('#palm path'),
          ).filter((p) => p.getAttribute('fill') !== 'none')
          const matrix = rim.getScreenCTM()!
          const seat = document.querySelector<SVGGeometryElement>(
            '#shoulder-seat path',
          )!
          const upper =
            document.querySelector<SVGGeometryElement>('#sleeve > path')!
          // A short line inside the top of the rotating sleeve stays on the torso.
          for (const x of [436, 464, 492]) {
            const local = new DOMPoint(x, 826)
            const inSeat = local
              .matrixTransform(upper.getScreenCTM()!)
              .matrixTransform(seat.getScreenCTM()!.inverse())
            if (!seat.isPointInFill(inSeat) || !upper.isPointInFill(local))
              return 0
          }
          const strip = []
          for (let i = 0; i <= 16; i++) {
            const p = new DOMPoint(
              758 + 47 * (0.1 + i * 0.05) - 5,
              779 + 105 * (0.1 + i * 0.05) + 2,
            )
            const hit = palm.some((el) =>
              el.isPointInFill(
                p
                  .matrixTransform(matrix)
                  .matrixTransform(el.getScreenCTM()!.inverse()),
              ),
            )
            strip.push(hit && rim.isPointInFill(p))
          }
          // A central gap can still look detached even with good coverage at both ends.
          return strip.slice(6, 11).every(Boolean)
            ? strip.filter(Boolean).length
            : 0
        }),
      )
    }
    await page.evaluate(() => window.traceSession.destroy())
    expect(Math.min(...counts)).toBeGreaterThanOrEqual(14)
  }
})
