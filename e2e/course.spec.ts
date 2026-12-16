import { test, expect } from '@playwright/test'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { courseCommand } from '../scripts/course/cli.mts'
import { study, studyArt } from '../src/film/course/study'

test('offline review keeps a single exposure, overlays and landmarks across cuts', async ({
  page,
  context,
}, info) => {
  test.setTimeout(90_000)
  const src = info.outputPath('source'),
    dest = info.outputPath('proof')
  await courseCommand(['init', src])
  const plan = {
    ...study,
    title: 'Orbit · </script> & "rise"',
    shots: [
      { id: 'push', width: 561, frame: 0 },
      { id: 'close', width: 490, frame: 24 },
      { id: 'hold', width: 660, frame: 46 },
    ],
  }
  writeFileSync(join(src, 'course.json'), JSON.stringify(plan))
  await courseCommand(['proof', src, dest])
  await expect(courseCommand(['build', src, dest])).rejects.toThrow(
    /already exists/i,
  )
  const evidence = JSON.parse(readFileSync(join(dest, 'proof.json'), 'utf8'))
  expect(evidence.summary.pixels[0]).toMatchObject({ frame: 27 })
  expect(evidence.summary.pixels[0].changed).toBeGreaterThan(2)
  expect(evidence.summary.fails).toEqual([])
  expect(evidence.summary.maxScreenErrorPx).toBeLessThan(0.01)
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await context.setOffline(true)
  await page.goto(pathToFileURL(join(dest, 'review.html')).href)
  const ui = (id: string) => page.locator('#' + id)
  await expect(page.locator('h1')).toHaveText(plan.title)
  const time = async (f: number) => {
    await expect(ui('time')).toContainText(f + ' / 83')
    expect(await page.locator('#screen svg').count()).toBeLessThanOrEqual(2)
    await expect(page.locator('#screen #course-pose-' + f)).toHaveCSS(
      'opacity',
      '1',
    )
  }
  await time(0)
  await ui('jump').getByText('land', { exact: false }).click()
  await time(27)
  await expect(ui('touch')).toHaveText('fore')
  const crop = () => ui('viewport').screenshot({ animations: 'disabled' })
  const plain = await crop()
  for (const id of ['guides', 'onion', 'silhouette']) {
    await ui(id).click()
    await expect(ui(id)).toHaveAttribute('aria-pressed', 'true')
    expect((await crop()).equals(plain)).toBe(false)
    await ui(id).click()
  }
  await ui('frame').fill('24')
  await time(24)
  const cut = await crop()
  await ui('guides').click()
  await expect(ui('phase')).toContainText('head shift')
  expect((await crop()).equals(cut)).toBe(false)
  await ui('guides').click()
  await expect(ui('phase')).not.toContainText('head shift')
  for (const f of [70, 0, 23, 24, 26]) {
    await ui('frame').fill(String(f))
    await time(f)
  }
  await page.keyboard.press('ArrowRight')
  await time(27)
  expect((await crop()).equals(plain)).toBe(true)
  await ui('frame').fill('75')
  await time(75)
  await ui('play').click()
  await time(83)
  await expect(ui('timing')).toContainText('0 skipped')
  await ui('mode').selectOption('clock')
  await ui('play').click()
  await expect(ui('time')).toContainText(' / 83')
  await expect(ui('play')).toHaveText('Play', { timeout: 9000 })
  await time(83)
  await expect(ui('error')).toBeEmpty()
  expect(errors).toEqual([])
})
test('the rendered proof catches a hidden forepaw even when geometry passes', async ({}, info) => {
  test.setTimeout(60_000)
  const src = info.outputPath('source')
  await courseCommand(['init', src])
  writeFileSync(
    join(src, 'art.svg'),
    studyArt.replace(
      '</svg>',
      '<g id="front"><rect x="497" y="305" width="74" height="62" fill="#204055"/></g></svg>',
    ),
  )
  await expect(
    courseCommand(['proof', src, info.outputPath('covered')]),
  ).rejects.toThrow(/too little visible paint at 27/)
})
