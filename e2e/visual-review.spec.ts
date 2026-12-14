import { test, expect } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { openVisual, read, undoVisual } from '../scripts/review/visual.mjs'
import { viewer } from '../scripts/review/visual-cli.mjs'
import { parseFilm } from '../src/film/core'

test('inspect a disappearing field, reject lock changes and restore the master', async ({
  page,
}, info) => {
  test.setTimeout(90000)
  const source = read('examples/continuity/ferry.film.json'),
    plan = read('examples/visual-review/ferry.json')
  const studio = await openVisual()
  try {
    const out = info.outputPath('ferry')
    const result = await studio.run(source, plan, out)
    expect(result.before.findings[0]).toMatchObject({
      rule: 'crossing-air',
      range: [48, 50],
    })
    expect(result.repair).toMatchObject({
      attempts: 1,
      accepted: true,
      audioVerified: true,
      undoVerified: true,
      comparison: { protectedChanges: 0 },
    })
    expect(
      undoVisual(
        parseFilm(read(join(out, 'candidate.film.json'))),
        read(join(out, 'undo.json')),
      ),
    ).toEqual(parseFilm(source))
    viewer(out)
    await page.context().setOffline(true)
    await page.goto(pathToFileURL(join(out, 'index.html')).href)
    await expect(page.locator('#panes img')).toHaveCount(4)
    await expect(page.locator('#clock')).toContainText('48')
    await page.locator('#prev').click()
    await expect(page.locator('#clock')).toContainText('47')
    const download = page.waitForEvent('download')
    await page.locator('#more').fill('27')
    await page.locator('#download').click()
    expect(
      JSON.parse(readFileSync((await (await download).path())!, 'utf8'))
        .extraFrames,
    ).toContain(27)
    const blocked = await studio.run(
      source,
      { ...plan, regions: [[0, 0, 320, 180]] },
      info.outputPath('blocked'),
    )
    expect(blocked.repair.accepted).toBe(false)
    expect(blocked.repair.reasons).toContain('protected-pixels')
  } finally {
    await studio.close()
  }
})
test('a mechanical key repair must pass the visual gate and preserve locked poses', async ({}, info) => {
  test.setTimeout(60000)
  const source = read('examples/transitions/lens.film.json')
  source.shots = source.shots.slice(0, 1)
  source.shots[0].durationFrames = 6
  const p = source.projects.red
  p.asset.source = p.asset.source.replace(
    '</svg>',
    '<circle id="ref" cx="30" cy="25" r="1" fill="#ee5577"/></svg>',
  )
  p.motion.tracks = [
    {
      id: 'cross',
      target: 'sun',
      property: 'x',
      keys: [
        { time: 0, value: 0 },
        { time: 2 / 24, value: 10 },
        { time: 4 / 24, value: 0 },
      ],
    },
  ]
  const plan = {
    version: 1,
    compiler: 'visual-1',
    film: 'lens',
    checks: [],
    mechanical: {
      version: 1,
      shot: 'red',
      checks: [
        {
          id: 'join',
          kind: 'attachment',
          target: 'sun',
          anchor: 'ref',
          point: [30, 25],
          anchorPoint: [30, 25],
          threshold: 1,
        },
      ],
    },
    repair: { route: 'mechanical', check: 'join' },
  }
  const studio = await openVisual()
  try {
    const result = await studio.run(source, plan, info.outputPath('motion'))
    expect(result.repair).toMatchObject({ accepted: true, undoVerified: true })
    const locked = await studio.run(
      source,
      { ...plan, lockedFrames: [2] },
      info.outputPath('locked'),
    )
    expect(locked.repair.accepted).toBe(false)
    expect(locked.repair.reasons).toContain('protected-pixels')
  } finally {
    await studio.close()
  }
})
