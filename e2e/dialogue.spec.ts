import { test, expect } from '@playwright/test'
import { mkdirSync, readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import type { Dialogue } from '../src/film/dialogue'

test('offline dialogue revisions move the reply, preserve mouth edits and restore the exact mix', async ({
  page,
  context,
}, info) => {
  const { demo } = await import('../scripts/dialogue/demo.mts')
  const { review } = await import('../scripts/dialogue/review.mts')
  mkdirSync(info.outputDir, { recursive: true })
  await review(info.outputDir, demo())
  const problems: string[] = []
  page.on('request', (r) => {
    if (!r.url().startsWith('file:')) problems.push(r.url())
  })
  page.on('pageerror', (e) => problems.push(e.message))
  await context.setOffline(true)
  await page.goto(pathToFileURL(info.outputPath('review.html')).href)
  const ui = (id: string) => page.locator('#' + id)
  const download = async (id: string) => {
    const saved = page.waitForEvent('download')
    await ui(id).click()
    return readFileSync(await (await saved).path()!)
  }
  await expect(ui('length')).toContainText('135 f')
  await expect(ui('timeline')).toContainText('60–87')
  const original = await download('film')
  const session = await download('save')
  await ui('take').selectOption('long')
  await expect(ui('apply')).toBeDisabled()
  await ui('preview').click()
  await expect(ui('length')).toContainText('+36 f')
  await expect(ui('timeline')).toContainText('96–123')
  await expect(ui('save')).toBeDisabled()
  await page.setViewportSize({ width: 320, height: 854 })
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true)
  await ui('seek').fill('96')
  await expect(ui('subtitle')).toContainText('whispering')

  await ui('pause').fill('15')
  await ui('frame').fill('1')
  await ui('shape').selectOption('round')
  await ui('set').click()
  await ui('preview').click()
  await expect(ui('timeline')).toContainText('99–126')
  await ui('apply').click()
  const edited = JSON.parse((await download('save')).toString()) as Dialogue
  expect(edited.lines.find((l) => l.id === 'intro')).toMatchObject({
    take: 'long',
    pause: 15,
  })
  expect(edited.takes.find((t) => t.id === 'long')!.cues).toContainEqual({
    frame: 1,
    shape: 'round',
  })
  expect((await download('film')).equals(original)).toBe(false)
  await ui('undo').click()
  await expect(ui('length')).toContainText('135 f')
  expect((await download('save')).equals(session)).toBe(true)
  expect((await download('film')).equals(original)).toBe(true)
  expect(problems).toEqual([])
})

test('the longer delivery preserves the blink, hides other mouths and holds the listener through the whisper', async () => {
  const { demo } = await import('../scripts/dialogue/demo.mts')
  const { bakeDialogue, replaceLine } = await import('../src/film/dialogue')
  const { compileMotion } = await import('../src/motion/core')
  const original = bakeDialogue(demo())
  const longer = replaceLine(original.session, 'intro', 'long')
  const feature = replaceLine(longer.session, 'answer', 'whisper')
  const dry = replaceLine(longer.session, 'answer', 'dry')
  expect(feature.report.frames - dry.report.frames).toBe(23)
  expect(feature.report.mix.clipped).toBe(0)
  expect(feature.film.projects.look).toEqual(original.film.projects.look)
  const lid = (result: typeof original) => {
    const t = result.film.projects.counter!.motion
    return t.tracks
      .filter((k) => k.target.endsWith('lid-8'))
      .map((k) =>
        k.keys
          .filter((key) => key.value === 1)
          .map((key) => Math.round(key.time * 24)),
      )
  }
  expect(lid(longer)).toEqual(lid(original))
  const face = compileMotion(longer.film.projects.counter!.motion)
  for (const frame of [28, 31, 39]) {
    const samples = face.sample(frame / 24)
    const lids = samples.filter(
      (x) =>
        x.property === 'visible' &&
        x.target.startsWith('front-right-face-eye') &&
        x.value === 1,
    )
    expect(lids).toHaveLength(2)
    expect(lids.every((x) => x.target.endsWith('lid-8'))).toBe(frame === 28)
  }
  const prop = compileMotion(feature.film.projects.parcel!.motion)
  for (let frame = 0; frame < feature.film.shots[1]!.durationFrames; frame++) {
    const open = prop
      .sample(frame / 24)
      .filter(
        (k) =>
          k.target.startsWith('pip-mouth-') &&
          k.property === 'visible' &&
          k.value === 1,
      )
    expect(open).toHaveLength(1)
  }
  const active = feature.report.lines[1]!
  expect(active.start).toBe(96)
  expect(active.cut).toBe(169)
  expect(active.cues.map((k) => k.shape)).toContain('seal')
})
