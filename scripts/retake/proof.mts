import { writeFileSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { driver } from '../stage/capture.mts'
import { buildRetake, clock, type Retake } from '../../src/film/retake'
import { evaluateFilm } from '../../src/film/core'
import { mediaHash } from '../../src/film/audio'
import type { Productions } from './sources.mts'
import { schedule } from './cache.mts'
import { traceCommand, writeViewer } from '../review/trace-cli.mts'
import { FilmPreviewSession } from '../../src/film/preview'

export const recipes = {
  reaction: { delay: 6 },
  stripe: { color: '#22d2cd' },
  shared: { color: '#22d2cd', shared: true },
  locked: { voice: 'short' },
  ripple: { voice: 'long', ripple: true },
  repair: { solve: true },
} as const
export const project = (id: string) =>
  id === 'repair'
    ? 'press'
    : id === 'locked' || id === 'ripple'
      ? 'water'
      : 'sky'
const span = (a: number, b: number) =>
  Array.from({ length: b - a }, (_, i) => a + i)
export async function proof(s: Productions, out: string) {
  mkdirSync(out, { recursive: true })
  const d = await driver()
  const widths = { width: 960, height: 540 }
  const history: Record<string, Record<number, string>> = {}
  async function render(
    name: string,
    t: Retake,
    frames: number[],
    save = true,
  ) {
    const start = performance.now(),
      records: Record<number, string> = {}
    await d.mount(t.film)
    await d.page.setViewportSize(widths)
    await d.page.evaluate(
      () =>
        new Promise<void>((r) =>
          requestAnimationFrame(() => requestAnimationFrame(() => r())),
        ),
    )
    if (save) mkdirSync(join(out, name))
    for (const i of new Set(frames)) {
      await d.seek(i)
      // Match the production --fresh-svg capture after each exact seek.
      await d.page.evaluate(() => {
        for (const svg of Array.from(document.querySelectorAll('svg'))) {
          if (svg.parentElement?.closest('svg')) continue
          const parent = svg.parentNode!,
            sibling = svg.nextSibling
          svg.remove()
          parent.insertBefore(svg, sibling)
        }
      })
      const bytes = Buffer.from(await d.shot(), 'base64')
      if (save) writeFileSync(join(out, name, i + '.png'), bytes)
      records[i] = mediaHash(bytes)
    }
    console.log(
      name,
      frames.length,
      'frames',
      Math.round(performance.now() - start),
      'ms',
    )
    return records
  }
  const reports = []
  try {
    const frames = {
      sky: [
        119,
        120,
        170,
        192,
        287,
        ...span(288, 384),
        384,
        839,
        840,
        843,
        ...span(865, 877),
        935,
        936,
      ],
      water: [236, ...span(237, 299), 335, 668, 675, 947, 961, 974, 1011],
    }
    for (const id of ['sky', 'water'] as const) {
      const baseline = buildRetake(s[id], {})
      const original = (history[id] = await render(id, baseline, frames[id]))
      for (const [name, recipe] of Object.entries(recipes)) {
        if (project(name) !== id) continue
        const t = buildRetake(s[id], recipe),
          windows = schedule(t)
        const delta = (t.horn ?? 0) - (baseline.horn ?? 0)
        const controls = frames[id].map((i) => (i >= 294 ? i + delta : i))
        const sample =
          name === 'shared'
            ? [120, 170, 192, 332, 843, 868, 936]
            : name === 'reaction'
              ? [170, 332, 839, 840, ...span(865, 877), 935, 936]
              : [...controls, ...span(294, 294 + delta)]
        const dirty = sample.filter((i) =>
          windows.some(([a, b]) => i >= a && i < b),
        )
        const inc = await render(name, t, dirty)
        const full = await render(
          name + '-clean',
          buildRetake(s[id], recipe),
          [...sample].reverse(),
          false,
        )
        const changed = []
        for (const i of sample) {
          const state = evaluateFilm(t.film, i),
            j = clock(baseline.film, state.shotId).start + state.localFrame
          const before = original[j]
          if ((inc[i] ?? before) !== full[i])
            throw Error('PNG mismatch ' + name + ' ' + i)
          if (before !== full[i]) changed.push(i)
        }
        if (!changed.length) throw Error('No visible change ' + name)
        reports.push({
          name,
          compared: sample.length,
          changed,
          incremental: dirty.length,
          hashes: full,
        })
        writeFileSync(
          join(out, 'pixels.json'),
          JSON.stringify({ viewport: widths, reports }),
        )
      }
    }
  } finally {
    await d.close()
  }
}
export async function contacts(s: Productions, out: string) {
  const folder = join(out, 'trace')
  const start = performance.now()
  await traceCommand('trace-demo', [folder])
  const elapsed = performance.now() - start
  await writeViewer(folder, true)
  const session = await FilmPreviewSession.open(s.press.film, 960)
  try {
    const cold = await session.render(19, null, 'draft')
    const warm = await session.render(19, null, 'draft')
    if (cold.sha256 !== warm.sha256) throw Error('Press cache miss')
    return {
      captureMs: elapsed,
      coldMs: cold.ms,
      warmMs: warm.ms,
      cache: warm.source,
    }
  } finally {
    await session.close()
  }
}
