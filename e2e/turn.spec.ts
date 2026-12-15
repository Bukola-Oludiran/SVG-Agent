import { test, expect } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { parseTurn } from '../src/characters/turn'
import { parseFilm } from '../src/film/core'
import { fingerprint } from '../src/film/continuity/schema'

test('a speaking profile retains its grip, gaze, costume and audio through playback and revision', async ({
  context,
  page,
}, info) => {
  test.setTimeout(150000)
  const { inspectTurn } = await import('../scripts/turn/verify.mts')
  await context.setOffline(true)
  const out = info.outputPath('turn')
  const result = await inspectTurn(page, out)
  expect(result.forward).toBe(216)
  expect(result.grips).toBe(229)
  expect(result.dialogue.map((d) => d.samples)).toEqual([123232, 55252])
  const field = (id: string) => page.locator('#' + id)
  const save = async (id: string) => {
    const ready = page.waitForEvent('download')
    await field(id).click()
    return JSON.parse(
      readFileSync(await (await ready).path(), 'utf8'),
    ) as unknown
  }
  const original = parseTurn(await save('save'))
  const film = parseFilm(await save('film'))
  await field('play').click()
  await expect(field('play')).toHaveText('Pause')
  await expect(field('seek')).not.toHaveValue('122')
  await field('play').click()
  await field('key').selectOption({
    index: original.axes[0]!.keys.findIndex((k) => k.frame === 126),
  })
  await field('yaw').fill('125')
  await field('apply').click()
  await expect(field('status')).toContainText('retained')
  expect(parseTurn(await save('save'))).toEqual(original)
  await field('yaw').fill('103')
  await field('frame').fill('125')
  await field('apply').click()
  await expect(field('status')).toContainText('Applied')
  const edited = parseTurn(await save('save'))
  expect(
    edited.axes[0]!.keys.some((k) => k.frame === 125 && k.yaw === 103),
  ).toBe(true)
  expect(edited.exposures).toEqual(original.exposures)
  const changed = parseFilm(await save('film'))
  expect(fingerprint(changed.projects)).not.toBe(fingerprint(film.projects))
  expect(fingerprint(changed.audio)).toBe(fingerprint(film.audio))
  await field('reset').click()
  expect(parseTurn(await save('save'))).toEqual(original)
  for (const width of [1280, 820, 390, 320]) {
    await page.setViewportSize({ width, height: 875 })
    await page.locator('[data-f="146"]').click()
    await expect(field('time')).toHaveText('F 146')
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width)
  }
})
