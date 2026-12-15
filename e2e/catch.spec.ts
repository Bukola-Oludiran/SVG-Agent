import { test, expect } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { parseFilm } from '../src/film/core'
import { fingerprint } from '../src/film/continuity/schema'

test('a six-frame edit keeps the catch, eyelids and feet intact in both directions', async ({
  page,
  context,
}, info) => {
  test.setTimeout(150000)
  const out = info.outputPath('studio')
  const { command } = await import('../scripts/catch/cli.mts')
  await command(['demo', out])
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('request', (r) => {
    if (/^https?:/.test(r.url())) errors.push(r.url())
  })
  await context.setOffline(true)
  await page.setViewportSize({ width: 1420, height: 960 })
  await page.goto(pathToFileURL(join(out, 'review.html')).href)
  const field = (id: string) => page.locator('#' + id)
  expect(errors).toEqual([])
  await expect(field('time')).toHaveText('F 000')
  const measures = await page.evaluate(() => {
    const seek = document.querySelector<HTMLInputElement>('#seek')!
    function read(f: number) {
      seek.value = String(f)
      seek.dispatchEvent(new Event('input'))
      return ['left', 'right'].map((side) => {
        const root = document.getElementById(side)!.shadowRoot!
        const svg = root.querySelector('svg')!
        const inv = DOMMatrix.fromMatrix(svg.getScreenCTM()!).inverse()
        const get = (s: string) =>
          root.querySelector<SVGGraphicsElement>('#' + s)!
        function on(el: Element) {
          for (
            let node: Element | null = el;
            node && node !== svg;
            node = node.parentElement
          ) {
            const style = getComputedStyle(node)
            if (
              style.opacity === '0' ||
              style.display === 'none' ||
              style.visibility !== 'visible'
            )
              return false
          }
          return true
        }
        const check = (ok: unknown, label: string) => {
          if (!ok) throw Error(side + ' F' + f + ' ' + label)
        }
        const pos = (s: string, x = 0, y = 0) =>
          inv.multiply(get(s).getScreenCTM()!).transformPoint({ x, y })
        const gap = (a: DOMPoint, b: DOMPoint) =>
          Math.hypot(a.x - b.x, a.y - b.y)
        const soles = ['near', 'far'].map((n) =>
          gap(pos('mira-' + n + '-boot', 0, 20), pos('mira-shadow-' + n)),
        )
        const hand = 'mira-near-hand'
        const wrist = gap(pos('mira-near-fore', 0, 58), pos(hand))
        const grip = f >= 44 ? gap(pos(hand, 18), pos('crate', -60)) : null
        const before = (a: string, b: string) =>
          get(a).compareDocumentPosition(get(b)) &
          Node.DOCUMENT_POSITION_FOLLOWING
        check(on(get(hand + '-grip')) === f >= 44, 'grip drawing')
        if (grip !== null)
          check(
            before(hand + '-back', 'crate') && before('crate', hand),
            'finger order',
          )
        const streak = side === 'right' && (f === 41 || f === 42)
        check(
          on(get('cuff-streak')) === streak && on(get('cuff-clean')) !== streak,
          'sleeve',
        )
        const heads = Array.from(get('mira-head').children).filter(on)
        check(heads.length === 1, 'head count')
        const head = heads[0]!
        const eyes = Array.from(
          head.querySelectorAll('[id$="-near"],[id$="-far"]'),
        ).filter(on)
        check(
          eyes.length === (Number(head.id.slice(5)) >= 68 ? 1 : 2),
          'eye count',
        )
        const closed = [11, 47, 75].some((n) => f === n + 2 || f === n + 3)
        for (const eye of eyes) {
          const lids = Array.from(eye.children).filter((n) => n.id && on(n))
          check(
            lids.length === 1 && lids[0]!.id.endsWith('-8') === closed,
            'lid',
          )
          check(!!lids[0]!.querySelector('[id$="-pupil"]') !== closed, 'pupil')
        }
        return {
          head: head.id,
          soles,
          wrist,
          grip,
          x: pos(hand).x,
          y: pos(hand).y,
          span: gap(pos(hand), pos(hand, 18)),
        }
      })
    }
    const rows = Array.from({ length: 108 }, (_, f) => read(f))
    for (let f = 107; f >= 0; f--)
      if (JSON.stringify(read(f)) !== JSON.stringify(rows[f]))
        throw Error('Reverse mismatch at ' + f)
    return rows
  })
  // The two viewports use different screen translations. Undoing those
  // translations introduces subpixel rounding in the last decimal places.
  for (const f of [0, 44, 98, 107]) {
    const [left, right] = measures[f]!
    expect(left!.head).toBe(right!.head)
    for (const k of ['x', 'y', 'span'] as const)
      expect(left![k]).toBeCloseTo(right![k], 7)
  }
  expect(measures[34]![0]!.x).not.toBeCloseTo(measures[34]![1]!.x)
  const poses = measures.flat()
  const summary = {
    plant: Math.max(...poses.flatMap((r) => r.soles)),
    wrist: Math.max(...poses.map((r) => r.wrist)),
    grip: Math.max(...poses.map((r) => r.grip ?? 0)),
    minimumHandSpan: Math.min(...poses.map((r) => r.span)),
  }
  console.log(summary)
  for (const n of [summary.plant, summary.wrist, summary.grip])
    expect(n).toBeLessThan(0.02)
  expect(summary.minimumHandSpan).toBeGreaterThan(15)
  const save = async (id: string) => {
    const ready = page.waitForEvent('download')
    await field(id).click()
    return JSON.parse(readFileSync(await (await ready).path(), 'utf8'))
  }
  const original = await save('save')
  expect(original).toEqual({
    strength: 1,
    moves: [{ id: 'windup', frame: 34 }],
  })
  await field('play').click()
  await expect(field('play')).toHaveText('Pause')
  await expect(field('play')).toHaveText('Play 1×', { timeout: 15000 })
  await expect(field('seek')).toHaveValue('107')
  await field('frame').fill('38')
  await field('apply').click()
  await expect(field('status')).toContainText('retained')
  expect(await save('save')).toEqual(original)
  await page.locator('[data-key="impact"]').click()
  await expect(field('frame')).toBeDisabled()
  const still = await field('right').screenshot()
  await field('origin').click()
  await expect(field('frame')).toHaveValue('28')
  await page.locator('[data-key="impact"]').click()
  expect((await field('right').screenshot()).equals(still)).toBe(true)
  const changed = parseFilm(await save('film'))
  const film = parseFilm(
    JSON.parse(readFileSync(join(out, 'film.json'), 'utf8')),
  )
  expect(fingerprint(changed.projects)).not.toBe(fingerprint(film.projects))
  expect(fingerprint(changed.audio)).toBe(fingerprint(film.audio))
  await field('later').click()
  expect(await save('save')).toEqual(original)
  await field('strength').fill('25')
  await field('frame').fill('32')
  await field('apply').click()
  await expect(field('status')).toContainText('Applied')
  expect(await save('save')).toEqual({
    strength: 0.25,
    moves: [{ id: 'windup', frame: 32 }],
  })
  await field('reset').click()
  expect(await save('save')).toEqual(original)
  for (const width of [820, 390, 320]) {
    await page.setViewportSize({ width, height: 820 })
    await page.locator('[data-key="impact"]').click()
    await expect(field('seek')).toHaveValue('44')
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width)
  }
  expect(errors).toEqual([])
})
