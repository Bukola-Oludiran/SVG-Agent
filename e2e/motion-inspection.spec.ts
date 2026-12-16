import { test, expect, type TestInfo } from '@playwright/test'
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { fixture } from '../test/motion-fixture'
import { motionCommand } from '../scripts/review/motion-cli.mts'

const read = (f: string) => JSON.parse(readFileSync(f, 'utf8'))
function files(info: TestInfo, f: ReturnType<typeof fixture>) {
  const source = info.outputPath('film.json'),
    plan = info.outputPath('plan.json'),
    out = info.outputPath('inspection')
  writeFileSync(source, JSON.stringify(f.source))
  writeFileSync(plan, JSON.stringify(f.recipe))
  return { source, plan, out }
}
test('reopen verified frames, undo film and view, switch drawing and rate without labels', async ({
  page,
}, info) => {
  test.setTimeout(90000)
  const { source, plan, out } = files(info, fixture())
  const file = (name: string) => join(out, name)
  const fresh = info.outputPath('fresh')
  await motionCommand('motion-inspect', [source, out, plan])
  await motionCommand('motion-reopen', [out, fresh])
  expect(read(file('report.json'))).toEqual(read(join(fresh, 'report.json')))
  const restored = info.outputPath('restored.json')
  await motionCommand('motion-undo', [
    file('revised.json'),
    file('undo.json'),
    restored,
  ])
  expect(read(restored)).toEqual(read(source))
  await page.goto(pathToFileURL(file('index.html')).href)
  await page.getByText('Catch', { exact: true }).click()
  await expect(page.locator('#time')).toHaveText('Frame 2')
  await page.selectOption('#zoom', 'face:test')
  await page.check('#dots')
  await page.selectOption('#speed', '.25')
  await page.selectOption('#mode', 'after')
  await expect(page.locator('#before')).toBeHidden()
  const save = page.waitForEvent('download')
  await page.click('#save')
  const state = info.outputPath('saved.json')
  await (await save).saveAs(state)
  await page.click('#undo')
  await expect(page.locator('#before')).toBeVisible()
  await page.goto(pathToFileURL(join(fresh, 'index.html')).href)
  await page.setInputFiles('#upload', state)
  await expect(page.locator('#notice')).toContainText('Verified frame 2')
  await expect(page.locator('#mode')).toHaveValue('after')
  await expect(page.locator('#speed')).toHaveValue('.25')
  await expect(page.locator('#zoom')).toHaveValue('face:test')
  await expect(page.locator('#dots')).toBeChecked()
  writeFileSync(state, JSON.stringify({ ...read(state), images: ['stale'] }))
  await page.setInputFiles('#upload', state)
  await expect(page.locator('#notice')).toContainText('rejected')
  await page.goto(pathToFileURL(file('blind.html')).href)
  await expect(page.locator('body')).not.toContainText(
    /Original drawing|Revised drawing|Passed/,
  )
  const key = read(file('key.json'))
  expect(readFileSync(file('blind.html'), 'utf8')).not.toContain(key.study)
  for (const select of await page.locator('form select').all())
    await select.selectOption('accept')
  const index = key.first === 'before' ? 0 : 1
  await page.locator('[name=connection' + index + ']').selectOption('rework')
  const download = page.waitForEvent('download')
  await page.getByText('Save ballot').click()
  const ballot = info.outputPath('ballot.json'),
    decision = info.outputPath('decision.json')
  await (await download).saveAs(ballot)
  await motionCommand('motion-verdict', [out, ballot, decision])
  expect(read(decision).ready).toBe(true)
  writeFileSync(
    file('report.json'),
    JSON.stringify({ ...read(file('report.json')), ok: false }),
  )
  await expect(
    motionCommand('motion-reopen', [out, info.outputPath('bad')]),
  ).rejects.toThrow(/changed/)
})
test('retains a broken jaw, insufficient nose backing and slipping receiver as rejected evidence', async ({}, info) => {
  test.setTimeout(60000)
  const f = fixture()
  f.handoff.receiver.onProp = [227, 80]
  f.patch.skin = [56, 45, 64, 57]
  f.job.strips[0]!.to = [108, 87]
  const { source, plan, out } = files(info, f)
  await expect(
    motionCommand('motion-inspect', [source, out, plan]),
  ).rejects.toThrow(/Inspection failed/)
  const report = read(join(out, 'report.json'))
  expect(report.ok).toBe(false)
  expect(report.shots[0].frames[3].failures.join(' ')).toMatch(
    /Jaw.*Face coverage.*Handoff contact/,
  )
  expect(existsSync(join(out, 'rejected.json'))).toBe(true)
  expect(existsSync(join(out, 'revised.json'))).toBe(false)
})
