import { type Plan } from '../agent/film-direction'
import { resolveCues } from '../film/audio'
import { parseFilm, type FilmProject } from '../film/core'
import { previewSequence } from '../film/continuity/compile'
import { inspectSequence } from '../film/continuity/inspect'
import { type Sequence } from '../film/continuity/schema'
import { holdAction } from '../film/revisions'
import { applyFill, digest } from './exchange'
import { createComparison } from './measure'
import { parseData, type Snapshot } from './schema'

export type Capture = { frame: number; target?: string }
export type CaptureFilm = (
  film: FilmProject,
  requests: Capture[],
) => Promise<Buffer[]>
export const hashValue = (input: unknown) =>
  digest(JSON.stringify(input ?? null))

// Canonicalize only the permitted fields. Keep cue times, other SVG attributes,
// earlier visibility states, track bindings and all other camera channels.
export function protectedHash(input: FilmProject, plan: Plan) {
  const film = structuredClone(input)
  const cues = film.audio && resolveCues(input, film.audio)
  for (const a of plan.actions) {
    if (a.kind === 'sound') {
      const clip = film.audio!.clips.find((c) => c.id === a.clip)!
      if (a.gain === null) clip.mute = false
      else clip.gain = 0
      continue
    }
    const s = film.shots.find((s) => s.id === a.shot)!
    switch (a.kind) {
      case 'camera':
        for (const k of s.camera) k[a.axis] = 0
        break
      case 'weather':
        delete s.particles
        break
      case 'motion':
        delete s.performance!.hold
        break
      case 'visibility':
        s.visibility = s.visibility.filter(
          (c) => c.target !== a.target || c.frame < a.frame,
        )
        if (a.frame && !s.visibility.some((c) => c.target === a.target))
          s.visibility.push({ frame: 0, target: a.target, visible: true })
        break
      case 'paint': {
        const p = film.projects[s.project]!
        if (
          p.asset.kind !== 'svg' ||
          p.source.kind !== 'svg' ||
          p.asset.source !== p.source.text
        )
          throw Error('Expected synchronized SVG source')
        p.asset.source = p.source.text = applyFill(p.asset.source, {
          target: a.target,
          fill: '#ffffff',
        })
        break
      }
    }
  }
  return hashValue({ film, cues })
}

// A changed camera alters a hypothetical particle count even when the
// exact same source layer is still missing. Keep the recipe and cause pinned.
function findingKey(f: ReturnType<typeof inspectSequence>['findings'][number]) {
  if (
    f.domain === 'particles' &&
    f.cause === 'missing layer' &&
    typeof f.expected === 'object' &&
    f.expected
  )
    return hashValue({ ...f, expected: { ...f.expected, visible: undefined } })
  return hashValue(f)
}

export function compileDirection(
  input: FilmProject,
  plan: Plan,
  base: Pick<Snapshot, 'masters' | 'links'>,
  sequence?: Sequence,
) {
  let film = parseFilm(input)
  const compare = createComparison()
  let trajectory = 0
  const previous = sequence
    ? inspectSequence(input, sequence).findings.map((f) => findingKey(f))
    : []
  for (const a of plan.actions) {
    if (a.kind === 'sound') {
      const clip = film.audio!.clips.find((c) => c.id === a.clip)!
      if (a.gain === null) clip.mute = true
      else clip.gain = a.gain
      continue
    }
    const shot = film.shots.find((s) => s.id === a.shot)!
    const p = film.projects[shot.project]!
    switch (a.kind) {
      case 'weather': {
        const repair = previewSequence(film, sequence, {
          operation: 'repair',
          rule: a.rule,
        })
        if (!repair.impact.changed.length)
          throw Error('Weather already continuous')
        film = repair.film
        sequence = repair.sequence
        trajectory += repair.impact.verifiedFrames
        break
      }
      case 'camera':
        for (const k of shot.camera)
          if (a.axis === 'x') k.x += a.value
          else k.scale *= a.value
        break
      case 'motion':
        if (
          shot.performance?.id !== a.target ||
          shot.performance.hold ||
          shot.performance.tracks.some(
            (id) =>
              p.motion.tracks.find((t) => t.id === id)?.target !== a.target,
          )
        )
          throw Error('Expected one unheld performance for this target')
        film = holdAction(film, a.shot, a.frame, a.frames)
        break
      case 'visibility': {
        const prior =
          shot.visibility
            .filter((c) => c.target === a.target && c.frame <= a.frame)
            .at(-1)?.visible ?? true
        if (
          prior === a.visible &&
          !shot.visibility.some(
            (c) =>
              c.target === a.target && c.frame > a.frame && c.visible !== prior,
          )
        )
          throw Error('Visibility already matches')
        shot.visibility = shot.visibility.filter(
          (c) => c.target !== a.target || c.frame < a.frame,
        )
        if (a.frame && !shot.visibility.some((c) => c.target === a.target))
          shot.visibility.push({ target: a.target, frame: 0, visible: true })
        shot.visibility.push({
          target: a.target,
          frame: a.frame,
          visible: a.visible,
        })
        break
      }
      case 'paint': {
        if (
          p.asset.kind !== 'svg' ||
          film.shots.filter((s) => s.project === shot.project).length !== 1 ||
          [...base.masters, ...(base.links ?? [])].some(
            (m) => m.asset === shot.project,
          )
        )
          throw Error('Select an independent, unlinked SVG shot')
        const next = applyFill(p.asset.source, {
          target: a.target,
          fill: a.fill,
        })
        const guard = compare(p.asset.source, a.target, 640, next)
        if (guard.protectedChanges || !guard.changedPixels)
          throw Error('Invalid paint mask or unchanged fill')
        p.asset.source = next
        p.source = { kind: 'svg', text: next }
        break
      }
    }
  }
  const checked = parseData(film)
  if (!('shots' in checked)) throw Error('Expected film')
  if (
    sequence &&
    inspectSequence(checked, sequence).findings.some(
      (f) => !previous.includes(findingKey(f)),
    )
  )
    throw Error('New continuity finding')
  const unchanged = protectedHash(input, plan)
  if (protectedHash(checked, plan) !== unchanged)
    throw Error('Edit exceeds declared scope')
  const audit = (f: FilmProject) => ({
    audio: hashValue(f.audio),
    camera: hashValue(f.shots.map((s) => s.camera)),
    cameraKeys: f.shots.reduce((n, s) => n + s.camera.length, 0),
  })
  return {
    film: checked,
    sequence,
    checks: {
      unchanged,
      trajectory,
      before: audit(input),
      after: audit(checked),
    },
  }
}
