import { chromium } from '@playwright/test'
import { buildSync } from 'esbuild'
import { fileURLToPath } from 'node:url'
import type { FilmProject } from '../../src/film/core'
import type { OverlapPlan } from '../../src/motion/overlap'
import type * as Probe from './overlap-probe'
import { arms } from './arms'
declare global {
  interface Window {
    overlapProbe: typeof Probe
  }
}

function score(
  data: Awaited<ReturnType<typeof Probe.measure>>,
  plan: OverlapPlan,
  kind: string,
  first: number,
) {
  const { samples, width, drift } = data
  const failures: string[] = []
  if (drift > 0.01) failures.push('reverse seek')
  const stats = arms.map(({ name }, j) => {
    const rows = samples.map((row) => row[j]!)
    const turns = rows.map((t) => t.curl)
    const reverse = turns.indexOf(Math.min(...turns)) + first
    const stop = (angles: number[]) => {
      for (let k = angles.length - 2; k >= 0; k--)
        if (Math.abs(angles[k]! - angles.at(-1)!) > 0.0003) return k + 1
      return 0
    }
    const rootStop = stop(rows.map((t) => t.root)),
      tipStop = stop(turns)
    const maxError = Math.max(...rows.map((t) => Math.max(t.slip, t.seam)))
    const minOverlap = Math.min(...rows.map((t) => t.overlap))
    if (maxError > 0.01 || minOverlap < 3) failures.push(name + ' attachment')
    if (kind === 'offset' || kind === 'spring') {
      if (tipStop > plan.settle || rootStop > plan.settle)
        failures.push(name + ' unsettled')
      if (
        kind === 'spring' &&
        tipStop <= rootStop &&
        !plan.parts.find((a) => a.id === name)!.tip
      )
        failures.push(name + ' missing follow')
    }
    return {
      name,
      reverse,
      rootStop: first + rootStop,
      tipStop: first + tipStop,
      minOverlap,
      maxError,
    }
  })
  const twins: string[] = []
  const origin = samples[plan.release]!
  const relative = (t: Probe.Trace, i: number) => t[i]!.curl - origin[i]!.curl
  // The linked control is symmetric for the whole shot. For the other two
  // versions normalize both sides, then compare only after the reveal.
  if (kind === 'spring' || kind === 'offset')
    for (let i = 0; i < arms.length; i++)
      for (let j = 0; j < i; j++) {
        if (
          samples
            .slice(plan.release + 1)
            .every((t) => Math.abs(relative(t, i) - relative(t, j)) < 0.001)
        )
          twins.push(arms[j]!.name + ' / ' + arms[i]!.name)
      }
  return {
    kind,
    width,
    passed: !failures.length,
    failures,
    drift,
    twins,
    stats,
  }
}

export async function checkOverlap(
  source: FilmProject,
  films: FilmProject[],
  station: FilmProject,
  plan: OverlapPlan,
) {
  const bundle = buildSync({
    entryPoints: [fileURLToPath(new URL('overlap-probe.ts', import.meta.url))],
    write: false,
    bundle: true,
    globalName: 'overlapProbe',
    platform: 'browser',
  })
  const browser = await chromium.launch()
  try {
    const page = await browser.newPage({
      viewport: { width: 1920, height: 1080 },
    })
    await page.route('**/*', (route) => route.abort())
    await page.setContent('<main></main>')
    await page.addScriptTag({ content: bundle.outputFiles[0]!.text })
    const takes = [],
      gear = [],
      traces: Record<string, Probe.Trace[]> = {}
    for (const width of [1920, 480]) {
      for (const [index, film] of [source, ...films].entries()) {
        const kind = ['archive', 'linked', 'offset', 'spring'][index]!
        const data = await page.evaluate(
          ({ film, width }) =>
            window.overlapProbe.measure(
              document.querySelector('main')!,
              film,
              width,
            ),
          { film, width },
        )
        takes.push(score(data, plan, kind, film.shots[0]!.motionStartFrame))
        if (width === 1920) traces[kind] = data.samples
      }
      gear.push(
        await page.evaluate(
          ({ station, width }) =>
            window.overlapProbe.measureStation(
              document.querySelector('main')!,
              station,
              width,
            ),
          { station, width },
        ),
      )
    }
    const passed =
      takes.every((t) => t.kind === 'archive' || t.passed) &&
      gear.every((t) => t.passed)
    return { report: { passed, takes, gear }, traces }
  } finally {
    await browser.close()
  }
}
