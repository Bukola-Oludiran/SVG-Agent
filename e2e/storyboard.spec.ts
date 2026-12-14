import { test, expect } from '@playwright/test'
import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { join } from 'node:path'

function run(...args: string[]) {
  return execFileSync(
    process.execPath,
    ['--import', 'tsx', 'scripts/storyboard.mts', ...args],
    { encoding: 'utf8', stdio: 'pipe' },
  )
}
const read = (file: string) => JSON.parse(readFileSync(file, 'utf8'))
test('direct a revision offline and reopen the approved film', async ({
  page,
}, info) => {
  const work = info.outputPath('draft'),
    build = info.outputPath('render')
  run('propose', 'examples/storyboard/fox.json', work)
  const film = join(work, 'source.json')
  expect(() => run('final', film, join(work, 'board.json'), build)).toThrow()
  await page.context().setOffline(true)
  await page.goto(pathToFileURL(join(work, 'index.html')).href)
  await expect(page.locator('#meta')).toContainText('144 frames')
  await page.locator('#next').click()
  await expect(page.locator('#action')).toContainText('glance')
  await page.locator('#zoom').fill('1.1')
  await page.locator('#check').click()
  await expect(page.locator('#impact')).toContainText('opening → wide')
  await page.locator('#apply').click()
  await expect(page.locator('#zoom')).toHaveValue('1.1')
  await page.locator('#approve').click()
  await page.locator('#rail button').nth(1).click()
  await page.locator('#approve').click()
  await expect(page.locator('#review')).toHaveText('All panels approved')
  const pending = page.waitForEvent('download')
  await page.locator('#save').click()
  const path = join(work, 'revision.json')
  await (await pending).saveAs(path)
  expect(read(path).overrides.opening.staging.zoom).toBe(1.1)
  run('final', film, path, build)
  expect(read(join(build, 'film.json')).shots[0].camera[0].scale).toBeCloseTo(
    1.375,
  )
  await page.goto(pathToFileURL(join(build, 'player/index.html')).href)
  await expect(page.locator('[data-shot]')).toHaveCount(1)
})
test('missing artwork stays visible in review and blocks the final build', async ({
  page,
}, info) => {
  const work = info.outputPath('standin'),
    preview = info.outputPath('rough')
  run('propose', 'examples/storyboard/beacon.json', work)
  const path = join(work, 'board.json'),
    film = join(work, 'source.json')
  const input = read(path)
  input.panels[0].requirements.push({ kind: 'hand', id: 'cupped' })
  writeFileSync(path, JSON.stringify(input))
  run('preview', film, path, preview)
  await page.goto(pathToFileURL(join(preview, 'index.html')).href)
  await expect(page.locator('#stand')).toContainText('STAND-IN · hand cupped')
  await expect(page.locator('#approve')).toBeDisabled()
  expect(() => run('final', film, path, info.outputPath('blocked'))).toThrow(
    'stand-ins',
  )
})
test('Film Studio opens the board on its source and restores the film', async ({
  page,
}, info) => {
  const work = info.outputPath('direct')
  run('propose', 'examples/storyboard/lake.json', work)
  await page.goto('/film.html')
  await page.locator('#open').setInputFiles(join(work, 'source.json'))
  await expect(page.locator('#title')).toContainText('A ripple')
  await page.locator('#board-open').setInputFiles(join(work, 'board.json'))
  const dialog = page.locator('dialog[open]')
  await expect(dialog.locator('#meta')).toContainText('192 frames')
  await dialog.locator('#rail button').nth(2).click()
  await expect(dialog.locator('#clock')).toContainText('128 / 191')
  await dialog.getByText('Return to film').click()
  await expect(page.locator('#stage svg').first()).toBeVisible()
})
