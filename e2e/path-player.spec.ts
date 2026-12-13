import { test, expect } from '@playwright/test'
import { build } from 'esbuild'
import { readFileSync } from 'node:fs'

test('opt-in path playback supports reverse seeks, safe failure, reduced motion and cleanup', async ({
  page,
}) => {
  const bundle = await build({
    entryPoints: ['src/motion/path-player.ts'],
    bundle: true,
    globalName: 'Paths',
    format: 'iife',
    platform: 'browser',
    write: false,
  })
  await page.setContent('<main style="width:320px;height:180px"></main>')
  await page.addScriptTag({ content: bundle.outputFiles[0]!.text })
  const read = (name: string) =>
    JSON.parse(readFileSync('examples/path-rig/' + name + '.json', 'utf8'))
  const result = await page.evaluate(
    ({ rig, motion }) => {
      const host = document.querySelector('main')!
      const api = (window as any).Paths
      const raw = api.pathRenderer(host, rig, { experimentalPaths: true })
      const rest = host.innerHTML
      raw.render([{ target: 'lower', property: 'angle', value: 38 }])
      const bent = host.innerHTML
      raw.render([{ target: 'lower', property: 'angle', value: 179 }])
      const failed = host.innerHTML
      raw.destroy()
      const player = api.createPathMotion(host, rig, motion, {
        experimentalPaths: true,
      })
      ;(window as any).testPlayer = player
      player.seek(1.5)
      const same = host.innerHTML === bent
      player.seek(0.5)
      player.seek(0)
      const reset = host.innerHTML === rest
      return {
        rest,
        same,
        reset,
        invalidRest: failed === rest,
        issues: raw.diagnostics.map((d: any) => d.code),
        moved: rest !== bent,
      }
    },
    { rig: read('arm'), motion: read('bend') },
  )
  expect(result).toMatchObject({
    same: true,
    reset: true,
    invalidRest: true,
    moved: true,
  })
  expect(result.issues).toContain('lost-hole')
  await page.evaluate(() => (window as any).testPlayer.play())
  await expect
    .poll(() => page.locator('main').innerHTML())
    .not.toEqual(result.rest)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await expect.poll(() => page.locator('main').innerHTML()).toEqual(result.rest)
  await page.evaluate(() => (window as any).testPlayer.destroy())
  await expect(page.locator('main svg')).toHaveCount(0)
})
