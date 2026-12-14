import { test, expect } from '@playwright/test'
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { createHash } from 'node:crypto'

const svg =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 90"><rect width="160" height="90" fill="#18344c"/><circle id="pin" cx="48" cy="42" r="5" fill="#afd8d0"/><g id="link"><rect id="brass" x="48" y="39" width="30" height="6" fill="#efbe60"/></g></svg>'
const film = {
  version: 1,
  id: 'review',
  title: 'Fixture',
  width: 160,
  height: 90,
  fps: 10,
  background: '#18344c',
  projects: {
    rig: {
      version: 1,
      source: { kind: 'svg', text: svg },
      asset: { kind: 'svg', source: svg },
      motion: {
        version: 1,
        tracks: [
          {
            id: 'move',
            target: 'link',
            property: 'x',
            keys: [0, 0, 8, 4, 0, 0].map((value, i) => ({
              time: i / 10,
              value,
            })),
          },
        ],
      },
    },
  },
  shots: [
    {
      id: 'first',
      project: 'rig',
      durationFrames: 6,
      camera: [{ frame: 0, x: 80, y: 45, scale: 1 }],
    },
  ],
}
const plan = {
  version: 1,
  shot: 'first',
  lockedFrames: [0, 5],
  reviewFrames: [2],
  checks: [
    {
      kind: 'separation',
      id: 'hinge',
      target: 'link',
      anchor: 'pin',
      point: [48, 42],
      anchorPoint: [48, 42],
      threshold: 1,
    },
  ],
}
const cli = (...args: string[]) =>
  execFileSync(
    process.execPath,
    ['--import', 'tsx', 'scripts/film-agent.mts', ...args],
    { stdio: 'pipe' },
  )
const load = (file: string) => JSON.parse(readFileSync(file, 'utf8'))
test('rechecks both keys, renders adjacent poses, exports anonymous evidence and undoes only on the original revision', async ({
  page,
}, info) => {
  const input = info.outputPath('input.json'),
    settings = info.outputPath('plan.json'),
    out = info.outputPath('inspection')
  writeFileSync(input, JSON.stringify(film))
  writeFileSync(settings, JSON.stringify(plan))
  cli('review', input, out, settings, '--repair', 'first')
  const r = load(join(out, 'report.json'))
  expect(r.repair.accepted).toBe(true)
  expect(r.repair.attempts).toHaveLength(2)
  expect(
    r.repair.attempts[1].comparisons.map((x: { frame: number }) => x.frame),
  ).toEqual([0, 1, 2, 3, 4, 5])
  const dir = join(out, 'blind', r.narrative.packets[0].evidenceId)
  const evidence = load(join(dir, 'evidence.json'))
  expect(Object.keys(evidence).sort()).toEqual([
    'evidenceId',
    'images',
    'schemaVersion',
  ])
  for (const image of evidence.images)
    expect(
      createHash('sha256')
        .update(readFileSync(join(dir, image.filename)))
        .digest('hex'),
    ).toBe(image.sha256)
  await page.goto(pathToFileURL(join(out, 'review.html')).href)
  await expect(page.locator('#state')).toHaveText('Repair verified')
  await page.locator('#right').click()
  await expect(page.locator('#wipe')).toHaveValue('0')
  const fixed = join(out, 'repaired.film.json'),
    undo = join(out, 'undo.json')
  const restored = info.outputPath('restored.json')
  cli('review-undo', fixed, restored, undo)
  expect(
    load(restored).projects.rig.motion.tracks[0].keys.map(
      (k: { value: number }) => k.value,
    ),
  ).toEqual([0, 0, 8, 4, 0, 0])
  expect(() =>
    cli('review-undo', input, info.outputPath('stale.json'), undo),
  ).toThrow()
  expect(load(input)).toEqual(film)
})
test('refuses to save revisions that touch a locked frame, protected pixels or a protected child', async ({}, info) => {
  const input = info.outputPath('input.json')
  // The peak key at frame two also controls the locked interpolated frame three.
  const sparse = structuredClone(film)
  sparse.projects.rig.motion.tracks[0]!.keys.splice(3, 1)
  writeFileSync(input, JSON.stringify(sparse))
  const cases = [
    {
      name: 'frame',
      settings: { lockedFrames: [3] },
      reason: 'protected-pixels',
    },
    {
      name: 'region',
      settings: { regions: [[46, 30, 44, 20]] },
      reason: 'protected-pixels',
    },
    {
      name: 'child',
      settings: { protect: ['brass'] },
      reason: 'protected-target',
    },
  ]
  for (const c of cases) {
    const settings = info.outputPath(c.name + '.json'),
      out = info.outputPath(c.name)
    writeFileSync(settings, JSON.stringify({ ...plan, ...c.settings }))
    cli('review', input, out, settings, '--repair', 'first')
    const r = load(join(out, 'report.json'))
    expect(r.repair.accepted).toBe(false)
    expect(r.repair.attempts.at(-1).reasons).toContain(c.reason)
    expect(existsSync(join(out, 'repaired.film.json'))).toBe(false)
    expect(existsSync(join(out, 'undo.json'))).toBe(false)
  }
})
