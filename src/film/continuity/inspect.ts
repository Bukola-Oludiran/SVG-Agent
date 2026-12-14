import { inspectSvg } from '../../project/artwork'
import { compileMotion } from '../../motion/core'
import {
  cameraAt,
  shotMotion,
  targetIds,
  type FilmProject,
  type FilmShot,
} from '../core'
import { schedule, frameSample, pcm16 } from '../audio'
import { sampleParticles, type ParticlePlan } from '../particles'
import { resetScope, fingerprint, resolveSequence, type Rule } from './schema'
import { weatherPlans } from './weather'

export function weatherDifference(
  plan: ParticlePlan,
  actual: ParticlePlan | undefined,
  shot: FilmShot,
) {
  if (!actual) return 'missing layer'
  if (JSON.stringify(actual) === JSON.stringify(plan)) return
  if ((actual.frameOffset ?? 0) !== (plan.frameOffset ?? 0))
    return 'clock offset'
  if (JSON.stringify(actual.fadeOut) !== JSON.stringify(plan.fadeOut))
    return 'fade timing'
  // A longer open birth interval is equivalent if all generations in this shot
  // agree. Keep density, depth, slot order and seeds as part of the contract.
  const normalized = (p: ParticlePlan) => {
    const { frameOffset = 0, emitters, ...rest } = p
    return JSON.stringify([
      rest,
      frameOffset,
      emitters.map((e) => ({
        ...e,
        birth: [
          e.birth[0],
          Math.min(e.birth[1], frameOffset + shot.durationFrames),
          Math.min(e.lifetime, e.birth[1] - e.birth[0]),
        ],
      })),
    ])
  }
  if (normalized(actual) !== normalized(plan))
    return 'emitter or budget changed'
}
export type Finding = {
  rule: string
  domain: Rule['domain']
  entity: string | null
  cut: number
  shot: string
  outgoing: string
  range: [number, number]
  expected: unknown
  actual: unknown
  cause: string
  confidence: 'high' | 'review'
  proposal: string | null
}
export function inspectSequence(film: FilmProject, input: unknown) {
  const { sequence, starts, index } = resolveSequence(film, input)
  const findings: Finding[] = []
  const decisions: { rule: string; cut: number; reason: string }[] = []
  const art = new Map<string, ReturnType<typeof inspectSvg>>()
  const tracks = new Map<string, ReturnType<typeof compileMotion>>()
  const audio = film.audio
  const lengths = new Map<string, number>()
  const voices = audio ? schedule(film, audio).voices : []
  function target(s: FilmShot, entity: string) {
    return (
      sequence.bindings.find(
        (b) => b.project === s.project && b.entity === entity,
      )?.target ?? entity
    )
  }
  function state(r: Rule, i: number, local: number) {
    const s = film.shots[i]!,
      p = film.projects[s.project]!,
      perf = s.performance
    const id = target(s, r.entity ?? '')
    const hold = perf?.hold
    const frame = local + s.motionStartFrame
    const source =
      frame -
      (hold ? Math.max(0, Math.min(local - hold.frame, hold.frames)) : 0)
    switch (r.domain) {
      case 'lighting':
        if (!r.entity) return s.project
      // An explicit swatch is compared in source space, before camera transforms.
      case 'appearance': {
        const binding = sequence.bindings.find(
          (b) => b.project === s.project && b.entity === r.entity,
        )
        if (binding) {
          const targets = targetIds(p)
          if (
            !targets.has(id) ||
            (binding.anchor && !targets.has(binding.anchor))
          )
            return null
          // A named costume or material survives a change in the lighting pass.
          if (
            r.domain === 'appearance' &&
            (binding.material || binding.variant)
          )
            return binding.material ?? binding.variant!
          if (r.domain === 'lighting' && (binding.light || binding.palette))
            return binding.light && binding.palette
              ? JSON.stringify([binding.light, binding.palette])
              : (binding.light ?? binding.palette!)
        }
        if (p.asset.kind !== 'svg') return null
        try {
          if (!art.has(s.project))
            art.set(s.project, inspectSvg(p.asset.source))
        } catch {
          return null
        }
        const node = art.get(s.project)!.byId.get(id)
        const fill = node?.getAttribute('fill')
        return fill && /^#(?:[a-f0-9]{3}|[a-f0-9]{6})$/i.test(fill)
          ? fill
          : null
      }
      case 'particles':
        return s.particles ? 'present' : 'absent'
      case 'wind': {
        const e = s.particles?.emitters.find((e) => e.id === r.entity)
        return e ? JSON.stringify([e.wind, e.seed]) : null
      }
      case 'motion': {
        if (!tracks.has(s.id))
          tracks.set(s.id, compileMotion(shotMotion(p.motion, s, film.fps)))
        const sample = tracks
          .get(s.id)!
          .sample(frame / film.fps)
          .find((t) => t.target === id && t.property === r.property)
        return sample?.value ?? null
      }
      case 'ownership': {
        if (!targetIds(p).has(id)) return null
        const g = perf?.grip
        if (!g) return null
        if (g.prop !== id || source < g.start || source >= g.end) return 'free'
        return (
          sequence.bindings.find(
            (b) => b.project === s.project && b.target === g.hand,
          )?.entity ?? g.hand
        )
      }
      case 'facing':
        return perf?.facing ?? null
      case 'gaze':
        return (
          sequence.bindings.find(
            (b) => b.project === s.project && b.target === perf?.gaze,
          )?.entity ??
          perf?.gaze ??
          null
        )
      case 'audio': {
        const v = voices.find((v) => v.id === r.entity)
        if (!v || !audio) return null
        const at = frameSample(starts[i]! + local, audio.sampleRate, film.fps)
        const media = audio.media.find((m) => m.hash === v.hash)!
        // Use the resolved PCM length even for an untrimmed source.
        if (!lengths.has(v.hash))
          lengths.set(
            v.hash,
            pcm16(
              Uint8Array.from(atob(media.wav), (c) => c.charCodeAt(0)),
              audio.sampleRate,
            ).frames,
          )
        const end = Math.min(
          v.end,
          v.start + ((v.until ?? lengths.get(v.hash)!) - v.trim),
        )
        return !v.mute && v.gain > 0 && at >= v.start && at < end
          ? 'playing'
          : 'silent'
      }
    }
  }
  for (const r of sequence.rules) {
    const ids = r.shots.map(index)
    const weather = r.domain === 'particles' && r.policy === 'continue'
    let plans: ParticlePlan[] | undefined
    let error: string | undefined
    if (weather)
      try {
        plans = weatherPlans(film, r)
      } catch (e) {
        error = String(e)
      }
    for (let k = 1; k < ids.length; k++) {
      const i = ids[k]!,
        s = film.shots[i]!,
        prev = film.shots[i - 1]!,
        cut = starts[i]!
      const add = (
        cause: string,
        expected: unknown,
        actual: unknown,
        repair = false,
      ) => {
        findings.push({
          rule: r.id,
          domain: r.domain,
          entity: r.entity ?? null,
          cut,
          shot: s.id,
          outgoing: prev.id,
          range: [
            Math.max(cut - 6, starts[i - 1]!),
            Math.min(cut + 6, starts[i + 1]!),
          ],
          cause,
          expected,
          actual,
          confidence: actual === null && !repair ? 'review' : 'high',
          proposal: repair ? 'Recompile ' + r.id : null,
        })
      }
      if (r.policy === 'reset') {
        if (
          r.scope &&
          fingerprint(r.scope) !== fingerprint(resetScope(film, r, cut))
        )
          add('Reset expired after a source change', r.scope, null)
        else decisions.push({ rule: r.id, cut, reason: r.reason! })
        continue
      }
      if (weather) {
        if (!plans) {
          add(error!, 'pinned particle recipe', null)
          continue
        }
        const plan = plans[k]!
        const sourceIssue =
          k === 1 && weatherDifference(plans[0]!, prev.particles, prev)
        if (sourceIssue && r.source?.recipe) {
          add(
            'Stale particle source',
            fingerprint(plans[0]!),
            prev.particles ? fingerprint(prev.particles) : null,
          )
          continue
        }
        const diff = sourceIssue || weatherDifference(plan, s.particles, s)
        if (diff) {
          const summary = (p?: ParticlePlan) =>
            p
              ? {
                  clock: p.frameOffset ?? 0,
                  fade: p.fadeOut,
                  hash: fingerprint(p),
                  visible: sampleParticles(p, film, cameraAt(s, 0), 0).report
                    .visible,
                }
              : null
          add(diff, summary(plan), summary(s.particles), true)
        }
        continue
      }
      const left = state(r, i - 1, prev.durationFrames - 1),
        right = state(r, i, 0)
      if (left === null || right === null) {
        add('Missing binding or evidence', r.entity ?? r.domain, null)
        continue
      }
      if (
        r.domain === 'ownership' &&
        r.policy === 'change' &&
        r.from !== r.to &&
        left === right
      ) {
        add('Missing ownership transfer', [r.from, r.to], [left, right])
      } else if (r.policy === 'change') {
        if (String(left) !== r.from || String(right) !== r.to)
          add('Incorrect declared change', [r.from, r.to], [left, right])
        else decisions.push({ rule: r.id, cut, reason: r.reason! })
      } else if (r.domain === 'motion') {
        const expected =
          r.policy === 'continue' ? state(r, i - 1, prev.durationFrames) : left
        if (
          typeof expected !== 'number' ||
          typeof right !== 'number' ||
          Math.abs(expected - right) > (r.tolerance ?? 1e-5)
        )
          add('Motion discontinuity', expected, right)
        else if (r.policy === 'continue' && s.durationFrames > 1) {
          const next = state(r, i, 1),
            reference = state(r, i - 1, prev.durationFrames + 1)
          if (
            typeof next === 'number' &&
            typeof reference === 'number' &&
            (next - right) * (reference - expected) < 0 &&
            Math.abs(next - reference) > (r.tolerance ?? 1e-5)
          )
            add('Reversed world velocity', reference - expected, next - right)
        }
      } else if (
        r.policy === 'continue' &&
        r.domain === 'wind' &&
        left === right
      ) {
        const expected =
          (prev.particles!.frameOffset ?? 0) + prev.durationFrames
        if ((s.particles!.frameOffset ?? 0) !== expected)
          add('Wind clock reset', expected, s.particles!.frameOffset ?? 0)
      } else if (
        r.policy === 'continue' &&
        r.domain === 'audio' &&
        left === 'playing' &&
        right === 'playing'
      ) {
        for (let n = 1; n < Math.min(s.durationFrames, 6); n++)
          if (state(r, i, n) !== 'playing') {
            add('Audio tail ends early', 'playing', {
              frame: cut + n,
              state: 'silent',
            })
            break
          }
      } else if (
        left !== right ||
        (r.domain === 'audio' && r.policy === 'continue' && right !== 'playing')
      )
        add(
          'Unexpected ' + r.domain + ' change',
          r.domain === 'audio' && r.policy === 'continue' ? 'playing' : left,
          right,
        )
    }
  }
  const cuts = film.shots.slice(1).map((s, i) => {
    const rules = sequence.rules
      .filter((r) => r.shots.slice(1).includes(s.id))
      .map((r) => r.id)
    const prev = film.shots[i]!
    const suggestion =
      prev.particles &&
      !sequence.rules.some(
        (r) =>
          r.domain === 'particles' &&
          r.shots.includes(s.id) &&
          r.shots.includes(prev.id),
      )
        ? {
            domain: 'particles',
            source: prev.id,
            emitters: prev.particles.emitters.map((e) => e.id),
            incoming: s.particles ? 'check phase' : 'confirm reset',
          }
        : undefined
    return {
      outgoing: prev.id,
      suggestion,
      incoming: s.id,
      frame: starts[i + 1]!,
      rules,
      status: !rules.length
        ? 'unassessed'
        : findings.some((f) => f.shot === s.id)
          ? 'failed'
          : 'passed',
    }
  })
  return {
    filmId: film.id,
    findings,
    decisions,
    cuts,
    sequenceHash: fingerprint(sequence),
  }
}
