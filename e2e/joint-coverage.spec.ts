import { test, expect } from '@playwright/test'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import {
  control,
  switchTakes,
  fixtures,
} from '../scripts/performance/switch.mts'
import { buildTake } from '../scripts/review/reach-session'
import { compileMotion, type StudioProject } from '../src/motion/core'
import { svgTargetSpace, transformPoint } from '../src/motion/spaces'
import { armControl } from '../scripts/review/joint-demo.mts'
import { jointCommand } from '../scripts/review/joint-cli.mts'
import { applyJoints } from '../src/characters/joint-coverage'
import { verifyJoints } from '../scripts/review/joint-check.mts'

test('preserves contact, independent wrist motion and palm dimensions on all 27 frames', async ({
  page,
}, info) => {
  const { film, job } = armControl()
  const source = info.outputPath('source.json'),
    recipe = info.outputPath('plan.json'),
    out = info.outputPath('review')
  writeFileSync(source, JSON.stringify(film))
  writeFileSync(
    recipe,
    JSON.stringify({ version: 1, jobs: [{ ...job, shot: 'Switch' }] }),
  )
  await jointCommand('joint-patch', [source, out, recipe])
  const report = JSON.parse(readFileSync(join(out, 'report.json'), 'utf8'))
  const { frames, summary } = report.shots[0]
  expect(frames).toHaveLength(27)
  expect(frames[0].before.image).toBeUndefined()
  expect(summary).toMatchObject({
    ok: true,
    contacts: 11,
    lows: [468, 473, 481],
    maxPalmChange: 0,
  })
  expect(summary.stripCounts).toContainEqual(
    expect.objectContaining({ name: 'Wrist', after: 14 }),
  )
  expect(summary.stripCounts).toContainEqual(
    expect.objectContaining({ name: 'Shoulder', after: 3 }),
  )
  expect(summary.peak).toBeLessThan(0.01)
  for (const row of frames) {
    expect(row.after.padPainted).toBe(true)
    expect(row.after.strips[3].above).toBe(true)
    expect(row.before.strips[3].above).toBe(false)
  }
  expect(frames[0].before.strips[2].above).toBe(false)
  await page.goto(pathToFileURL(join(out, 'index.html')).href)
  await page.getByRole('button', { name: '473' }).click()
  await expect(page.locator('#time')).toContainText('473 · contact')
  await page.check('#dots')
  await page.selectOption('#zoom', { label: 'Wrist' })
  await page.keyboard.press('Tab')
  await page.click('#prev')
  await expect(page.locator('#time')).toContainText('472')
  await expect(
    jointCommand('joint-patch', [source, out, recipe]),
  ).rejects.toThrow(/EEXIST/)
})
test('refuses a gap in the middle even with enough total hits, and saves evidence', async ({}, info) => {
  const { film, job } = armControl()
  const shot = film.shots[0]!
  shot.durationFrames = 1
  delete job.arm.reach
  job.arm.seatPath = 'M250 760H360V801H250Z M250 828H360V865H250Z'
  job.strips[0].minimum = 2
  const source = info.outputPath('source.json'),
    recipe = info.outputPath('plan.json'),
    out = info.outputPath('rejected')
  writeFileSync(source, JSON.stringify(film))
  writeFileSync(
    recipe,
    JSON.stringify({ version: 1, jobs: [{ ...job, shot: shot.id }] }),
  )
  await expect(
    jointCommand('joint-patch', [source, out, recipe]),
  ).rejects.toThrow(/Open centre/)
  expect(existsSync(join(out, 'crop.png'))).toBe(true)
  expect(existsSync(join(out, 'revised.json'))).toBe(false)
  expect(
    JSON.parse(readFileSync(join(out, 'rejected.json'), 'utf8')).frame,
  ).toBe(459)
})
test('retains the end test even with a low total threshold', async () => {
  const { film, job } = armControl()
  film.shots[0]!.durationFrames = 1
  delete job.arm.reach
  job.arm.seatPath = 'M250 760H360V829H250Z'
  job.strips[0].minimum = 1
  const result = applyJoints(film, {
    version: 1,
    jobs: [{ ...job, shot: 'Switch' }],
  })
  const proof = await verifyJoints(film, result.film, result.plan)
  expect(proof.shots[0]!.frames[0]!.after.strips[0]!.issue).toBe('Open end')
})

test('the sleeve pivots on the outer shoulder while the original wrist and fingertip paths stay fixed', () => {
  const read = (name: string) =>
    JSON.parse(
      readFileSync(new URL('switch/' + name + '.json', fixtures), 'utf8'),
    )
  const old = control()
  old.projects.bridge = switchTakes(old).rest
  const original = buildTake(old, read('rig'), read('arcs'))
  const { film, job } = armControl()
  const rig = job.arm.reach
  const result = applyJoints(film, {
    version: 1,
    jobs: [{ ...job, shot: 'Switch' }],
  })
  const revised = result.film.projects[result.film.shots[0]!.project]!
  function space(project: StudioProject, id: string) {
    if (project.asset.kind !== 'svg') throw Error('Expected SVG')
    return svgTargetSpace(project.asset, compileMotion(project.motion), id)
  }
  const shoulder = space(revised, rig.upper)
  const pairs = [
    { id: rig.hand, point: rig.chain.tip },
    { id: rig.finger, point: rig.pad },
  ].map(({ id, point }) => ({
    point,
    before: space(original.film.projects.bridge!, id),
    after: space(revised, id),
  }))
  for (const [frame] of rig.chart) {
    const time = frame / rig.fps
    const [x, y] = transformPoint(shoulder.at(time), rig.chain.root)
    expect(x).toBeCloseTo(307, 3)
    expect(y).toBeCloseTo(810, 3)
    for (const { point, before, after } of pairs) {
      const start = transformPoint(before.at(time), point)
      const end = transformPoint(after.at(time), point)
      expect(Math.hypot(end[0] - start[0], end[1] - start[1])).toBeLessThan(
        0.001,
      )
    }
  }
})
