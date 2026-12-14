import type { FilmProject } from '../core'
import { particleSchema } from '../particles'
import { fingerprint, type Rule } from './schema'

// Derive each window from the original, not the previous compiled shot.
export function weatherPlans(film: FilmProject, rule: Rule) {
  const source = rule.source!
  const shots = rule.shots.map((id) => film.shots.find((s) => s.id === id)!)
  const original = source.recipe ?? shots[0]!.particles
  if (!original || !original.emitters.length)
    throw Error('Missing source recipe')
  if (source.hash && source.hash !== fingerprint(original))
    throw Error('Stale particle source')
  if (original.fadeOut) throw Error('Declare the end fade on the sequence')
  const total = shots.reduce((n, s) => n + s.durationFrames, 0)
  let offset = original.frameOffset ?? 0
  return shots.map((shot, i) => {
    const plan = structuredClone(original)
    if (offset) plan.frameOffset = offset
    for (const e of plan.emitters) {
      if (e.birth[1] - e.birth[0] < e.lifetime)
        throw Error('Short birth window requires explicit reauthoring')
      // Keep each window open through this shot while preserving the initial
      // generation width when trimming the first shot.
      e.birth[1] = Math.max(
        offset + shot.durationFrames,
        e.birth[0] + e.lifetime,
      )
    }
    if (rule.fade && i === shots.length - 1) {
      const n = rule.fade.durationFrames
      if (n > shot.durationFrames || n > total)
        throw Error('Fade exceeds final shot')
      plan.fadeOut = [shot.durationFrames - n, shot.durationFrames - 1]
    }
    offset += shot.durationFrames
    return particleSchema.parse(plan)
  })
}
