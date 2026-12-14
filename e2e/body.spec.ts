// Exercise the delivered file itself, with network access disabled. No dev server.
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { test } from '@playwright/test'
import { parseBodyPlan } from '../src/characters/body'
import { parseProject, compileMotion } from '../src/motion/core'

test('offline handoff edits preserve grip alignment and rebuild the same camera and sound', async ({
  page,
  context,
}, info) => {
  const { command } = await import('../scripts/body/cli.mts')
  const out = info.outputPath('handoff')
  await command(['demo', out])
  const path = join(out, 'review.html')
  await context.setOffline(true)
  await page.setViewportSize({ width: 1280, height: 800 })
  page.setDefaultTimeout(10000)
  const errors: string[] = []
  page.on('pageerror', (err) => errors.push(err.message))
  const read = (id: string) => page.innerText('#' + id)
  const click = (id: string) => page.click('#' + id)
  const fill = (id: string, value: number) => page.fill('#' + id, String(value))
  const download = async (id: string) => {
    const [file] = await Promise.all([page.waitForEvent('download'), click(id)])
    return JSON.parse(readFileSync(await file.path(), 'utf8')) as unknown
  }
  await page.goto(pathToFileURL(path).href)
  assert.match(await read('status'), /Verified all 216 frames/)
  await click('play')
  await page.waitForFunction(
    () => document.querySelector<HTMLInputElement>('#seek')!.valueAsNumber > 0,
  )
  await click('play')
  assert.equal(await read('play'), 'Play')
  await click('both')
  assert.match(await read('time'), /140/)
  assert.match(await read('owner'), /Shared grip/)
  await click('jump')
  assert.match(await read('owner'), /Sol/)
  await click('prev')
  assert.match(await read('owner'), /Mira/)
  await click('next')
  await click('sockets')
  assert.equal(
    await page.locator('.socket[data-contact="grip"]:visible').count(),
    2,
  )
  assert.equal(
    await page.locator('.socket[data-contact="plant"]:visible').count(),
    4,
  )

  await fill('handoff', 139)
  await click('apply')
  assert.match(await read('status'), /140.*152/)
  await click('reset')
  await page.selectOption('#key', { label: 'Frame 146' })
  const initialX = Number(await page.inputValue('#x'))
  await fill('x', initialX + 300)
  assert(await page.isDisabled('#save'))
  await click('apply')
  const miss = await read('status')
  assert.match(miss, /Unreachable mira\.carry at frame \d+/)
  assert.equal(
    Number(await page.inputValue('#seek')),
    Number(miss.match(/frame (\d+)/)![1]),
  )
  assert(await page.isDisabled('#project'))
  await click('reset')
  assert.equal(Number(await page.inputValue('#x')), initialX)

  await fill('handoff', 149)
  await click('apply')
  await click('jump')
  assert.match(await read('time'), /149/)
  assert.match(await read('owner'), /Sol/)
  await click('prev')
  assert.match(await read('owner'), /Mira/)
  await fill('x', initialX + 1)
  await click('apply')
  assert.match(await read('time'), /146/)
  assert.match(await read('status'), /Verified/)
  const plan = parseBodyPlan(await download('save'))
  const project = parseProject(await download('project'))
  assert.equal(plan.props[0]!.owners[1]!.frame, 149)
  assert.equal(
    plan.props[0]!.keys.find((k) => k.frame === 146)!.point[0],
    initialX + 1,
  )
  assert.equal(project.asset.kind, 'svg')
  const motion = compileMotion(project.motion)
  const crateX = (frame: number) =>
    motion
      .sample(frame / plan.fps)
      .find((s) => s.target === 'crate' && s.property === 'x')!.value
  assert.equal(
    crateX(146) - crateX(0),
    initialX + 1 - plan.props[0]!.keys[0]!.point[0],
  )

  // A resize must remeasure the rest artwork. Measuring a posed SVG applies
  // motion twice, even if both tracks and the solver report are perfect.
  let worst = 0
  for (const width of [1280, 390, 860, 1520, 320, 960]) {
    await page.setViewportSize({ width, height: 810 })
    const gap = await page.evaluate(async () => {
      for (let i = 0; i < 2; i++) await new Promise(requestAnimationFrame)
      if (document.documentElement.scrollWidth > window.innerWidth)
        throw Error('Editor wider than viewport')
      const crate = document
        .querySelector<SVGGElement>('#crate')!
        .getScreenCTM()!
      return Math.max(
        ...['mira', 'sol'].map((actor, i) => {
          const hand = document
            .querySelector<SVGGElement>('#' + actor + '-near-hand')!
            .getScreenCTM()!
          const grip = new DOMPoint(18, 0).matrixTransform(hand)
          const handle = new DOMPoint(i === 0 ? -60 : 60, 0).matrixTransform(
            crate,
          )
          return Math.hypot(grip.x - handle.x, grip.y - handle.y)
        }),
      )
    })
    assert(gap < 0.02, `Grip gap ${gap} px at ${width} px viewport`)
    worst = Math.max(worst, gap)
  }
  assert.deepEqual(errors, [])
  const input = info.outputPath('saved.json'),
    revised = info.outputPath('revised')
  writeFileSync(input, JSON.stringify(plan))
  await command(['demo', revised, input])
  const load = (dir: string, name: string) =>
    JSON.parse(readFileSync(join(dir, name + '.json'), 'utf8'))
  const original = load(out, 'film'),
    result = load(revised, 'film')
  assert.deepEqual(result.audio, original.audio)
  assert.deepEqual(result.shots, original.shots)
  assert.deepEqual(result.projects.stage, project)
  assert.deepEqual(load(revised, 'plan'), plan)
  assert.equal(load(revised, 'report').measurements[149].owners[0].actor, 'sol')
  assert.equal(
    load(revised, 'report').measurements[148].owners[0].actor,
    'mira',
  )
  await info.attach('Resize gap', { body: worst.toFixed(6) + ' CSS pixels' })
})

test('all foot and hand contacts survive a reverse seek in the mounted drawing', async ({
  page,
  context,
}, info) => {
  const { verify } = await import('../scripts/body/verify.mts')
  await context.setOffline(true)
  await verify(page, info.outputPath('proof'))
  await info.attach('Grip close-ups', {
    path: info.outputPath('proof', 'grips.png'),
  })
})
