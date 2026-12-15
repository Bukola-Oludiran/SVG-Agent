import { test, expect } from '@playwright/test'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { writeFileSync, readFileSync } from 'node:fs'
import { emptyMotion } from '../src/motion/core'
import { parseFilm } from '../src/film/core'
import { applyFaces } from '../src/characters/face-coverage'
import { faceCommand } from '../scripts/review/face-cli.mts'
import { verifyFaces } from '../scripts/review/face-check.mts'

function scene() {
  const svg =
    '<svg xmlns="http://www.w3.org/2000/svg" width="320" height="180" viewBox="0 0 320 180"><g id="head" transform="translate(162 84) scale(-1 1)"><circle r="75" fill="#b76839"/><g id="eye"><ellipse cy="-4" rx="42" ry="32" fill="white"/><circle id="pupil" cx="-8" cy="0" r="11" fill="#214"/><g id="half" opacity="0"><path d="M-42 0Q0 -74 42 0Z" fill="#b76839"/></g></g><g id="closed" opacity="0"><path d="M-40 -5Q0 2 40 -5" fill="none" stroke="#214" stroke-width="3"/></g><g id="nose"><path d="M2 1Q14 18 25 20" fill="none" stroke="#214" stroke-width="3"/><circle cx="11" cy="31" r="5" fill="#ffa034"/></g></g></svg>'
  const tracks = [
    ['half', [0, 1, 0, 0]],
    ['closed', [0, 0, 1, 0]],
    ['eye', [1, 1, 0, 1]],
  ].map(([target, values]) => ({
    id: target,
    target,
    property: 'visible',
    keys: (values as number[]).map((value, i) => ({ time: i / 24, value })),
  }))
  return parseFilm({
    version: 1,
    id: 'faces',
    title: 'Turn',
    fps: 24,
    width: 320,
    height: 180,
    background: '#121324',
    projects: {
      hero: {
        version: 1,
        asset: { kind: 'svg', source: svg },
        source: { kind: 'svg', text: svg },
        motion: { ...emptyMotion(), tracks },
      },
    },
    shots: [
      {
        id: 'Turn',
        project: 'hero',
        durationFrames: 4,
        camera: [
          { frame: 0, x: 160, y: 90, scale: 1 },
          { frame: 3, x: 165, y: 89, scale: 1.1 },
        ],
      },
    ],
  })
}
const patch = {
  id: 'bridge',
  shots: ['Turn'],
  head: 'head',
  feature: 'nose',
  open: 'eye',
  half: 'half',
  closed: 'closed',
  bounds: [-9, -8, 31, 27],
  skin: [4, 9, 10, 18],
  crop: 104,
  backing: {
    start: [-4, 1],
    segments: [
      ['L', 14, 4],
      ['L', 25, 22],
      ['L', -4, 22],
    ],
    color: '#b76839',
  },
  join: {
    before: 'pupil',
    start: [-4, -4],
    segments: [['Q', -3, 0, 2, 1]],
    width: 2,
    color: '#221144',
  },
  protect: [{ name: 'stud', box: [7, 28, 15, 35] }],
}
test('a mirrored face retains its stud through a blink and camera change, with a reversible local edit', async ({
  page,
}, info) => {
  const input = info.outputPath('source.json'),
    recipe = info.outputPath('plan.json'),
    dir = info.outputPath('review'),
    output = info.outputPath('restored.json')
  const f = scene()
  writeFileSync(input, JSON.stringify(f))
  writeFileSync(recipe, JSON.stringify({ version: 1, patches: [patch] }))
  await faceCommand('face-patch', [input, dir, recipe])
  const report = JSON.parse(readFileSync(join(dir, 'report.json'), 'utf8'))
  expect(report.frames.map((f: any) => f.faces[0].state)).toEqual([
    'open',
    'half',
    'closed',
    'open',
  ])
  expect(report.ok).toBe(true)
  await faceCommand('face-undo', [
    join(dir, 'revised.json'),
    join(dir, 'undo.json'),
    output,
  ])
  expect(JSON.parse(readFileSync(output, 'utf8'))).toEqual(f)
  await page.goto(pathToFileURL(join(dir, 'index.html')).href)
  await page.click('#closed')
  await expect(page.locator('#pose')).toHaveText('CLOSED')
  await page.click('#hidden')
  await expect(page.locator('#b')).toContainText('eyes hidden')
  await page.click('#edit')
  const handle = page.locator('circle[data-idx="0"]')
  const box = await handle.boundingBox()
  await page.mouse.move(box!.x + box!.width / 2, box!.y + box!.height / 2)
  await page.mouse.down()
  await page.mouse.move(box!.x - 14, box!.y)
  await page.mouse.up()
  await expect(page.locator('#edits')).toContainText('Unverified draft')
  await page.click('#reset')
  await expect(page.locator('#edits')).toHaveText('')
})
test('a smaller backing cannot redefine the protected area to pass', async () => {
  const f = scene()
  const { film, plan } = applyFaces(f, {
    version: 1,
    patches: [
      {
        ...patch,
        backing: {
          ...patch.backing,
          segments: [
            ['L', 0, 1],
            ['L', 0, 3],
          ],
        },
      },
    ],
  })
  const review = await verifyFaces(f, film, plan)
  expect(review.ok).toBe(false)
  expect(review.frames[0]!.faces[0]!.missing).toBeGreaterThan(0)
  expect(review.frames[0]!.faces[0]!.leak).toBeGreaterThan(0)
})
