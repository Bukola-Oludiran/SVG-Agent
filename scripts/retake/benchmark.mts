import { join } from 'node:path'
import { statSync, readFileSync } from 'node:fs'
import { openStage, scoreSwitch, switchMarks } from '../performance/capture.mts'
import { switchTakes, control } from '../performance/switch.mts'
import type { TraceTake } from '../../src/film/trace'
import { fingerprint } from '../../src/film/continuity/schema'
import { buildRetake, type Source } from '../../src/film/retake'

export async function benchmark(src: Source, dir: string) {
  const path = (...parts: string[]) => join(dir, ...parts)
  const stage = await openStage()
  try {
    const now = () => performance.now()
    let t = now()
    const a = control(),
      loadMs = now() - t
    t = now()
    const rows = await stage.capture(
      a,
      switchMarks(false),
      path('frames', 'original'),
    )
    const captureMs = now() - t
    t = now()
    const miss = scoreSwitch(rows)
    const diagnoseMs = now() - t
    t = now()
    const c = switchTakes(a).c
    const solveMs = now() - t
    t = now()
    const after = await stage.capture(
      c,
      switchMarks(true),
      path('frames', 'solved'),
    )
    const renderMs = now() - t
    if (!scoreSwitch(after).ok) throw Error('Press lost contact')
    const revised = buildRetake(src, { solve: true }).film
    if (fingerprint(revised) !== fingerprint(c)) throw Error('Press changed')
    const replay = await stage.capture(
      revised,
      switchMarks(true),
      path('frames', 'replay'),
      after.map((r) => r.frame).reverse(),
    )
    if (replay.reverse().some((r, i) => r.hash !== after[i]!.hash))
      throw Error('Press raster mismatch')
    t = now()
    await stage.capture(a, switchMarks(false), path('frames', 'repeat'), [478])
    const singleMs = now() - t
    const trace: TraceTake[] = JSON.parse(
      readFileSync(path('trace/trace.json'), 'utf8'),
    ).takes
    if (
      trace[0]!.sourceHash !== fingerprint(a) ||
      trace[1]!.sourceHash !== fingerprint(c)
    )
      throw Error('Stale trace')
    t = now()
    const pair = trace[0]!.plan.pairs[0]!
    const worst = trace[0]!.frames
      .filter((f) =>
        pair.contacts.some(([a, b]) => f.frame >= a && f.frame < b),
      )
      .sort((x, y) => y.measurements[0]!.gap! - x.measurements[0]!.gap!)[0]!
    const findMs = now() - t
    if (
      worst.projectFrame !== 478 ||
      Math.abs(worst.measurements[0]!.gap! - miss.maxGap) > 0.001
    )
      throw Error('Different defect')
    return {
      renderer: stage.version,
      m84: { loadMs, captureMs, diagnoseMs, solveMs, renderMs, singleMs },
      m93: {
        findMs,
        pressMatches: after.length,
        traceBytes: statSync(path('trace/index.html')).size,
        inspectorBytes: statSync(path('index.html')).size,
      },
      frame: worst.projectFrame,
      gap: miss.maxGap,
      after: scoreSwitch(after).maxGap,
    }
  } finally {
    await stage.close()
  }
}
