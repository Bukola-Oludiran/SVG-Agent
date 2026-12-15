import { parseFilm, type FilmProject } from '../../src/film/core'
import { analyzeTrace, parseTrace, type TraceFrame } from '../../src/film/trace'
import { fingerprint } from '../../src/film/continuity/schema'
import {
  planReachPath,
  reachRig,
  reachEdits,
  type ReachRig,
} from '../../src/motion/reach-path'
import { transformPoint, type Point } from '../../src/motion/spaces'

export function buildTake(source: FilmProject, rig: ReachRig, edits: unknown) {
  const r = reachRig.parse(rig)
  const s = source.shots[0]
  if (
    !s ||
    source.shots.length !== 1 ||
    s.motionStartFrame !== r.chart[0]![0] ||
    source.fps !== r.fps ||
    r.chart.length !== s.durationFrames ||
    s.performance?.hold
  )
    throw Error('Supply a single continuous shot aligned to the reach chart')
  const data = reachEdits.parse(edits)
  const { project, rows, lows, action } = planReachPath(
    source.projects[s.project]!,
    r,
    data,
  )
  const film = parseFilm({
    ...source,
    projects: { ...source.projects, [s.project]: project },
  })
  return { film, rows, lows, action, edits: data }
}
export type Take = ReturnType<typeof buildTake>
export function tracePlan(film: FilmProject, r: ReachRig) {
  const start = r.chart[0]![0],
    end = r.chart.length
  const contacts = r.contacts.map(([a, b]) => [a - start, b - start])
  const fixed = {
    target: '$document',
    point: [film.width / 2, film.height / 2],
  }
  return parseTrace(
    {
      version: 1,
      start: 0,
      end,
      pairs: [
        {
          id: 'pad',
          subject: { target: r.finger, point: r.pad },
          support: { target: r.support, point: r.mark },
          contacts,
          tolerance: 0.01,
        },
        {
          id: 'shoulder',
          subject: { target: r.upper, point: r.chain.root },
          support: fixed,
          contacts: [[0, end]],
          tolerance: 1,
        },
        {
          id: 'wrist',
          subject: { target: r.hand, point: r.chain.tip },
          support: { target: r.lower, point: r.chain.tip },
          contacts: [[0, end]],
          tolerance: 0.01,
        },
      ],
    },
    film,
  )
}
function gap(p: Point | undefined, q: Point) {
  if (!p) throw Error('Unresolved SVG landmark')
  return Math.hypot(p[0] - q[0], p[1] - q[1])
}
export function verifyTake(take: Take, rig: ReachRig, frames: TraceFrame[]) {
  const plan = tracePlan(take.film, rig)
  const metrics = analyzeTrace(
    { label: 'Reach', plan, frames, sourceHash: fingerprint(take.film) },
    0,
  )
  if (!metrics.ok)
    throw Error(
      'Contact failed or unverified at frame ' +
        (take.rows[0]!.frame + metrics.runs[0]!.start),
    )
  const measurements = take.rows.map((r, i) => {
    const row = frames[i]!
    const [pad, shoulder, wrist] = row.measurements
    const errors = {
      shoulder: gap(
        shoulder!.subject.document,
        transformPoint(r.parent, r.root),
      ),
      wrist: gap(wrist!.subject.document, r.goal),
      seam: wrist!.gap ?? Infinity,
      tip: gap(pad!.subject.document, r.documentTip),
      surface: gap(pad!.support.document, r.surface),
    }
    if (
      row.projectFrame !== r.frame ||
      Object.values(errors).some((d) => !Number.isFinite(d) || d > 0.01)
    )
      throw Error(
        'Player and solve disagree at ' +
          r.frame +
          ' ' +
          JSON.stringify(errors),
      )
    return {
      frame: r.frame,
      contact: r.contact,
      surface: r.travel,
      screenGap: pad!.gap,
      errors,
    }
  })
  return {
    source: fingerprint(take.film),
    lows: take.lows,
    checked: metrics.checked,
    peak: metrics.peak,
    measurements,
  }
}
