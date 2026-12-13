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

for(const fixture of ['nested','mirrored']) test(fixture+' paint survives rotation, random seeks and undo',async({page})=>{
  const source=readFileSync(resolve('test/fixtures/vectorcraft/'+fixture+'-input.svg'),'utf8')
  const studio={version:1,source:{kind:'svg',text:source},asset:{kind:'svg',source},motion:{
    version:1,seed:1,previewDuration:2,presets:[],sequences:[],tracks:[{id:'wave',property:'rotation',target:'body',pivot:{kind:'root'},keys:[{time:0,value:-60},{time:2,value:60}]}]}}
  await page.evaluate(async p=>{await (window as any).motionStudio.load(p)},studio)
  const sample=()=>page.evaluate(()=>[1.5,0,1,.5,2].map(t=>{
    ;(window as any).motionStudio.player.seek(t)
    const box=document.querySelector('#stage #cuff')!.getBoundingClientRect()
    return [box.x,box.y,box.width,box.height]
  }))
  const original=await sample()
  await page.locator('#artwork summary').click()
  const upload=async(value:string)=>page.locator('#art-input').setInputFiles({
    name:'art.json',mimeType:'application/json',buffer:Buffer.from(value)})
  await upload(JSON.stringify(studio).replaceAll('rotate(12)','rotate(14)'))
  await expect(page.locator('#status')).toContainText('structure changed')
  await upload(JSON.stringify(studio).replaceAll('#135790','#d65931'))
  await expect(page.locator('#art-diff')).toContainText('cuff')
  await page.locator('#art-apply').click()
  await expect(page.locator("#status")).toContainText("Colors updated")
  await expect(page.locator('#stage #cuff')).toHaveAttribute('fill','#d65931')
  expect(await sample()).toEqual(original)
  await page.locator('#undo').click()
  await expect(page.locator('#stage #cuff')).toHaveAttribute('fill','#135790')
})

test('bakes a reach and keeps the mug attached during resize and reverse seeks',async({page})=>{
  await page.locator('#open').setInputFiles(resolve('examples/pickup/cafe.svg'))
  await expect(page.locator('#stage #hand')).toHaveCount(1)
  await page.locator('#reach-panel > summary').click()
  await page.locator('#reach-input').setInputFiles(resolve('examples/pickup/action.json'))
  await expect(page.locator('#reach-report')).toContainText('upper')
  await page.locator('#reach-check').click()
  await expect(page.locator('#reach-report')).toContainText('144 frames')
  await page.locator('#reach-bake').click()
  await expect(page.locator('#status')).toContainText('Reach baked')
  for(const width of [1280,1040]){
    await page.setViewportSize({width,height:800})
    await page.evaluate(()=>new Promise<void>(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))))
    const worst=await page.evaluate(()=>{
      let maximum=0
      const at=(id:string,x:number,y:number)=>new DOMPoint(x,y).matrixTransform(document.querySelector<SVGGraphicsElement>('#stage #'+id)!.getScreenCTM()!)
      for(let f=119;f>=48;f-=.5){
        ;(window as any).motionStudio.player.seek(f/24)
        const hand=at('hand',876,350),mug=at('mug',843,478)
        maximum=Math.max(maximum,Math.hypot(hand.x-mug.x,hand.y-mug.y))
      }
      return maximum
    })
    expect(worst).toBeLessThan(1)
  }
})

