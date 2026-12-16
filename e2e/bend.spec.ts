import { test, expect } from '@playwright/test'
import { writeFileSync, readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { buildSync } from 'esbuild'
import { editor } from '../scripts/bend/cli.mts'
import { sweep, plan } from '../scripts/bend/scene'
const fixture = JSON.parse(
  readFileSync('examples/performance/phase-7/bend.json', 'utf8'),
)

test('edit an angle, undo, reopen, reject a broken binding and export the sweep offline', async ({
  page,
}, info) => {
  const file = info.outputPath('index.html')
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.route(/^https?:/, (route) => route.abort())
  writeFileSync(file, editor(fixture, Buffer.from('')))
  await page.goto(pathToFileURL(file).href)
  await expect(page.locator('#read')).toContainText('116.0')
  await page.check('#edit')
  const handle = await page.locator('[data-node="2"]').boundingBox()
  const x = handle!.x + handle!.width / 2,
    y = handle!.y + handle!.height / 2
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x + 3, y - 2)
  await page.mouse.up()
  await expect(page.locator('#status')).toContainText('96 frames checked')
  async function download(button: string) {
    const wait = page.waitForEvent('download')
    await page.click('#' + button)
    return (await wait).path()
  }
  await page.check('#ink')
  const rect = await page.locator('#screen').boundingBox()
  const px = rect!.x + (rect!.width * (324 - 13)) / 1280,
    py = rect!.y + (rect!.width * (348 - 20)) / 1280
  await page.mouse.move(px, py)
  await page.mouse.down()
  await page.mouse.move(px + 7, py + 4)
  await page.mouse.move(px + 3, py + 9)
  await page.mouse.up()
  await expect(page.locator('#read')).toContainText('fold override')
  const saved = await download('save')
  const change = plan.parse(JSON.parse(readFileSync(saved, 'utf8')))
  expect(change.elbow.correction!.offsets[2]).not.toBe(5)
  await page.click('#undo')
  await expect(page.locator('#read')).not.toContainText('fold override')
  await page.click('#undo')
  await expect(page.locator('#undo')).toBeDisabled()
  await page.setInputFiles('#load', saved)
  await expect(page.locator('#undo')).toBeEnabled()
  const bad = info.outputPath('bad.json')
  writeFileSync(
    bad,
    JSON.stringify({ ...fixture, knee: { ...fixture.knee, cuff: 350 } }),
  )
  await page.setInputFiles('#load', bad)
  await expect(page.locator('#status')).toContainText('Kept previous')
  const film = JSON.parse(readFileSync(await download('film'), 'utf8'))
  expect(
    film.projects.study.asset.source ===
      sweep(change).film.projects.study!.source.text,
  ).toBe(true)
  await page.click('#reset')
  await page.click('#reverse')
  await expect(page.locator('#read')).toContainText('-108')
  expect(errors).toEqual([])
})
test('player retains elbow and knee fills, bound stripe, guard and open negative space', async ({
  page,
}) => {
  const { film, rows } = sweep(fixture)
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.setContent(
    '<style>*{margin:0}main{width:1280px;height:720px}</style><main></main>',
  )
  await page.addScriptTag({
    content: buildSync({
      entryPoints: ['src/film/player.ts'],
      bundle: true,
      platform: 'browser',
      write: false,
      globalName: 'm84',
    }).outputFiles[0]!.text,
  })
  const issues = await page.evaluate(
    async ({ film, rows }) => {
      const player = await window.m84.createFilm(
        document.querySelector('main')!,
        film,
        { observeVisibility: false, respectReducedMotion: false },
      )
      const issues: string[] = []
      for (const { frame, angle } of [
        ...rows,
        rows[28]!,
        rows[0]!,
        rows[68]!,
      ]) {
        await player.seek(frame / 24)
        for (const id of ['elbow', 'knee']) {
          const prefix = id + '-' + frame + '-'
          const element = (key: string) =>
            document.getElementById(prefix + key) as SVGPathElement | null
          const skin = element('skin')!,
            stripe = element('stripe')!,
            guard = element('guard')!
          if (
            getComputedStyle(document.getElementById('pose' + frame)!)
              .opacity !== '1'
          )
            issues.push('drawing ' + frame)
          const m = skin
            .getScreenCTM()!
            .inverse()
            .multiply(guard.getScreenCTM()!)
          const d = id === 'elbow' ? 154 : 174
          if (
            Math.hypot(
              m.e - d * Math.cos((angle * Math.PI) / 180),
              m.f - d * Math.sin((angle * Math.PI) / 180),
            ) > 0.01 ||
            Math.abs(Math.hypot(m.a, m.b) - 1) > 0.0001
          )
            issues.push('guard ' + prefix)
          for (let i = -8; i <= 8; i++)
            for (let j = -8; j <= 8; j++)
              if (!skin.isPointInFill(new DOMPoint(i, j)))
                issues.push('gap ' + prefix)
          for (let i = 0; i < 40; i++) {
            const pt = stripe.getPointAtLength(
              (i * stripe.getTotalLength()) / 40,
            )
            if (
              !skin.isPointInFill(pt) &&
              !skin.isPointInStroke(pt) &&
              Math.hypot(pt.x, pt.y) < 115
            )
              issues.push('stripe ' + prefix)
          }
          if (angle === 116 && skin.isPointInFill(new DOMPoint(-98, 64)))
            issues.push('closed ' + prefix)
        }
      }
      player.destroy()
      return [...new Set(issues)]
    },
    { film, rows },
  )
  expect(issues).toEqual([])
})
