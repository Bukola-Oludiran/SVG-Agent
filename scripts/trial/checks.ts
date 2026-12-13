import assert from 'node:assert/strict'
import { compileMotion } from '../../src/motion/core'
import {
  parseFilm,
  evaluateFilm,
  shotMotion,
  totalFrames,
  type FilmProject,
} from '../../src/film/core'
import { inspectSvg } from '../../src/project/exchange'
import type { Brief } from './fixtures'

export function svgOf(film: FilmProject) {
  const asset = film.projects.main!.asset
  if (asset.kind !== 'svg') throw Error('Trial needs SVG')
  return asset.source
}

export function withArtwork(base: FilmProject, source: string) {
  const candidate = structuredClone(base),
    p = candidate.projects.main!
  if (p.asset.kind !== 'svg') throw Error('Expected SVG')
  p.asset.source = source
  p.source = { kind: 'svg', text: source }
  return parseFilm(candidate)
}

// This is a local template substitution. Do not write an unverified shape
// into a linked artwork master. Keep the grip and the rest of the rig intact.
export function substitute(brief: Brief) {
  const art = inspectSvg(svgOf(brief.base))
  const part = art.byId.get(brief.slot)
  if (part?.localName !== 'path')
    throw Error('Expected an existing product path')
  part.setAttribute('d', brief.replacement)
  return withArtwork(brief.base, art.serialize())
}

export function checkArtwork(
  brief: Brief,
  film: FilmProject,
  kind: 'paint' | 'product',
) {
  const { base } = brief
  const before = inspectSvg(svgOf(base)),
    after = inspectSvg(svgOf(film))
  const [target, key, value] =
    kind === 'paint'
      ? [brief.paint, 'fill', brief.fill]
      : [brief.slot, 'd', brief.replacement]
  const original = before.byId.get(target)!.getAttribute(key)!
  assert.ok(original && original !== value, 'Expected a visible change')
  const part = after.byId.get(target)!
  assert.equal(part.getAttribute(key), value, 'Wrong replacement')
  part.setAttribute(key, original)
  assert.ok(
    after.serialize() === before.serialize(),
    'Changed protected SVG content',
  )
  assert.equal(
    film.projects.main!.source.text,
    svgOf(film),
    'Stale source copy',
  )
  assert.ok(
    JSON.stringify(withArtwork(film, svgOf(base))) === JSON.stringify(base),
    'Unexpected project or timing change',
  )
  return before.bindings.length
}

// Check the held channels against independently mapped source frames, including
// both sides of the cut. All other channels must stay on the original clock.
export function checkTiming(brief: Brief, result: FilmProject) {
  const { base, anchor } = brief
  const reset = structuredClone(result)
  const shot = reset.shots.find((s) => s.id === brief.shot)!
  assert.deepEqual(shot.performance!.hold, { frame: anchor, frames: 6 })
  delete shot.performance!.hold
  assert.ok(
    JSON.stringify(reset) === JSON.stringify(base),
    'Timing edit changed other project data',
  )
  const source = compileMotion(base.projects.main!.motion)
  const changed = result.shots.map((s) =>
    compileMotion(shotMotion(result.projects.main!.motion, s, result.fps)),
  )
  const selected = new Set(shot.performance!.tracks)
  const keys = new Set(
    source.tracks
      .filter((t) => selected.has(t.id))
      .map((t) => t.target + '.' + t.property),
  )
  let affectedFrames = 0,
    maxError = 0
  for (let frame = 0; frame < totalFrames(base); frame++) {
    const s = evaluateFilm(base, frame)
    const offset =
      s.shotId === brief.shot
        ? Math.max(0, Math.min(6, s.localFrame - anchor))
        : 0
    const original = source.sample(s.motionTime)
    const delayed = source.sample(Math.max(0, s.motionTime - offset / base.fps))
    const current = changed[s.shotIndex]!.sample(s.motionTime)
    assert.equal(current.length, original.length)
    let affected = false
    original.forEach((o, i) => {
      const expected = keys.has(o.target + '.' + o.property) ? delayed[i]! : o
      const got = current[i]!
      assert.equal(got.target, o.target)
      assert.equal(got.property, o.property)
      maxError = Math.max(maxError, Math.abs(got.value - expected.value))
      if (Math.abs(got.value - o.value) > 1e-5) affected = true
    })
    if (affected) affectedFrames++
  }
  assert.ok(
    maxError <= 1e-5 && affectedFrames > 0,
    'Incorrect or ineffective six-frame hold',
  )
  return { affectedFrames, maxError, frames: totalFrames(base) }
}

export type Result = {
  brief: string
  task: string
  ok: boolean
  ms: number
  error?: string
  evidence?: unknown
}
export function summarize(rows: Result[], ids: string[], tasks: string[]) {
  assert.equal(new Set(ids).size, ids.length)
  return Object.fromEntries(
    tasks.map((task) => {
      const attempts = rows.filter((r) => r.task === task)
      assert.ok(
        attempts.every((r) => ids.includes(r.brief)) &&
          new Set(attempts.map((r) => r.brief)).size === attempts.length,
        'Invalid or duplicate trial row',
      )
      const times = attempts.map((r) => r.ms).sort((a, b) => a - b)
      const mid = Math.floor(times.length / 2)
      return [
        task,
        {
          requested: ids.length,
          passed: attempts.filter((r) => r.ok).length,
          failed: attempts.filter((r) => !r.ok).length,
          skipped: ids.length - attempts.length,
          medianMs: times.length
            ? (times[mid]! + times[Math.floor((times.length - 1) / 2)]!) / 2
            : null,
        },
      ]
    }),
  )
}