test('edits, diagnoses, repairs and saves a reach without rewriting the source',async({page},info)=>{
  await page.locator('#open').setInputFiles(resolve('examples/pickup/cafe.svg'))
  await expect(page.locator('#stage #hand')).toHaveCount(1)
  await page.locator('#reach-panel summary').first().click()
  await page.locator('#reach-input').setInputFiles(resolve('examples/pickup/action.json'))
  await expect(page.locator('#reach-report')).toContainText('144 frames')
  const set=async(id:string,value:number)=>{
    await page.locator('#'+id).fill(String(value))
    await page.locator('#'+id).press('Tab')
  }
  await page.locator('#reach-intervals summary').click()
  await set('reach-start',30)
  await page.locator('#reach-apply-time').click()
  await expect(page.locator('#reach-jump')).toContainText('grip miss · 30')
  await page.locator('#reach-back').click()
  await expect(page.locator('#reach-start')).toHaveValue('48')
  await page.locator('#reach-intervals summary').click()
  await set('reach-frame',48)
  await expect(page.locator('#reach-contact')).toContainText('Grip')
  await set('reach-x',799)
  await expect(page.locator('#reach-bake')).toBeDisabled()
  await expect(page.locator('#reach-jump')).toContainText('grip miss · 48')
  await page.locator('#reach-prev').click()
  await page.locator('#reach-jump').click()
  await expect(page.locator('#reach-frame')).toHaveValue('48')
  await page.locator('#reach-back').click()
  await expect(page.locator('#reach-bake')).toBeEnabled()
  await page.locator('#reach-limits summary').click()
  await set('lower-min',-5)
  await set('lower-max',5)
  await page.locator('#reach-apply').click()
  await expect(page.locator('#reach-jump')).toContainText('reach miss')
  await expect(page.locator('#reach-bake')).toBeDisabled()
  await page.locator('#reach-back').click()
  await page.locator('#reach-limits summary').click()
  await set('reach-frame',74)
  const mugY=()=>page.locator('#stage #mug').evaluate(el=>el.getBoundingClientRect().y)
  const held=await mugY()
  await page.locator('#reach-preview').uncheck()
  expect(await mugY()).toBeGreaterThan(held+20)
  await page.locator('#reach-preview').check()
  expect(await mugY()).toBeCloseTo(held,2)
  const target=page.locator('#reach-overlay [data-target]')
  await expect(target).toBeVisible()
  const before=await target.boundingBox()
  const x=before!.x+before!.width/2, y=before!.y+before!.height/2
  await page.mouse.move(x,y)
  await page.mouse.down()
  await page.mouse.move(x+18,y+10,{steps:5})
  await page.mouse.up()
  const next=Number(await page.locator('#reach-x').inputValue())
  expect(next).toBeGreaterThan(705)
  await page.locator('#reach-rotate').check()
  await page.setViewportSize({width:1420,height:1080})
  await page.locator('#reach-panel').evaluate(el=>el.scrollIntoView({block:'start'}))
  await page.locator('#reach-rotate').uncheck()
  await page.screenshot({path:info.outputPath('editor.png')})
  await page.locator('#reach-rotate').check()
  const file=page.waitForEvent('download')
  await page.locator('#reach-save').click()
  const saved=JSON.parse(readFileSync((await (await file).path())!,'utf8'))
  expect(saved.keys.find((k:any)=>k.frame===74).point[0]).toBe(next)
  expect(saved.grip.rotateWithWrist).toBe(true)
  const tracks=()=>page.evaluate(()=>(window as any).motionStudio.project.motion.tracks.length)
  expect(await tracks()).toBe(0)
  await page.locator('#reach-bake').click()
  await expect(page.locator('#status')).toContainText('Reach baked')
  expect(await tracks()).toBe(5)
  await page.locator('#undo').click()
  await expect(page.locator('#reach-bake')).toBeEnabled()
  expect(await tracks()).toBe(0)
  expect(Number(await page.locator('#reach-x').inputValue())).toBe(next)
  await page.locator('#open').setInputFiles(resolve('examples/plant/leg.svg'))
  await expect(target).toHaveCount(0)
  await expect(page.locator('#reach-tools')).toBeHidden()
})

test('maps a reusable wave onto a different arm and keeps the targets editable',async({page})=>{
  await page.locator('#open').setInputFiles(resolve('examples/repertoire/fox.svg'))
  await expect(page.locator('#stage #paw')).toHaveCount(1)
  await page.locator('#reach-panel > summary').click()
  await page.locator('#transfer-panel summary').click()
  await page.locator('#character-input').setInputFiles(resolve('examples/repertoire/fox.json'))
  await expect(page.locator('#transfer-result')).toContainText('Profile · fox')
  await page.locator('#recipe-input').setInputFiles(resolve('examples/repertoire/wave.json'))
  await expect(page.locator('#transfer-result')).toContainText('fox · wave · 72 frames')
  await expect(page.locator('#reach-report')).toContainText('sleeve → forearm')
  await page.locator('#reach-next').click()
  await expect(page.locator('#reach-frame')).toHaveValue('7')
  await page.locator('#reach-bake').click()
  await expect(page.locator('#status')).toContainText('Reach baked')
  expect(await page.evaluate(()=>(window as any).motionStudio.project.motion.tracks.map((t:any)=>t.target))).toEqual(['sleeve','forearm'])
})

test('review a landmark gap, trim the grip and save corrected targets as a recipe', async ({ page }) => {
  const byId = (id: string) => page.locator('#' + id)
  await byId('open').setInputFiles(resolve('examples/repertoire/fox.svg'))
  await expect(page.locator('#stage #paw')).toHaveCount(1)
  await page.locator('#reach-panel > summary').click()
  await page.locator('#transfer-panel summary').click()
  await byId('character-input').setInputFiles(resolve('examples/repertoire/fox.json'))
  await expect(byId('transfer-result')).toContainText('Profile · fox')
  const input = JSON.parse(readFileSync('examples/reference/wave.json', 'utf8'))
  input.prop = 'drink'
  for (const sample of input.samples) {
    sample.wrist.point = [188, 132]
    sample.handle = { point: [188, 132], confidence: 1 }
  }
  await byId('reference-input').setInputFiles({
    name: 'hold.json', mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(input)),
  })
  await expect(byId('reference-review')).toContainText('Wrist gaps · 1–7')
  await expect(byId('reference-grip')).toHaveValue('')
  await byId('reference-grip').selectOption('0')
  await expect(byId('reference-first')).toHaveValue('8')
  await byId('reference-first').fill('12')
  await byId('reference-last').fill('10')
  await byId('reference-apply').click()
  await expect(byId('transfer-result')).toContainText('valid frame interval')
  await expect(byId('reach-tools')).toBeHidden()
  await byId('reference-last').fill('43')
  await byId('reference-apply').click()
  await expect(byId('reach-contact')).toContainText('Source gap')
  await expect(byId('reach-frame')).toHaveValue('1')
  await byId('reach-x').fill('800')
  await byId('reach-x').press('Tab')
  const download = page.waitForEvent('download')
  await byId('reference-save').click()
  const recipe = JSON.parse(readFileSync(await (await download).path(), 'utf8'))
  expect(recipe.grip).toMatchObject({ prop: 'drink', start: 12, end: 44 })
  expect(recipe.keys[1].offset[0]).toBeCloseTo((800 - 505) / 355)
  await byId('reach-bake').click()
  await expect(byId('status')).toContainText('Reach baked')
})
