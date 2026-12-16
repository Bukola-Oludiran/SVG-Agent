import { test, expect } from '@playwright/test'
import { writeFileSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { desk } from '../scripts/retake/cli.mts'
import { control, switchTakes } from '../scripts/performance/switch.mts'
import { traceCommand, writeViewer } from '../scripts/review/trace-cli.mts'
import { current, reopen } from '../src/film/retake'

test('follow a trace, compare, apply, undo and reopen offline', async ({
  page,
  context,
}, info) => {
  const root = info.outputPath('trace')
  const { a, c } = switchTakes(control())
  const press = { film: a, contact: { shot: 'Switch', solved: c } }
  await traceCommand('trace-demo', [root])
  await writeViewer(root, true)
  const trace = JSON.parse(readFileSync(join(root, 'trace.json'), 'utf8')).takes
  writeFileSync(
    info.outputPath('index.html'),
    desk({ sources: { press }, trace }),
  )
  await context.setOffline(true)
  await page.goto(pathToFileURL(join(root, 'index.html')).href)
  await page.locator('#scrub').fill('19')
  const link = page.locator('#retake')
  await expect(link).toHaveAttribute('href', '../index.html#press/19')
  await link.click()
  const gap = page.locator('#desk-info')
  await expect(gap).toContainText('68.07 px')
  await expect(page.locator('#desk-index')).toContainText('478')
  await page.locator('#desk-solve').check()
  await page.locator('#desk-preview').click()
  await expect(gap).toContainText('0.00 px')
  await page.locator('#desk-compare').click()
  await expect(gap).toContainText('68.07 px')
  await page.locator('#desk-compare').click()
  await page.locator('#desk-apply').click()
  await expect(page.locator('#desk-flag')).toHaveText('ACCEPTED 1')
  const saved = page.waitForEvent('download')
  await page.locator('#desk-save').click()
  const file = info.outputPath('journal.json')
  await (await saved).saveAs(file)
  expect(
    current(reopen(press, JSON.parse(readFileSync(file, 'utf8')))).settings
      .solve,
  ).toBe(true)
  await page.locator('#desk-undo').click()
  await expect(gap).toContainText('68.07 px')
  await expect(page.locator('#desk-solve')).toBeChecked()
  await page.reload()
  await page.locator('#desk-file').setInputFiles(file)
  await expect(gap).toContainText('0.00 px')
  await expect(page.locator('#desk-status')).toContainText('verified')
})
