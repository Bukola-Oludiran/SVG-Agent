import { parseFilm, type FilmProject, shotMotion } from './core'
import { compileMotion } from '../motion/core'
import {
  context,
  locksMatch,
  violations,
  type Plan,
  type Finding,
  type Observation,
  type Metric,
  type Change,
} from './review'

export function revise(source: FilmProject, changes: Change[], undo = false) {
  const film = structuredClone(source)
  for (const edit of undo ? [...changes].reverse() : changes) {
    const track = film.projects[edit.project]?.motion.tracks.find(
      (t) => t.id === edit.track,
    )
    const key = track?.keys[edit.key]
    if (!key || key[edit.field] !== (undo ? edit.after : edit.before))
      throw Error('Stale review key')
    key[edit.field] = undo ? edit.before : edit.after
  }
  return parseFilm(film)
}

// Compare every compiled channel, including motion derived from other tracks.
// Only rasterize the changed poses, their neighbors and explicit references.
export function verificationFrames(
  source: FilmProject,
  candidate: FilmProject,
  plan: Plan,
  issue: Finding,
) {
  const { shot, count } = context(source, plan)
  const compile = (film: FilmProject) =>
    compileMotion(
      shotMotion(film.projects[shot.project]!.motion, shot, film.fps),
    )
  const a = compile(source),
    b = compile(candidate)
  const frames = new Set(plan.lockedFrames)
  const include = (f: number) => {
    for (const i of [f - 1, f, f + 1]) if (i >= 0 && i < count) frames.add(i)
  }
  for (let f = 0; f < count; f++) {
    const t = (f + shot.motionStartFrame) / source.fps
    if (
      (f >= issue.range[0] && f < issue.range[1]) ||
      JSON.stringify(a.sample(t)) !== JSON.stringify(b.sample(t))
    )
      include(f)
  }
  return [...frames].sort((x, y) => x - y)
}
export function judge(
  plan: Plan,
  issue: Finding,
  before: Metric[],
  after: Metric[],
  original: Observation[],
  revised: Observation[],
  pixels: { protectedChanges: number; changedPixels: number },
  undo: boolean,
) {
  const reasons: string[] = []
  if (!undo) reasons.push('undo-mismatch')
  if (!locksMatch(original, revised, plan.protect))
    reasons.push('protected-target')
  if (pixels.protectedChanges) reasons.push('protected-pixels')
  if (!pixels.changedPixels) reasons.push('no-visible-change')
  const key = (m: Metric) => m.check + '@' + m.frame
  const previous = new Map(
    violations(plan, before).map((m) => [key(m), m.value]),
  )
  const failures = violations(plan, after)
  if (failures.some((m) => !previous.has(key(m)))) reasons.push('new-failure')
  if (failures.some((m) => m.value > (previous.get(key(m)) ?? Infinity) + 1e-6))
    reasons.push('worse-measurement')
  const match = after.filter(
    (m) =>
      m.check === issue.check &&
      (issue.kind === 'timing' ||
        (m.frame >= issue.range[0] && m.frame < issue.range[1])),
  )
  if (!match.length) throw Error('Missing original check')
  const measured = Math.max(...match.map((m) => m.value))
  const incomplete = measured > issue.threshold + 1e-6
  if (incomplete) reasons.push('unresolved')
  return {
    accepted: !reasons.length,
    reasons,
    measured,
    retry:
      incomplete && measured < issue.measured - 1e-6 && reasons.length === 1,
  }
}
