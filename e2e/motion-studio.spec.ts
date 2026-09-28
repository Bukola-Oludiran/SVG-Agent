import { test, expect } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

test.beforeEach(async ({ page }) => {
  await page.goto('/studio.html')
  await page.getByRole('button', { name: 'Example', exact: true }).click()
  await expect(page.locator('#stage svg')).toBeVisible()
})
test('SVG preset, pivot, keyframe conversion, undo and project round trip', async ({
  page,
}) => {
  await page
    .locator('#tree button')
    .filter({ hasText: /^tail$/ })
    .click()
  await page.locator('#verb').selectOption('wag')
  await page.locator('#add-preset').click()
  await expect(page.locator('.preset-block')).toHaveCount(1)
  await page.locator('#scrub').fill('0.5')
  await page.locator('#scrub').dispatchEvent('input')
  await expect(page.locator('#time')).toHaveText('0.50s')
  const handle = page.locator('[data-handle="pivot"]')
  const box = await handle.boundingBox()
  await page.mouse.move(box!.x + 6, box!.y + 6)
  await page.mouse.down()
  await page.mouse.move(box!.x + 30, box!.y + 20)
  await page.mouse.up()
  await page.locator('#convert').click()
  await expect(page.locator('.key')).toHaveCount(3)
  await page.locator('#undo').click()
  await expect(page.locator('.preset-block')).toHaveCount(1)
  await page.locator('#redo').click()
  await expect(page.locator('.key')).toHaveCount(3)
  const result = await page.evaluate(async () => {
    const api = (window as any).motionStudio
    api.player.seek(0.5)
    const before = document.querySelector('#tail')!.getAttribute('transform')
    const p = JSON.parse(JSON.stringify(api.project))
    await api.load(p)
    api.player.seek(0.5)
    return {
      before,
      after: document.querySelector('#tail')!.getAttribute('transform'),
    }
  })
  expect(result.after).toBe(result.before)
  const download = page.waitForEvent('download')
  await page.locator('#save').click()
  expect((await download).suggestedFilename()).toBe(
    'motion-studio.project.json',
  )
})
test('create SVG mesh, chain, paint weights, keyframe and reload', async ({
  page,
}, testInfo) => {
  await page.getByRole('checkbox', { name: 'Rig tail', exact: true }).check()
  await page.locator('#rig').click()
  await expect(page.locator('#stage canvas')).toBeVisible()
  await expect(page.locator('#status')).toContainText('Rig created')
  await page.locator('#add-bone').click()
  await page.locator('#overlay-mode').selectOption('weights')
  await page.locator('#brush').selectOption('paint')
  const stage = await page.locator('#stage').boundingBox()
  await page.mouse.click(
    stage!.x + stage!.width * 0.6,
    stage!.y + stage!.height * 0.5,
  )
  await page.locator('#rest-mode').uncheck()
  await page.locator('#property').selectOption('angle')
  await page.locator('#key-time').fill('0')
  await page.locator('#key-value').fill('0')
  await page.locator('#set-key').click()
  await page.locator('#key-time').fill('1')
  await page.locator('#key-value').fill('25')
  await page.locator('#set-key').click()
  await expect(page.locator('.key')).toHaveCount(2)
  const result = await page.evaluate(async () => {
    const api = (window as any).motionStudio
    const original = JSON.stringify(api.project)
    await api.load(JSON.parse(original))
    api.player.seek(0.5)
    return {
      original,
      restored: JSON.stringify(api.project),
      diagnostics: api.player.diagnostics,
    }
  })
  expect(result.restored).toBe(result.original)
  expect(result.diagnostics).toEqual([])
  await page.screenshot({ path: testInfo.outputPath('mesh-studio.png') })
})
test('Scopper import and missing-target diagnostics', async ({ page }) => {
  await page
    .locator('#open')
    .setInputFiles(resolve('web/motion-fixtures/winged.bundle.json'))
  await expect(page.locator('#stage canvas')).toBeVisible()
  await expect(page.locator('#tree')).toContainText('left-wing:bone:0')
  expect(
    await page.evaluate(() => (window as any).motionStudio.player.diagnostics),
  ).toEqual([])
})
test('sanitizes imported active content and external resources', async ({
  page,
}) => {
  await page.locator('#open').setInputFiles({
    name: 'unsafe.svg',
    mimeType: 'image/svg+xml',
    buffer: Buffer.from(
      '<svg xmlns="http://www.w3.org/2000/svg" onload="window.bad=1"><script>window.bad=2</script><image href="https://example.invalid/a.png"/><rect id="r" width="10" height="10"/></svg>',
    ),
  })
  await expect(page.locator('#stage script')).toHaveCount(0)
  expect(await page.evaluate(() => (window as any).bad)).toBeUndefined()
  await expect(page.locator('#status')).toContainText('Removed')
})
test('reduced motion permits explicit scrubbing and repeated cleanup', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const result = await page.evaluate(async () => {
    const api = (window as any).motionStudio
    const p = api.project
    p.motion.presets = [
      { id: 'a', target: 'tail', verb: 'swing', period: 2, amount: 20 },
    ]
    for (let i = 0; i < 3; i++) await api.load(p)
    api.player.play()
    await new Promise((r) => setTimeout(r, 80))
    const still = api.player.time
    api.player.seek(0.5)
    const pose = document.querySelector('#tail')!.getAttribute('transform')
    api.player.revert()
    return {
      still,
      pose,
      rest: document.querySelector('#tail')!.getAttribute('transform'),
    }
  })
  expect(result.still).toBe(0)
  expect(result.pose).not.toBeNull()
  expect(result.rest).toBeNull()
})
test('MoonXML import', async ({ page }) => {
  const xml = readFileSync(resolve('web/motion-fixtures/simple.xml'), 'utf8')
  await page.locator('#open').setInputFiles({
    name: 'drawing.xml',
    mimeType: 'application/xml',
    buffer: Buffer.from(xml),
  })
  await expect(page.locator('#stage svg')).toBeVisible()
  await expect(page.locator('#stage #ball')).toBeVisible()
  await expect(page.locator('#status')).toHaveText('Ready')
})
test('WebGL failure keeps a static preview and editable project', async ({
  page,
}) => {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (
      kind: string,
      ...args: any[]
    ) {
      if (kind !== '2d') return null
      return (original as any).call(this, kind, ...args)
    } as any
  })
  await page.reload()
  await page
    .locator('#open')
    .setInputFiles(resolve('web/motion-fixtures/winged.bundle.json'))
  await expect(page.locator('#status')).toContainText('WebGL is unavailable')
  await expect(page.locator('#stage canvas')).toBeVisible()
  await expect(page.locator('#save')).toBeEnabled()
})
test('preserves embedded SVG styles without leaking them to the editor', async ({
  page,
}) => {
  await page.locator('#open').setInputFiles({
    name: 'styled.svg',
    mimeType: 'image/svg+xml',
    buffer: Buffer.from(
      '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400"><style>rect {fill:rgb(12,34,56)} body {display:none}</style><rect id="styled" width="100" height="100"/></svg>',
    ),
  })
  await expect(page.locator('#styled')).toBeVisible()
  await expect(page.locator('#styled')).toHaveCSS('fill', 'rgb(12, 34, 56)')
  await expect(page.locator('body')).not.toHaveCSS('display', 'none')
})
test('rig conversion retains SVG parent groups and accepts paint-only styles', async ({
  page,
}) => {
  await page
    .locator('#open')
    .setInputFiles({
      name: 'grouped.svg',
      mimeType: 'image/svg+xml',
      buffer: Buffer.from(
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" width="200" height="200"><style>rect{fill:orange}</style><g id="character"><rect id="torso" x="40" y="50" width="50" height="80"/><rect id="arm" x="90" y="60" width="70" height="20"/></g></svg>',
      ),
    })
  await page.getByRole('checkbox', { name: 'Rig arm', exact: true }).check()
  await page.locator('#rig').click()
  await expect(page.locator('#status')).toContainText('Rig created')
  const asset = await page.evaluate(
    () => (window as any).motionStudio.project.asset,
  )
  expect(asset.groups.map((g: any) => g.id)).toContain('character')
  expect(asset.parts.every((p: any) => p.parent === 'character')).toBe(true)
})
