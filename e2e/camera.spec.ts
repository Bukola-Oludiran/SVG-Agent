import { test, expect } from '@playwright/test'
import { readFileSync, writeFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

test('directs the evaluated nested SVG after a motion offset and exports editable plans offline', async ({
  page,
}, info) => {
  const dir = info.outputPath('camera')
  const svg =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 200"><g id="body" transform="translate(20 0)"><rect id="bell" x="110" y="90" width="20" height="20"/></g></svg>'
  const film = {
    version: 1,
    id: 'camera',
    title: 'Test',
    width: 400,
    height: 200,
    fps: 10,
    background: '#ffffff',
    projects: {
      art: {
        version: 1,
        source: { kind: 'svg', text: svg },
        asset: { kind: 'svg', source: svg },
        motion: {
          version: 1,
          tracks: [
            {
              id: 'travel',
              property: 'x',
              target: 'body',
              keys: [
                { time: 0, value: 0 },
                { time: 5, value: 100 },
              ],
            },
          ],
        },
      },
    },
    shots: [
      {
        id: 'follow',
        project: 'art',
        durationFrames: 32,
        motionStartFrame: 10,
        camera: [{ frame: 0, x: 260, y: 100, scale: 2 }],
      },
    ],
  }
  const plan = {
    version: 1,
    shot: 'follow',
    poses: [{ mode: 'follow', frame: 0, target: 'bell', scale: 2 }],
  }
  const save = (name: string, data: unknown) => {
    const path = info.outputPath(name + '.json')
    writeFileSync(path, JSON.stringify(data))
    return path
  }
  execFileSync(process.execPath, [
    '--import',
    'tsx',
    'scripts/film-agent.mts',
    'camera',
    save('film', film),
    dir,
    save('plan', plan),
  ])
  const result = JSON.parse(
    readFileSync(join(dir, 'film.project.json'), 'utf8'),
  )
  expect(result.shots[0].camera[10].x).toBeCloseTo(180)
  await page.context().setOffline(true)
  await page.goto(pathToFileURL(join(dir, 'director.html')).href)
  await expect(page.locator('#status')).toContainText('32 frames checked')
  await page.fill('#zoom', '3')
  await page.click('#apply')
  await expect(page.locator('#undo')).toBeEnabled()
  const download = page.waitForEvent('download')
  await page.click('#plan')
  expect(
    JSON.parse(readFileSync(await (await download).path(), 'utf8')).poses[0]
      .scale,
  ).toBe(3)
  await page.click('#undo')
  await expect(page.locator('#zoom')).toHaveValue('2')
})
