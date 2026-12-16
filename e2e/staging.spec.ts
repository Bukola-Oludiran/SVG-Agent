import { test, expect } from '@playwright/test'
import { pathToFileURL } from 'node:url'
import { writeFileSync, readFileSync } from 'node:fs'
import { stageCommand } from '../scripts/stage/cli.mts'
import { emptyMotion } from '../src/motion/core'

test('a moving camera distinguishes a covered change from a visible reveal and keeps the review offline', async ({
  page,
}, info) => {
  const svg =
    '<svg xmlns="http://www.w3.org/2000/svg" width="640" height="360" viewBox="0 0 640 360"><g id="actor"><rect x="296" y="120" width="64" height="120" fill="#e63d30"/></g><g id="cover"><rect x="254" y="90" width="162" height="180" fill="#213644"/></g></svg>'
  const shot = {
    id: 'entrance',
    project: 'scene',
    durationFrames: 5,
    camera: [
      { frame: 0, x: 320, y: 180, scale: 1 },
      { frame: 4, x: 350, y: 174, scale: 1.15 },
    ],
    visibility: [
      { frame: 0, target: 'cover', visible: true },
      { frame: 2, target: 'cover', visible: false },
    ],
  }
  const film = {
    version: 1,
    id: 'arrival',
    title: 'Arrival',
    fps: 24,
    width: 640,
    height: 360,
    background: '#f5e6d1',
    projects: {
      scene: {
        version: 1,
        source: { kind: 'svg', text: svg },
        asset: { kind: 'svg', source: svg },
        motion: emptyMotion(),
      },
    },
    shots: [shot],
  }
  const plan = {
    version: 1,
    film: 'arrival',
    question: 'When did the actor appear?',
    beats: [
      {
        shot: 'entrance',
        title: 'Entrance',
        primary: 'coat',
        range: [0, 5],
        marks: [
          {
            target: 'actor',
            id: 'coat',
            range: [0, 5],
            reveal: 3,
            overlap: 0.2,
          },
        ],
      },
    ],
    cuts: [],
  }
  const src = info.outputPath('film.json'),
    spec = info.outputPath('plan.json'),
    out = info.outputPath('review')
  writeFileSync(src, JSON.stringify(film))
  writeFileSync(spec, JSON.stringify(plan))
  await stageCommand('stage-build', [src, spec, out])
  const report = JSON.parse(readFileSync(out + '/report.json', 'utf8'))
  expect(report.first.coat).toBe(2)
  expect(report.findings).toMatchObject([
    { frame: 2, end: 3, kind: 'early reveal' },
  ])
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.route(/^https?:/, (r) => r.abort())
  await page.goto(pathToFileURL(out + '/index.html').href)
  await page.click('#list button')
  await expect(page.locator('#frame')).toContainText('Frame 2')
  await page.getByText('Silhouette', { exact: true }).click()
  await expect(page.locator('#changes')).toContainText('White')
  await page.fill('#note', 'Earlier entrance approved')
  await page.click('#accept')
  const wait = page.waitForEvent('download')
  await page.click('#save')
  const record = await (await wait).path()
  await page.click('#undo')
  await expect(page.locator('#accept')).toBeHidden()
  await page.setInputFiles('#load', record)
  await expect(page.locator('#list')).toContainText('✓')
  await page.fill('#reveal', '2')
  await page.click('#apply')
  await expect(page.locator('#count')).toHaveText('0')
  await page.click('#restore')
  await expect(page.locator('#count')).toHaveText('1')
  await stageCommand('stage-accept', [
    out + '/report.json',
    record,
    info.outputPath('accepted.json'),
  ])
  expect(errors).toEqual([])
})
