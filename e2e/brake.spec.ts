import { test, expect } from '@playwright/test'
import { buildSync } from 'esbuild'
import { pathToFileURL } from 'node:url'
import { join } from 'node:path'
import { readFileSync } from 'node:fs'
import { brakeCommand } from '../scripts/brake/cli.mts'
import { study, takes } from '../scripts/brake/scene'
import { defaults, soundtrack } from '../scripts/brake/cab.mts'
import type { inspect } from '../scripts/brake/inspect'

test('all runs keep their grip and painted overlaps, including reverse seeks', async ({
  page,
}) => {
  test.setTimeout(120000)
  await page.setContent('<main style="width:1280px;height:720px"></main>')
  const code = buildSync({
    entryPoints: ['scripts/brake/inspect.ts'],
    bundle: true,
    globalName: 'proof',
    write: false,
  }).outputFiles[0]!.text
  await page.addScriptTag({ content: code })
  const music = soundtrack()
  for (const take of [...takes, 'twos'] as const) {
    const { film, rows } = study(
      { ...defaults(), cadence: take === 'twos' ? 2 : 1 },
      take === 'twos' ? 'intended' : take,
      music,
    )
    const result = await page.evaluate(
      async (v) =>
        (
          window as unknown as { proof: { inspect: typeof inspect } }
        ).proof.inspect(v, document.querySelector('main')!),
      { film, rows },
    )
    expect(result.peak).toBeLessThan(0.1)
    expect(result.frames).toBe(120)
    expect(result.reverse).toBe(8)
    expect(result.folds).toBe(5)
  }
})

test('draw, retime, reject a mismatch, undo and reopen offline', async ({
  page,
  context,
}, info) => {
  test.setTimeout(120000)
  const dir = info.outputPath('demo')
  brakeCommand('brake-demo', [dir])
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await context.setOffline(true)
  await page.goto(pathToFileURL(join(dir, 'review.html')).href)
  const ui = (id: string) => page.locator('#' + id)
  const status = ui('status')
  await expect(status).toContainText('Approved · intended', { timeout: 15000 })
  await ui('pushed').click()
  await expect(status).toContainText('Approved · pushed')
  await expect(status).toContainText('Identical impact')
  await ui('draw').click()
  await ui('view').selectOption('pass')
  const b = (await ui('ink').boundingBox())!
  await page.mouse.move(b.x + b.width * 0.4, b.y + b.height * 0.42)
  await page.mouse.down()
  await page.mouse.move(b.x + b.width * 0.42, b.y + b.height * 0.41, {
    steps: 5,
  })
  await page.mouse.up()
  await ui('replace').click()
  await expect(status).toContainText('1 custom')
  await ui('accept').click()
  const save = async () => {
    const file = page.waitForEvent('download')
    await ui('save').click()
    return (await file).path()
  }
  const path = await save()
  const edit = JSON.parse(readFileSync(path, 'utf8'))
  expect(edit.drawings[0].ink[0].length).toBeGreaterThan(1)
  await ui('interrupt').fill('19')
  await ui('preview').click()
  await expect(status).toContainText('Preview · pushed')
  await ui('accept').click()
  expect(JSON.parse(readFileSync(await save(), 'utf8')).drawings).toEqual(
    edit.drawings,
  )
  await page.locator('summary').click()
  edit.intervals[1].views[1] = 'rail'
  await ui('intervals').fill(JSON.stringify(edit.intervals))
  await ui('apply').click()
  await expect(status).toContainText('breakdown')
  await ui('undo').click()
  await expect(ui('interrupt')).toHaveValue('24')
  await ui('undo').click()
  await expect(status).toContainText('0 custom')
  await ui('open').setInputFiles(path)
  await expect(status).toContainText('1 custom')
  await page.locator('[data-f="61"]').click()
  await expect(ui('draw')).toBeDisabled()
  expect(errors).toEqual([])
})
