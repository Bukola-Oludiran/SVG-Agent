import { test, expect } from '@playwright/test'
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'

test('shared handles survive undo, download and reopen with the original source', async ({
  page,
}, info) => {
  const dir = info.outputPath('study')
  execFileSync(process.execPath, [
    '--import',
    'tsx',
    'scripts/path-study.mts',
    dir,
  ])
  await page.goto('/studio.html')
  const open = page.locator('#open')
  await open.setInputFiles(dir + '/whale.project.json')
  await expect(page.locator('#curve-panel')).toBeVisible()
  await page
    .locator('#tree button')
    .filter({ hasText: /^bend$/ })
    .click()
  await expect(page.locator('#property')).toHaveValue('angle')
  const seek = (t: number) =>
    page.evaluate((time) => {
      const api = (window as any).motionStudio
      api.player.seek(time)
      return ['peduncle', 'mantle', 'finRig', 'leviathan'].map((id) => {
        const node = document.querySelector('#stage #' + id)!
        return node.getAttribute('d') || node.getAttribute('transform')
      })
    }, t)
  const before = await seek(5.9)
  const other = await seek(8.9)
  for (const [i, v] of before.entries()) expect(other[i]).not.toEqual(v)
  expect(await seek(5.9)).toEqual(before)
  await page.locator('#curve-x1').fill('680')
  await page.locator('#curve-update').click()
  await expect(page.locator('#undo')).toBeEnabled()
  const edited = await seek(5.9)
  expect(edited[0]).not.toBe(before[0])
  expect(edited[1]).not.toBe(before[1])
  expect(edited.slice(2)).toEqual(before.slice(2))
  await page.locator('#undo').click()
  await expect(page.locator('#curve-x1')).toHaveValue('674')
  expect(await seek(5.9)).toEqual(before)
  await page.locator('#redo').click()
  await expect(page.locator('#curve-x1')).toHaveValue('680')
  const pending = page.waitForEvent('download')
  await page.locator('#save').click()
  const file = await (await pending).path()
  const buffer = readFileSync(file!)
  const saved = JSON.parse(buffer.toString())
  expect(saved.source.text).toEqual(
    readFileSync('examples/catalog/whale.svg', 'utf8'),
  )
  expect(saved.asset.pathRig.paths[3].contours[0][0].i[0]).toBe(680)
  await page.reload()
  await open.setInputFiles({
    name: 'roundtrip.json',
    buffer,
    mimeType: 'application/json',
  })
  await expect(page.locator('#curve-x1')).toHaveValue('680')
  expect(await seek(5.9)).toEqual(edited)
  await expect(page.locator('#status')).toHaveText('Ready')
  saved.motion.tracks.push({
    id: 'fade-flukes',
    target: 'finRig',
    property: 'opacity',
    keys: [
      { time: 0, value: 1 },
      { time: 5.9, value: 0.5 },
    ],
  })
  await open.setInputFiles({
    name: 'fade.json',
    buffer: Buffer.from(JSON.stringify(saved)),
    mimeType: 'application/json',
  })
  await expect(page.locator('#stage #finRig')).toHaveAttribute(
    'style',
    /opacity/,
  )
  await seek(5.9)
  await expect(page.locator('#stage #finRig')).toHaveCSS('opacity', '0.5')
  expect(await seek(5.9)).toEqual(edited)
})
test('bare rig import, reduced motion and a named failure at an invalid pose', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/studio.html')
  const open = page.locator('#open')
  await open.setInputFiles('examples/path-rig/pennant.json')
  const path = page.locator('#stage #pennant')
  await expect(path).toHaveAttribute('fill-rule', 'evenodd')
  const rest = await path.getAttribute('d')
  await open.setInputFiles('examples/path-rig/bend.json')
  await expect(page.locator('#undo')).toBeEnabled()
  const state = await page.evaluate(() => {
    const api = (window as any).motionStudio
    api.player.seek(1.5)
    const bent = document.querySelector('#stage #pennant')!.getAttribute('d')
    api.player.play()
    return bent
  })
  expect(state).not.toBe(rest)
  await expect(path).toHaveAttribute('d', rest!)
  const motion = JSON.parse(readFileSync('examples/path-rig/bend.json', 'utf8'))
  motion.tracks[0].keys[2].value = 145
  await open.setInputFiles({
    name: 'invalid.json',
    buffer: Buffer.from(JSON.stringify(motion)),
    mimeType: 'application/json',
  })
  await page.waitForFunction(() => {
    const api = (window as any).motionStudio
    return api.player && api.project.motion.tracks[0].keys[2].value === 145
  })
  await page.evaluate(() => (window as any).motionStudio.player.seek(1.5))
  await expect(page.locator('#status')).toContainText('pennant')
  await expect(path).toHaveAttribute('d', rest!)
})
