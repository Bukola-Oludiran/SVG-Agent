import { resolveCues } from './audio'
import { cameraSchema, solveCamera, type SubjectFrame } from './camera'
import { compileMotion } from '../motion/core'
import { parseFilm, shotMotion, evaluateFilm, type FilmProject } from './core'

export function holdAction(
  input: FilmProject,
  shotId: string,
  frame: number,
  frames: number,
) {
  const film = parseFilm(input)
  const shot = film.shots.find((s) => s.id === shotId)
  if (!shot?.performance)
    throw Error('Select a shot with a declared performance')
  if (
    !Number.isSafeInteger(frames) ||
    frames < 0 ||
    !Number.isSafeInteger(frame) ||
    frame < 0
  )
    throw Error('Use whole, nonnegative frame numbers')
  if (frames === 0) delete shot.performance.hold
  else shot.performance.hold = { frame, frames }
  return parseFilm(film)
}

// Resolve linked shot timing for players that understand only original Film v1.
export function portableFilm(input: FilmProject) {
  const film = parseFilm(input)
  delete film.audio
  for (const shot of film.shots) {
    if (shot.performance?.hold) {
      const p = film.projects[shot.project]!
      let key = shot.project + '-' + shot.id
      while (Object.hasOwn(film.projects, key)) key += '-copy'
      film.projects[key] = {
        ...p,
        motion: shotMotion(p.motion, shot, film.fps),
      }
      shot.project = key
    }
    delete shot.performance
    delete shot.particles
  }
  return parseFilm(film)
}

export function continuityReport(input: FilmProject) {
  const film = parseFilm(input)
  const dependencies = Object.fromEntries(
    Object.keys(film.projects).map((id) => [
      id,
      film.shots.filter((s) => s.project === id).map((s) => s.id),
    ]),
  )
  function state(frame: number) {
    const { shotIndex, shotId, localFrame, motionTime, visibility } =
      evaluateFilm(film, frame)
    const shot = film.shots[shotIndex]!,
      a = shot.performance,
      hold = a?.hold
    const offset = hold
      ? Math.max(0, Math.min(localFrame - hold.frame, hold.frames))
      : 0
    const sourceFrame = shot.motionStartFrame + localFrame - offset
    const grip = a?.grip
    const motion = shotMotion(
      film.projects[shot.project]!.motion,
      shot,
      film.fps,
    )
    const sample = compileMotion(motion).sample(motionTime)
    const pose = Object.fromEntries(
      sample.map((t) => [t.target + '.' + t.property, t.value]),
    )
    const held = grip && sourceFrame >= grip.start && sourceFrame < grip.end
    return {
      frame,
      shot: shotId,
      project: shot.project,
      action: a?.id ?? null,
      sourceFrame,
      pose,
      visibility,
      facing: a?.facing ?? null,
      gaze: a?.gaze ?? null,
      occupancy: grip
        ? { hand: grip.hand, prop: held ? grip.prop : null }
        : null,
      ownership: grip
        ? { prop: grip.prop, owner: held ? grip.hand : null }
        : null,
    }
  }
  let end = 0
  const cuts = film.shots.slice(0, -1).map((shot) => {
    end += shot.durationFrames
    const outgoing = state(end - 1),
      incoming = state(end)
    const review: string[] = []
    const shared = outgoing.project === incoming.project
    if (!shared) review.push('Character or project change')
    if (
      shared &&
      outgoing.action &&
      outgoing.action === incoming.action &&
      incoming.sourceFrame !== outgoing.sourceFrame + 1
    )
      review.push('Action clock discontinuity')
    for (const key of ['facing', 'gaze', 'occupancy', 'ownership'] as const) {
      if (outgoing[key] === null || incoming[key] === null)
        review.push('Unspecified ' + key)
      else if (JSON.stringify(outgoing[key]) !== JSON.stringify(incoming[key]))
        review.push('Changed ' + key)
    }
    const poseDelta = Object.fromEntries(
      Object.keys(outgoing.pose)
        .filter((k) => Object.hasOwn(incoming.pose, k))
        .map((k) => [k, incoming.pose[k]! - outgoing.pose[k]!]),
    )
    for (const side of [outgoing, incoming]) {
      const grip = side.ownership
      if (
        grip?.owner &&
        (side.visibility[grip.owner] === false ||
          side.visibility[grip.prop] === false)
      )
        review.push('Hidden grip at frame ' + side.frame)
    }
    return { outgoing, incoming, poseDelta, review }
  })
  return {
    dependencies,
    cuts,
    scope:
      'Sampled motion channels and declared contact, facing and gaze. Inspect the rendered cut for visual continuity.',
  }
}

/** Only replace the selected shot's camera. Keep intent outside Film v1. */
export function directCamera(
  input: unknown,
  settings: unknown,
  measurements: SubjectFrame[],
) {
  const film = parseFilm(input),
    plan = cameraSchema.parse(settings)
  const shot = film.shots.find((s) => s.id === plan.shot)
  if (!shot) throw Error('Missing camera shot ' + plan.shot)
  const { keys, report } = solveCamera(film, shot, plan, measurements)
  shot.camera = keys
  return { film: parseFilm(film), plan, report }
}

// The event is a shot-local frame on the original, unheld action.
export function alignAction(
  input: FilmProject,
  shotId: string,
  holdFrame: number,
  eventFrame: number,
  cueId: string,
) {
  const film = parseFilm(input),
    audio = film.audio
  const i = film.shots.findIndex((s) => s.id === shotId)
  if (!audio || i < 0) throw Error('Need a soundtrack and a shot')
  const cue = audio.cues.find((c) => c.id === cueId)
  if (!cue || cue.followAction) throw Error('Choose a fixed cue for alignment')
  const start = film.shots
    .slice(0, i)
    .reduce((sum, s) => sum + s.durationFrames, 0)
  const target =
    resolveCues(film, audio).cues.find((c) => c.id === cueId)!.frame - start
  if (
    !Number.isSafeInteger(eventFrame) ||
    eventFrame <= holdFrame ||
    target < eventFrame ||
    target >= film.shots[i]!.durationFrames
  )
    throw Error(
      'Choose an event after the hold and a cue at or after the event in the same shot',
    )
  return holdAction(film, shotId, holdFrame, target - eventFrame)
}
