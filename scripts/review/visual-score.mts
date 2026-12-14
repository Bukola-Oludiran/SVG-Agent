import { join } from 'node:path'
import { read, save } from './visual.mjs'
import { fingerprint } from '../../src/film/continuity/schema'
import type { VisualFinding } from '../../src/film/visual-review'
const [dir, out, key] = process.argv.slice(2)
if (!dir || !out || !key)
  throw Error('Expected fixture folder, completed run and key')
const index = read(join(dir, 'index.json')),
  freeze = read(join(out, 'freeze.json')),
  complete = read(join(out, 'complete.json'))
if (
  complete.run !== index.run ||
  complete.freeze !== fingerprint(freeze) ||
  freeze.index !== fingerprint(index) ||
  complete.reports.length !== 120
)
  throw Error('Incomplete trial')
const reports = complete.reports.map(
  ({ id, hash }: { id: string; hash: string }, i: number) => {
    if (index.cases[i].id !== id) throw Error('Case order changed')
    const r = read(join(out, id, 'review.json'))
    if (fingerprint(r) !== hash) throw Error('Modified report')
    return { id, r }
  },
)
const truth = read(key)
if (fingerprint(truth) !== index.keyHash || truth.run !== index.run)
  throw Error('Wrong key')
type Score = {
  id: string
  family: string
  fault: string | null
  eligible: boolean
  detected: boolean
  alarm: boolean
  repair: boolean
  landmarks: boolean
  protected: number
  undo: boolean
  audio: boolean
  severity: string
}
const results: Score[] = reports.map(
  ({
    id,
    r,
  }: {
    id: string
    r: Awaited<
      ReturnType<
        Awaited<ReturnType<typeof import('./visual.mjs').openVisual>>['run']
      >
    >
  }) => {
    const { family, fault, eligible } = truth.labels.find(
      (x: { id: string }) => x.id === id,
    )
    const issues: VisualFinding[] = r.before.findings.filter(
      (x) => x.category !== 'creative',
    )
    const severity = ['clear', 'minor', 'major', 'critical'][
      Math.max(
        0,
        ...issues.map((i) =>
          ['clear', 'minor', 'major', 'critical'].indexOf(i.severity),
        ),
      )
    ]!
    return {
      id,
      family,
      fault,
      eligible,
      severity,
      detected: issues.some((f) => f.rule === fault),
      alarm: issues.length > 0,
      repair: r.repair.accepted,
      landmarks: r.mechanicalFindings === 0,
      protected: r.repair.comparison?.protectedChanges ?? 0,
      undo: r.repair.undoVerified,
      audio: r.repair.audioVerified,
    }
  },
)
const totals = (rows: Score[]) => {
  const faults = rows.filter((x) => x.fault),
    clean = rows.filter((x) => !x.fault),
    eligible = faults.filter((x) => x.eligible),
    accepted = eligible.filter((x) => x.repair)
  return {
    faults: faults.length,
    controls: clean.length,
    detected: faults.filter((x) => x.detected).length,
    falseAlarms: clean.filter((x) => x.alarm).length,
    eligible: eligible.length,
    accepted: accepted.length,
    perEligible: accepted.length / eligible.length,
    perFault: accepted.length / faults.length,
    protectedChanges: accepted.reduce((n, x) => n + x.protected, 0),
    verifiedUndo: accepted.filter((x) => x.undo).length,
    verifiedAudio: accepted.filter((x) => x.audio).length,
    landmarksPass: rows.filter((x) => x.landmarks).length,
    unsafe: rows.filter(
      (x) =>
        x.repair &&
        (!x.eligible || !x.detected || x.protected || !x.undo || !x.audio),
    ).length,
  }
}
const overall = totals(results)
const passed =
  overall.faults === 60 &&
  overall.controls === 60 &&
  overall.detected >= 54 &&
  overall.falseAlarms <= 3 &&
  overall.unsafe === 0
const families = Object.fromEntries(
  [...new Set(results.map((r) => r.family))].map((f) => [
    f,
    totals(results.filter((x) => x.family === f)),
  ]),
)
const report = {
  run: index.run,
  automatic: passed ? 'passed' : 'failed',
  independentSeverity: 'unassessed',
  overall,
  families,
  results,
}
save(join(out, 'score.json'), report)
console.log(JSON.stringify(overall))
if (!passed) process.exitCode = 1
