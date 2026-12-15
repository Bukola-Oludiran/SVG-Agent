import { test, expect } from '@playwright/test'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { fixture } from '../test/beat-fixture'
import { beatCommand, probeTake } from '../scripts/review/beat-cli.mts'
import { reviewBeats } from '../src/film/beats'

test('directed, stepped and reopened poses use the film clock', async ({
  page,
}, info) => {
  const { film, sheet } = fixture()
  const source = info.outputPath('film.json'),
    plan = info.outputPath('beats.json'),
    dir = info.outputPath('review')
  writeFileSync(source, JSON.stringify(film))
  writeFileSync(plan, JSON.stringify(sheet))
  await beatCommand('beats', [source, dir, plan])
  const checks = JSON.parse(
    readFileSync(join(dir, 'take-1-report.json'), 'utf8'),
  )
  expect(checks.ok).toBe(true)
  expect(checks.visual[0].distance).toBeCloseTo(12)
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto(pathToFileURL(join(dir, 'index.html')).href)
  const click = (text: string) =>
    page.getByRole('button', { name: text, exact: true }).click()
  const notes = page.locator('#notes')
  await expect(notes).toContainText('Observed 43')
  await click('Accent 10')
  await click('Later')
  await expect(notes).toContainText('Accent 11')
  const saving = page.waitForEvent('download')
  await click('Save beat sheet')
  const saved = await (await saving).path()
  await click('Restore take')
  await expect(notes).toContainText('Accent 10')
  await page.locator('#import').setInputFiles(saved!)
  await expect(notes).toContainText('Accent 11')
  await page.selectOption('#mode', 'step')
  await expect(page.locator('#stage svg').first()).toBeVisible()
  await click('Observed 43')
  await expect(page.locator('#clock')).toContainText('Project 51')
  await page.setViewportSize({ width: 390, height: 820 })
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true)
  expect(errors).toEqual([])
})
test('a hidden release cannot pass on channel values alone', async () => {
  const { film, sheet } = fixture()
  const project = film.projects.pair!
  if (project.asset.kind !== 'svg') throw Error('Expected SVG')
  const source = project.asset.source.replace(
    'id="jaw"',
    'id="jaw" opacity="0"',
  )
  project.asset.source = source
  project.source = { kind: 'svg', text: source }
  const report = reviewBeats(film, sheet)
  expect(report.ok).toBe(true)
  const [evidence] = await probeTake(film, report)
  expect(evidence!.ok).toBe(false)
  expect(evidence!.lost).toContain(43)
})
