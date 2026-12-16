import { FramePlan } from '../../src/compile/preview'
import { sampleParticles } from '../../src/film/particles'
import { fingerprint } from '../../src/film/continuity/schema'
import { totalFrames, evaluateFilm } from '../../src/film/core'
import { mediaHash } from '../../src/film/audio'
import { type Retake, type Range } from '../../src/film/retake'

type Entry = { visual: string; audio: string }
export type Cache = Map<string, Entry>
export function schedule(t: Retake) {
  const width = totalFrames(t.film)
  const windows: Range[] = t.deps
    .filter((d) => !d.reuse)
    .map(({ old, next }) => [
      Math.max(0, Math.min(old[0], next[0]) - 2),
      Math.min(width, Math.max(old[1], next[1]) + 4),
    ])
  for (const d of t.deps.filter((d) => d.reuse))
    windows.push([Math.max(0, d.next[0] - 2), Math.min(width, d.next[0] + 4)])
  return windows
}
// Match by shot identity and local frame, including when the film clock moves.
export function rebuild(t: Retake, parent?: Cache) {
  const begin = performance.now(),
    windows = schedule(t),
    cache: Cache = new Map(),
    f = t.film
  const plan = new FramePlan(f),
    art = Object.fromEntries(
      Object.entries(f.projects).map(([k, p]) => [k, fingerprint(p.asset)]),
    )
  let built = 0
  for (let i = 0; i < totalFrames(f); i++) {
    const s = evaluateFilm(f, i),
      key = s.shotId + '/' + s.localFrame,
      old = parent?.get(key)
    if (old && !windows.some(([a, b]) => a <= i && i < b)) {
      cache.set(key, old)
      continue
    }
    const { pose } = plan.resolve(i, null),
      particles = f.shots[s.shotIndex]!.particles
    const visual = fingerprint([
      art[s.projectId],
      pose,
      s.visibility,
      particles ? sampleParticles(particles, f, s.camera, s.localFrame) : null,
    ])
    const audio = mediaHash(t.wav.subarray(44 + i * 8000, 44 + (i + 1) * 8000))
    cache.set(key, { visual, audio })
    built++
  }
  return { cache, windows, built, ms: performance.now() - begin }
}
export function verifyCache(t: Retake, before: Cache, fresh: Retake) {
  const warm = rebuild(t, before),
    full = rebuild(fresh),
    changes: string[] = [],
    audio: string[] = []
  for (const [k, v] of full.cache) {
    const a = before.get(k),
      b = warm.cache.get(k)
    if (v.visual !== b?.visual || v.audio !== b.audio)
      throw Error('Stale frame ' + k)
    if (v.visual !== a?.visual) changes.push(k)
    if (v.audio !== a?.audio) audio.push(k)
  }
  if (
    warm.cache.size !== full.cache.size ||
    fingerprint(t.captions) !== fingerprint(fresh.captions)
  )
    throw Error('Clock mismatch')
  return {
    rebuilt: warm.built,
    reused: full.built - warm.built,
    windows: warm.windows,
    incrementalMs: warm.ms,
    fullMs: full.ms,
    changes,
    audio,
    digest: fingerprint([...full.cache]),
  }
}
