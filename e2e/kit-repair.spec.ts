import { test, expect } from '@playwright/test'
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
test('edit a KIT gap, undo, reject an impossible target and replay edits in a new build', async ({
  page,
}, info) => {
  const build = (name: string, edits?: string) => {
    const folder = info.outputPath(name)
    execFileSync(process.execPath, [
      '--import',
      'tsx',
      'scripts/kit/build.mts',
      'examples/kit/gap.json',
      folder,
      ...(edits ? [edits] : []),
    ])
    return folder
  }
  const open = async (folder: string) =>
    page.goto(pathToFileURL(join(folder, 'index.html')).href + '#repair')
  const save = async (id: string, file: string) => {
    const download = page.waitForEvent('download')
    await page.locator('#' + id).click()
    const path = info.outputPath(file)
    await (await download).saveAs(path)
    return JSON.parse(readFileSync(path, 'utf8'))
  }
  const folder = build('library')
  await open(folder)
  const x = page.locator('#target-x')
  await expect(page.locator('#seek')).toHaveValue('41')
  const original = +(await x.inputValue())
  const marker = await page.locator('#overlay circle').boundingBox()
  const cx = marker!.x + marker!.width / 2,
    cy = marker!.y + marker!.height / 2
  await page.mouse.move(cx, cy)
  await page.mouse.down()
  await page.mouse.move(cx - 6, cy + 2)
  await page.mouse.up()
  await expect(page.locator('#timeline .pin')).toHaveCount(1)
  await page.locator('#undo-pin').click()
  await expect(x).toHaveValue(String(original))
  await x.fill(String(original - 10))
  await page.locator('#apply-pin').click()
  await page.locator('#compare').click()
  await expect(x).toHaveValue(String(original))
  await page.locator('#compare').click()
  await x.fill('4000')
  await page.setViewportSize({ width: 1160, height: 840 })
  await expect(x).toHaveValue('4000')
  await page.locator('#apply-pin').click()
  await expect(page.locator('#feedback')).not.toBeEmpty()
  expect(+(await x.inputValue())).toBeCloseTo(original - 10)
  const recipe = await save('recipe', 'edited.json')
  await page.locator('#fox').click()
  expect(await save('recipe', 'fox.json')).toEqual(recipe)
  const edits = await save('save-pins', 'edits.json')
  expect(edits.edits[0].pins[0].frame).toBe(41)
  await page.reload()
  await page.setInputFiles('#pin-file', info.outputPath('edits.json'))
  await expect(page.locator('#timeline .pin')).toHaveCount(1)
  await expect(page.locator('#feedback')).toContainText('Loaded')
  const applied = build('rebuilt', info.outputPath('edits.json'))
  expect(
    JSON.parse(readFileSync(join(applied, 'recipes/drink-s1-t7.json'), 'utf8')),
  ).toEqual(recipe)
  await open(applied)
  expect(+(await x.inputValue())).toBeCloseTo(original - 10)
  await page.locator('#unpin').click()
  await expect(x).toHaveValue(String(original))
})
