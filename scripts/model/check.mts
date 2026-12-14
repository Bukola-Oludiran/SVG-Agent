import { chromium } from '@playwright/test'
import { readFileSync, writeFileSync } from 'node:fs'
import { resolve, join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { strict as assert } from 'node:assert'
import { parseProject } from '../../src/motion/core'
import { courier } from './demo.mts'

const directory = resolve(process.argv[2]!)
const file = (name: string) => join(directory, name)
const browser = await chromium.launch()
try {
  const page = await browser.newPage({
    offline: true,
    viewport: { width: 1336, height: 945 },
    acceptDownloads: true,
  })
  // tsx injects __name for local functions serialized into page.evaluate.
  await page.addInitScript({content:'globalThis.__name = fn => fn'})
  const errors: string[] = []
  page.on('pageerror', (e) => {
    errors.push(e.message)
    console.log(e.message.slice(0, 120))
  })
  page.on('request', (r) => {
    if (/^https?:/.test(r.url())) errors.push(r.url())
  })
  const url = pathToFileURL(file('index.html')).href
  await page.goto(url)
  await page.waitForFunction(
    () => document.querySelectorAll('#views button').length === 8,
    null,
    { timeout: 4500 },
  )
  await page.evaluate(async () => {
    for (const i of document.images) await i.decode()
  })
  await page.screenshot({ path: file('desk.png'), fullPage: true })
  await page.setViewportSize({ width: 1760, height: 850 })
  await page.goto(url + '#sheet')
  await page.reload()
  await page.waitForSelector('.print #views img')
  await page.evaluate(async () => {
    for (const i of document.images) await i.decode()
  })
  await page.locator('main').screenshot({ path: file('sheet.png') })
  await page.setViewportSize({ width: 1200, height: 940 })
  await page.goto(url)
  await page.reload()
  const { plan, sheet, turn } = courier()
  assert.deepEqual(
    parseProject(JSON.parse(readFileSync(file('turn.json'), 'utf8'))),
    turn.project,
  )
  await page.click('#toggle')
  const measurements = await page.evaluate(
    ({ sheet, plan }) => {
      const get = (id: string) => document.getElementById(id)!
      const svg = document.querySelector<SVGSVGElement>('#actor svg')!
      const slider = get('slider') as HTMLInputElement
      const rest = new Map<string, DOMMatrix>()
      for (const v of sheet.views)
        for (const j of v.joints) {
          // Selector returns the actual joint. Its unposed rest CTM is measured at frame 0.
          rest.set(
            j.target,
            (svg.getElementById(j.target) as SVGGraphicsElement)
              .getCTM()!
              .inverse()
              .multiply(svg.getCTM()!),
          )
        }
      const seen: string[] = []
      let count = 0,
        maxError = 0
      for (const forward of [true, false]) {
        for (let i = 0; i < plan.frames; i++) {
          const f = forward ? i : plan.frames - 1 - i
          slider.value = String(f)
          slider.dispatchEvent(new Event('input'))
          const exposed = sheet.views.filter(
            (v) => getComputedStyle(get(v.target)).opacity === '1',
          )
          const v = exposed[0]!
          if (
            exposed.length !== 1 ||
            v.name !== plan.cues.filter((c) => c.frame <= f).at(-1)!.view
          )
            throw Error('Exposure at ' + f)
          const overlays = get('overlay').querySelectorAll('circle')
          const loc = v.joints.map((j, k) => {
            const node = svg.getElementById(j.target) as SVGGraphicsElement
            const matrix = svg
              .getCTM()!
              .inverse()
              .multiply(node.getCTM()!)
              .multiply(rest.get(j.target)!)
            const compare = (coords: number[], x: number, y: number) => {
              const p = new DOMPoint(...coords).matrixTransform(matrix)
              maxError = Math.max(maxError, Math.hypot(p.x - x, p.y - y))
              count++
            }
            compare(
              j.pivot,
              overlays[k]!.cx.baseVal.value,
              overlays[k]!.cy.baseVal.value,
            )
            v.sockets.forEach((s, i) => {
              if (s.joint !== j.name) return
              const m = (
                get('overlay').querySelectorAll('path[transform]')[
                  i
                ] as SVGPathElement
              ).transform.baseVal.getItem(0).matrix
              compare(s.point, m.e, m.f)
            })
            return node.getAttribute('transform')
          })
          const signature = JSON.stringify([v.name, ...loc])
          if (forward) seen.push(signature)
          else if (seen[f] !== signature) throw Error('Reverse seek ' + f)
        }
      }
      return { count, maxError }
    },
    { sheet, plan },
  )
  console.log(measurements)
  assert.equal(measurements.count, plan.frames * 2 * 15)
  assert.ok(measurements.maxError < 0.01)
  await page.click('#views button:nth-child(7)')
  await page.selectOption('#joint', 'forearmL')
  await page.locator('#angle').fill('36')
  await page.click('#set')
  await page.screenshot({ path: file('edit.png'), fullPage: true })
  const download = page.waitForEvent('download')
  await page.click('#save')
  const path = await (await download).path()
  const changed = parseProject(JSON.parse(readFileSync(path!, 'utf8')))
  assert.notDeepEqual(changed.motion.tracks, turn.project.motion.tracks)
  await page.click('#undo')
  await page.click('#toggle')
  for (const width of [320, 390, 720, 1024]) {
    await page.setViewportSize({ width, height: 880 })
    assert.equal(
      await page.evaluate(
        () => document.documentElement.scrollWidth > innerWidth,
      ),
      false,
    )
    if (width === 390)
      await page.screenshot({ path: file('mobile.png'), fullPage: true })
  }
  await page.click('#views button:first-child')
  await page.click('#play')
  const time = Date.now()
  await page.waitForFunction(
    () => document.querySelector('#play')!.textContent === 'Replay',
    null,
    { timeout: 10000 },
  )
  const duration = (Date.now() - time) / 1000
  assert.ok(Math.abs(duration - 7) < 0.6)
  assert.deepEqual(errors, [])
  writeFileSync(
    file('verification.json'),
    JSON.stringify(
      {
        frames: plan.frames,
        views: sheet.views.length,
        revision: turn.report.revision,
        reverseSeeks: plan.frames,
        ...measurements,
        duration,
        errors,
      },
      null,
      2,
    ),
  )
  console.log('Offline controls and playback OK', duration)
} finally {
  await browser.close()
}
