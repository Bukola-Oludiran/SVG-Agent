import { cameraAt, evaluateFilm, type FilmProject } from '../core'
import { sampleParticles, type Particle } from '../particles'
import type { Rule } from './schema'

export function sameParticles(a: Particle[], b: Particle[]) {
  return (
    a.length === b.length &&
    a.every((p, i) => {
      const q = b[i]!
      return (
        p.id === q.id &&
        p.color === q.color &&
        p.kind === q.kind &&
        Math.hypot(p.x - q.x, p.y - q.y) <= 0.01 &&
        Math.abs(p.angle - q.angle) <= 1e-4 &&
        Math.abs(p.turn - q.turn) <= 1e-4 &&
        Math.abs(p.size - q.size) <= 1e-4 &&
        Math.abs(p.opacity - q.opacity) <= 1e-4
      )
    })
  )
}

// Independent of the compiled per-shot offsets and local fades.
export function verifyTrajectory(film: FilmProject, rule: Rule) {
  const shots = rule.shots.map((id) => film.shots.find((s) => s.id === id)!)
  const reference = structuredClone(rule.source!.recipe ?? shots[0]!.particles!)
  const length = shots.reduce((n, s) => n + s.durationFrames, 0)
  if (length > 24000)
    throw Error(
      'Split weather sequences longer than 24000 frames for verification',
    )
  for (const e of reference.emitters)
    e.birth[1] = Math.max(
      (reference.frameOffset ?? 0) + length,
      e.birth[0] + e.lifetime,
    )
  if (rule.fade)
    reference.fadeOut = [length - rule.fade.durationFrames, length - 1]
  let clock = 0
  for (const shot of shots) {
    for (let f = 0; f < shot.durationFrames; f++, clock++) {
      const camera = cameraAt(shot, f)
      const expected = sampleParticles(reference, film, camera, clock)
      const actual =
        shot.particles && sampleParticles(shot.particles, film, camera, f)
      if (
        !actual ||
        actual.report.limit !== expected.report.limit ||
        !sameParticles(expected.particles, actual.particles)
      )
        throw Error('Trajectory mismatch at ' + shot.id + ' +' + f)
    }
  }
  return clock
}

function projected(film: FilmProject, f: number) {
  const state = evaluateFilm(film, f),
    plan = film.shots[state.shotIndex]!.particles
  return JSON.stringify([
    state.shotId,
    state.camera,
    state.motionTime,
    plan
      ? sampleParticles(plan, film, state.camera, state.localFrame).particles
      : [],
  ])
}
export function projectedChanges(
  before: FilmProject,
  after: FilmProject,
  ranges: number[][],
  locks: number[],
) {
  const changed: [number, number][] = []
  let until = 0
  for (const range of ranges) {
    const end = range[1]!
    for (let f = Math.max(until, range[0]!); f < end; f++) {
      if (projected(before, f) === projected(after, f)) continue
      if (locks.includes(f)) throw Error('Protected frame ' + f)
      const last = changed.at(-1)
      if (last && last[1] === f) last[1]++
      else changed.push([f, f + 1])
    }
    until = Math.max(until, end)
  }
  return changed
}
