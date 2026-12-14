import { cameraAt, parseFilm, type FilmProject, type FilmShot } from '../core'
import { projectedChanges, verifyTrajectory } from './evidence'
import { schedule } from '../audio'
import {
  resetScope,
  fingerprint,
  resolveSequence,
  operationSchema,
  type Rule,
  type Sequence,
} from './schema'
import { inspectSequence, weatherDifference } from './inspect'
import { weatherPlans } from './weather'

function retime(
  film: FilmProject,
  sequence: Sequence,
  left: number,
  delta: number,
) {
  const a = film.shots[left]!,
    b = film.shots[left + 1]!
  const handle = sequence.handles.find(
    (h) => h.outgoing === a.id && h.incoming === b.id,
  )
  if (!handle || delta > handle.after || -delta > handle.before)
    throw Error('Missing camera handles')
  if (
    a.durationFrames + delta < 1 ||
    b.durationFrames - delta < 1 ||
    b.motionStartFrame + delta < 0
  )
    throw Error('Outside shot or motion handles')
  if (
    a.performance?.hold ||
    b.performance?.hold ||
    a.visibility.length ||
    b.visibility.length
  )
    throw Error(
      'Resolve held poses and visibility handles before moving this cut',
    )
  if (
    (a.particles || b.particles) &&
    !sequence.rules.some(
      (r) =>
        r.domain === 'particles' &&
        r.policy === 'continue' &&
        r.shots.includes(a.id) &&
        r.shots.includes(b.id),
    )
  )
    throw Error('Declare the shared atmosphere before moving this cut')
  // Preserve every retained sample, even for eased tracks. Explicit handles
  // authorize extending the edge pose only. No rescaling of interior keys.
  function trim(shot: FilmShot, from: number, length: number) {
    if (length > 7200) throw Error('Split long shots before trimming')
    shot.camera = Array.from({ length }, (_, frame) => ({
      frame,
      ...cameraAt(
        shot,
        Math.max(0, Math.min(shot.durationFrames - 1, frame + from)),
      ),
    }))
    shot.durationFrames = length
    shot.motionStartFrame += from
  }
  trim(a, 0, a.durationFrames + delta)
  trim(b, delta, b.durationFrames - delta)
  handle.after -= delta
  handle.before += delta
}
function sounds(f: FilmProject) {
  if (!f.audio) return []
  const { voices, cues } = schedule(f, f.audio)
  return [
    ...cues,
    ...voices.map((v) => ({
      id: v.id,
      startSample: v.start,
      endSample: v.end,
    })),
  ]
}

export function previewSequence(
  base: FilmProject,
  input: unknown,
  operation: unknown,
) {
  const { sequence, index, starts } = resolveSequence(base, input)
  const edit = operationSchema.parse(operation)
  const before = inspectSequence(base, sequence)
  const film: FilmProject = { ...base, shots: structuredClone(base.shots) }
  let rules: Rule[]
  if (edit.operation === 'moveCut') {
    const left = index(edit.outgoing)
    if (index(edit.incoming) !== left + 1)
      throw Error('Expected adjacent shots')
    if (before.findings.length)
      throw Error('Resolve continuity findings before retiming')
    rules = sequence.rules.filter(
      (r) =>
        r.domain === 'particles' &&
        r.policy === 'continue' &&
        r.shots.includes(edit.incoming),
    )
    retime(film, sequence, left, edit.deltaFrames)
  } else if (edit.operation === 'reset') {
    const i = sequence.rules.findIndex((r) => r.id === edit.rule)
    const r = sequence.rules[i]
    if (!r || r.shots.length !== 2)
      throw Error('Select a single-cut rule for a reset')
    sequence.rules[i] = {
      id: r.id,
      domain: r.domain,
      shots: r.shots,
      entity: r.entity,
      property: r.property,
      policy: 'reset',
      reason: edit.reason,
      scope: resetScope(base, r, starts[index(r.shots[1]!)]!),
    }
    rules = []
  } else {
    rules = sequence.rules.filter(
      (r) =>
        r.id === edit.rule &&
        r.domain === 'particles' &&
        r.policy === 'continue',
    )
    if (rules.length !== 1)
      throw Error('Only declared continuing weather is repairable')
  }
  let verifiedFrames = 0
  for (const r of rules) {
    const source = r.source!
    const original = source.recipe ?? base.shots[index(source.shot)]!.particles
    if (!original || !original.emitters.length)
      throw Error('Missing source recipe')
    if (source.hash && source.hash !== fingerprint(original))
      throw Error('Stale particle source')
    const first = base.shots[index(source.shot)]!
    if (
      source.recipe &&
      weatherDifference(weatherPlans(base, r)[0]!, first.particles, first)
    )
      throw Error('Stale particle source')
    source.recipe = structuredClone(original)
    source.hash = fingerprint(original)
    const plans = weatherPlans(film, r)
    for (const [k, plan] of plans.entries()) {
      const shot = film.shots[index(r.shots[k]!)]!
      if (weatherDifference(plan, shot.particles, shot)) shot.particles = plan
    }
    verifiedFrames += verifyTrajectory(film, r)
  }
  // Re-validate shot structure. Audio must also remain schedulable after a cut move.
  const candidate = parseFilm(film)
  const after = inspectSequence(candidate, sequence)
  if (after.findings.length)
    throw Error(
      'Unresolved continuity checks: ' +
        after.findings.map((f) => f.rule).join(', '),
    )
  const next = resolveSequence(candidate, sequence).starts
  const changed = film.shots.flatMap((s, i) => {
    const old = base.shots[i]!
    return JSON.stringify(old) === JSON.stringify(s)
      ? []
      : [
          {
            shot: s.id,
            before: [starts[i]!, starts[i + 1]!],
            after: [next[i]!, next[i + 1]!],
          },
        ]
  })
  const recompiled = changed.map((c) => [
    Math.min(c.before[0]!, c.after[0]!),
    Math.max(c.before[1]!, c.after[1]!),
  ])
  const projected = projectedChanges(
    base,
    candidate,
    recompiled,
    sequence.lockedFrames,
  )
  const impact = {
    changed,
    recompiled,
    projected,
    verifiedFrames,
    handles: sequence.handles,
    assetsHash: fingerprint(base.projects),
    audioHash: base.audio ? fingerprint(base.audio) : null,
    soundBefore: sounds(base),
    soundAfter: sounds(candidate),
    before: before.findings,
    after: after.findings,
    cuts: after.cuts,
    decisions: after.decisions,
  }
  return { film: candidate, sequence, impact }
}
