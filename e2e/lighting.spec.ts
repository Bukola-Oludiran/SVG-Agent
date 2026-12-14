import { test, expect } from '@playwright/test'
import { readFileSync, writeFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
test('relights an animated SVG and downloads matching CLI and browser films offline', async ({
  page,
}, info) => {
  const dir = info.outputPath('lighting')
  const svg =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 100"><rect id="bell" x="42" y="22" width="56" height="58" fill="#AA6600"/></svg>'
  const film = {
    version: 1,
    id: 'bell',
    title: 'Bell',
    width: 200,
    height: 100,
    background: '#123455',
    fps: 10,
    projects: {
      scene: {
        version: 1,
        source: { kind: 'svg', text: svg },
        asset: { kind: 'svg', source: svg },
        motion: {
          version: 1,
          tracks: [
            {
              id: 'travel',
              target: 'bell',
              property: 'x',
              keys: [
                { time: 0, value: 0 },
                { time: 1, value: 35 },
              ],
            },
          ],
        },
      },
    },
    shots: [
      {
        id: 'one',
        project: 'scene',
        durationFrames: 12,
        camera: [{ frame: 0, x: 100, y: 50, scale: 1 }],
      },
    ],
  }
  const plan = {
    version: 1,
    project: 'scene',
    light: { angleDeg: 123, elevation: 40, intensity: 1, color: '#ffffcc' },
    ambient: {
      shadow: '#001133',
      mid: '#3366bb',
      highlight: '#eeeeff',
      density: 0.1,
      haze: '#449999',
    },
    overrides: [{ target: 'bell', surface: { role: 'gold', base: '#dd8844' } }],
  }
  const save = (path: string, data: unknown) => {
    const file = info.outputPath(path)
    writeFileSync(file, JSON.stringify(data))
    return file
  }
  execFileSync(process.execPath, [
    '--import',
    'tsx',
    'scripts/film-agent.mts',
    'light',
    save('film.json', film),
    dir,
    save('lights.json', plan),
  ])
  await page.context().setOffline(true)
  await page.goto(pathToFileURL(join(dir, 'lighting.html')).href)
  await expect(page.locator('#status')).toContainText('motion match')
  const download = async () => {
    const file = page.waitForEvent('download')
    await page.click('#save')
    return JSON.parse(readFileSync(await (await file).path(), 'utf8'))
  }
  const result = JSON.parse(
    readFileSync(join(dir, 'film.project.json'), 'utf8'),
  )
  expect(await download()).toEqual(result)
  await page.locator('#seek').fill('8')
  await page.locator('#amount').fill('0')
  await page.click('#apply')
  await expect(page.locator('#status')).toContainText('0 paint changes')
  expect((await download()).projects.scene.asset.source).toEqual(svg)
  await page.click('#undo')
  await expect(page.locator('#amount')).toHaveValue('100')
  await expect(page.locator('#seek')).toHaveValue('8')
  expect(await download()).toEqual(result)
  await page
    .locator('#open')
    .setInputFiles({
      name: 'bad.json',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify({ ...plan, locked: ['gone'] })),
    })
  await expect(page.locator('#status')).toContainText('Unknown lighting target')
  expect(await download()).toEqual(result)
})
