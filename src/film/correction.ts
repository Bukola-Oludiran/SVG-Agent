import { z } from 'zod'
import { FramePlan } from '../compile/preview'
import { evaluateFilm, parseFilm, targetIds, totalFrames, type FilmProject } from './core'
import { fingerprint, sequenceSchema } from './continuity/schema'
import { inspectSequence } from './continuity/inspect'
import { previewSequence } from './continuity/compile'
import { sampleParticles, particleSchema } from './particles'
import { revise } from './repair'
import { inside } from './visual-review'

const name = z.string().trim().min(1).max(128)
const index = z.number().int().nonnegative()
const range = z.tuple([index, index]).refine(([a, b]) => a < b, 'Empty correction interval')
const box = z.tuple([index, index, index.positive(), index.positive()])
const n = z.number().finite()
const point = z.tuple([n, n])
const marker = z.object({ id: name, point }).strict()
const detector = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('empty') }).strict(),
  z.object({ kind: z.literal('leak') }).strict(),
  z.object({ kind: z.literal('snow'), rule: name }).strict(),
  z.object({ kind: z.literal('jump'), point }).strict(),
  z.object({ kind: z.literal('contact'), point, other: marker }).strict(),
  z.object({ kind: z.literal('slide'), point, other: marker }).strict(),
  z.object({ kind: z.literal('shrink'), a: point, b: point, minimum: n.positive() }).strict(),
])
export const coverage = {
  empty:
    'Counts pixels contributed by the named drawing in the crop. A covered or off-screen drawing can look empty.',
  leak: 'Counts pixels changed when the named eye layer is removed. An unnamed duplicate is outside this check.',
  snow: 'Checks the named emitter, its visible samples and continuity recipe. Depth is relative to other particles.',
  jump: 'Measures consecutive screen-space positions of one landmark within the same shot. Camera motion counts.',
  contact: 'Measures the projected distance between declared contact points. It cannot infer pressure.',
  slide: 'Measures a highlight against its declared material anchor. Intentional reflections need a waiver.',
  shrink: 'Measures projected width between two local points. Foreshortening needs an approved minimum.',
}
const keyFix = z.object({ track: name, key: index, values: z.array(n).min(1).max(2) }).strict()
const target = z
  .object({
    id: name,
    shot: name,
    project: name,
    source: name,
    camera: z.string().regex(/^[0-9a-f]{64}$/),
    crop: box,
    range,
    guard: z.array(box).default([]),
    dependents: z.array(name).default([]),
    detector,
    limit: n.nonnegative(),
    fix: keyFix.optional(),
    effect: z.string().trim().min(1).max(500),
  })
  .strict()
export const correctionPlan = z
  .object({
    version: z.literal(1),
    film: name,
    sequence: sequenceSchema.optional(),
    targets: z.array(target).min(1).max(128),
    exceptions: z.array(z.object({ check: name, range, reason: name }).strict()).default([]),
    protectedIds: z.array(name).default([]),
  })
  .strict()
export type Plan = z.infer<typeof correctionPlan>
export type Target = Plan['targets'][number]
export type Box = Target['crop']
export type Row = { id: string; frame: number; value: number; image: string }
export type Pixels = { frame: number; changed: number; protected: number }
export type Driver = {
  scan: (film: FilmProject, plan: Plan, frames: number[], previous?: Row[]) => Promise<Row[]>
  compare: (before: FilmProject, after: FilmProject, t: Target, frames: number[]) => Promise<Pixels[]>
}
export function validatePlan(film: FilmProject, input: unknown) {
  const p = correctionPlan.parse(input)
  if (p.film !== film.id || new Set(p.targets.map((t) => t.id)).size !== p.targets.length)
    throw Error('Wrong film or duplicate check')
  if (p.sequence) inspectSequence(film, p.sequence)
  const ids = new Map(Object.entries(film.projects).map(([k, v]) => [k, targetIds(v)]))
  for (const id of p.protectedIds)
    if (!Array.from(ids.values()).some((pool) => pool.has(id))) throw Error('Unknown protected ID ' + id)
  for (const t of p.targets) {
    const s = film.shots.find((s) => s.id === t.shot)
    if (!s || s.project !== t.project || fingerprint(s.camera) !== t.camera)
      throw Error('Stale camera or shot on ' + t.id)
    const [start, end] = t.range
    if (end > totalFrames(film) || [start, end - 1].some((f) => evaluateFilm(film, f).shotId !== s.id))
      throw Error('Range crosses shot on ' + t.id)
    for (const [x, y, w, h] of [t.crop, ...t.guard])
      if (x + w > film.width || y + h > film.height) throw Error('Crop outside film')
    const d = t.detector
    if (d.kind === 'snow') {
      const r = p.sequence?.rules.find((r) => r.id === d.rule)
      if (
        t.fix ||
        r?.domain !== 'particles' ||
        r.policy !== 'continue' ||
        !r.shots.slice(1).includes(t.shot) ||
        t.dependents.some((shot) => !r.shots.includes(shot))
      )
        throw Error('Declare continuing weather')
      const source = r.source?.recipe ?? film.shots.find((s) => s.id === r.source?.shot)?.particles
      if (!source?.emitters.some((e) => e.id === t.source)) throw Error('Unknown source emitter')
    } else {
      const pool = ids.get(t.project)!
      for (const id of [t.source, ...t.dependents, ...('other' in d ? [d.other.id] : [])])
        if (!pool.has(id)) throw Error('Missing target ' + id)
      if (t.fix) {
        const tracks = film.projects[t.project]!.motion.tracks.filter((v) => v.id === t.fix!.track)
        if (tracks.length !== 1 || tracks[0]!.target !== t.source || !tracks[0]!.keys[t.fix.key])
          throw Error('Wrong correction track on ' + t.id)
      }
      if (d.kind === 'jump' && evaluateFilm(film, start).localFrame === 0)
        throw Error('Jump needs preceding shot-local frame')
    }
  }
  for (const e of p.exceptions) {
    const t = p.targets.find((t) => t.id === e.check)
    if (!t || e.range[0] < t.range[0] || e.range[1] > t.range[1]) throw Error('Exception exceeds check')
  }
  return p
}
export function observedSnow(film: FilmProject, t: Target, f: number) {
  const state = evaluateFilm(film, f),
    plan = film.shots[state.shotIndex]!.particles
  if (!plan) return 0
  const [x, y, w, h] = t.crop
  return sampleParticles(plan, film, state.camera, state.localFrame).particles.filter(
    (p) =>
      JSON.parse(p.id)[0] === t.source && p.opacity > 0 && p.x >= x && p.x < x + w && p.y >= y && p.y < y + h,
  ).length
}
export function findings(plan: Plan, rows: Row[]) {
  const faults: Row[] = [],
    waived: (Row & { reason: string })[] = []
  const byKey = new Map(rows.map((r) => [r.id + '@' + r.frame, r]))
  if (byKey.size !== rows.length) throw Error('Duplicate evidence')
  for (const t of plan.targets)
    for (let f = t.range[0]; f < t.range[1]; f++) {
      const row = byKey.get(t.id + '@' + f)
      if (!row || !Number.isFinite(row.value) || row.value < 0 || !row.image)
        throw Error('Incomplete evidence for ' + t.id + ' at ' + f)
      if (row.value <= t.limit) continue
      const waiver = plan.exceptions.find((e) => e.check === t.id && inside(f, e.range))
      if (waiver) waived.push({ ...row, reason: waiver.reason })
      else faults.push(row)
    }
  return { faults, waived }
}

const digest = z.string().regex(/^[a-f0-9]{64}$/)
const change = z
  .object({ project: name, track: name, key: index, field: z.literal('value'), before: n, after: n })
  .strict()
const atmosphere = z
  .object({ shot: name, before: particleSchema.nullable(), after: particleSchema.nullable() })
  .strict()
const step = z
  .object({
    check: name,
    revision: digest,
    result: digest,
    changes: z.array(change),
    weather: z.array(atmosphere),
  })
  .strict()
const recipeSchema = z
  .object({ version: z.literal(1), source: digest, result: digest, steps: z.array(step) })
  .strict()
type Step = z.infer<typeof step>
export function replayCorrections(input: unknown, recipe: unknown, undo = false) {
  let film = parseFilm(input)
  const r = recipeSchema.parse(recipe)
  if (fingerprint(film) !== (undo ? r.result : r.source)) throw Error('Stale correction source')
  for (const edit of undo ? [...r.steps].reverse() : r.steps) {
    if (fingerprint(film) !== (undo ? edit.result : edit.revision)) throw Error('Stale step')
    const next = revise(film, edit.changes, undo)
    for (const item of edit.weather) {
      const shot = next.shots.find((s) => s.id === item.shot)
      if (!shot || fingerprint(shot.particles ?? null) !== fingerprint(undo ? item.after : item.before))
        throw Error('Stale atmosphere')
      const plan = undo ? item.before : item.after
      if (plan) shot.particles = plan
      else delete shot.particles
    }
    film = parseFilm(next)
    if (fingerprint(film) !== (undo ? edit.revision : edit.result)) throw Error('Step hash mismatch')
  }
  if (fingerprint(film) !== (undo ? r.source : r.result)) throw Error('Correction result mismatch')
  return film
}
function propose(film: FilmProject, p: Plan, t: Target, attempt: number) {
  const changes: Step['changes'] = [],
    weather: Step['weather'] = []
  let copy: FilmProject
  if (t.detector.kind === 'snow') {
    copy = previewSequence(film, p.sequence, { operation: 'repair', rule: t.detector.rule }).film
    for (const [i, s] of film.shots.entries()) {
      const a = s.particles ?? null,
        b = copy.shots[i]!.particles ?? null
      if (fingerprint(a) === fingerprint(b)) continue
      if (s.id !== t.shot && !t.dependents.includes(s.id))
        throw Error('Undeclared weather dependency ' + s.id)
      weather.push({ shot: s.id, before: a, after: b })
    }
  } else {
    const { key, track, values } = t.fix!
    const before = film.projects[t.project]!.motion.tracks.find((v) => v.id === track)!.keys[key]!.value
    changes.push({ project: t.project, track, key, field: 'value', before, after: values[attempt]! })
    copy = revise(film, changes)
  }
  const edit: Step = { check: t.id, revision: fingerprint(film), result: fingerprint(copy), changes, weather }
  return { copy, edit }
}

export function scope(before: FilmProject, after: FilmProject, p: Plan, t: Target) {
  const a = new FramePlan(before),
    b = new FramePlan(after)
  const verify = new Set<number>(),
    reasons = new Set<string>()
  const add = (f: number) => {
    if (f >= 0 && f < totalFrames(before)) verify.add(f)
  }
  const include = (f: number) => {
    add(f - 1)
    add(f)
    add(f + 1)
  }
  if (fingerprint(before.audio ?? null) !== fingerprint(after.audio ?? null)) reasons.add('dialogue')
  const rule = t.detector.kind === 'snow' ? t.detector.rule : undefined
  const weather = rule !== undefined
  const allowed = new Set([t.source, ...t.dependents])
  for (let f = 0; f < totalFrames(before); f++) {
    const x = a.resolve(f, null),
      y = b.resolve(f, null)
    const shot = x.state.shotId
    if (fingerprint(x.state) !== fingerprint(y.state)) reasons.add('timing-or-camera')
    if (inside(f, t.range)) include(f)
    if (weather && p.sequence?.rules.find((r) => r.id === rule)?.shots.includes(shot)) add(f)
    const left = x.pose.samples,
      right = y.pose.samples
    if (left.length !== right.length) reasons.add('channel-count')
    left.forEach((v, i) => {
      if (JSON.stringify(v) === JSON.stringify(right[i])) return
      include(f)
      const affected = x.art?.affected([v.target]) ?? [v.target]
      if (
        weather ||
        !inside(f, t.range) ||
        !allowed.has(v.target) ||
        affected.some((id) => p.protectedIds.includes(id)) ||
        v.target !== right[i]?.target
      )
        reasons.add('outside-dependencies')
    })
    if (
      fingerprint(x.film.shots[x.state.shotIndex]!.particles ?? null) !==
      fingerprint(y.film.shots[y.state.shotIndex]!.particles ?? null)
    ) {
      include(f)
      if (!weather || (!inside(f, t.range) && !t.dependents.includes(shot))) reasons.add('outside-weather')
    }
  }
  if (p.sequence) {
    const previous = new Set(inspectSequence(before, p.sequence).findings.map((i) => fingerprint(i)))
    if (inspectSequence(after, p.sequence).findings.some((i) => !previous.has(fingerprint(i))))
      reasons.add('new-continuity-failure')
  }
  return { frames: [...verify].sort((a, b) => a - b), reasons: [...reasons] }
}

export async function correctFilm(input: unknown, config: unknown, driver: Driver) {
  let film = parseFilm(input)
  const plan = validatePlan(film, config),
    source = fingerprint(film)
  const frames = Array.from({ length: totalFrames(film) }, (_, i) => i)
  let rows = await driver.scan(film, plan, frames)
  const initial = findings(plan, rows)
  const continuityBefore = plan.sequence ? inspectSequence(film, plan.sequence).findings : []
  const steps: Step[] = [],
    attempts: {
      check: string
      attempt: number
      effect: string
      evidence: Row[]
      proposal?: Step
      frames: number[]
      pixels: Pixels[]
      reasons: string[]
      accepted: boolean
    }[] = []
  for (const t of plan.targets) {
    const before = findings(plan, rows)
    const evidence = before.faults.filter((r) => r.id === t.id)
    if (!evidence.length) continue
    const count = t.detector.kind === 'snow' ? 1 : (t.fix?.values.length ?? 0)
    for (let i = 0; i < Math.min(2, count); i++) {
      const log: (typeof attempts)[number] = {
        check: t.id,
        attempt: i + 1,
        effect: t.effect,
        evidence,
        frames: [],
        pixels: [],
        reasons: [],
        accepted: false,
      }
      attempts.push(log)
      let proposed
      try {
        proposed = propose(film, plan, t, i)
      } catch (error) {
        log.reasons.push(String(error))
        continue
      }
      const { edit, copy } = proposed
      log.proposal = edit
      const impact = scope(film, copy, plan, t)
      log.frames = impact.frames
      log.reasons.push(...impact.reasons)
      if (log.reasons.length) continue
      const updated = await driver.scan(copy, plan, impact.frames, rows)
      const after = findings(plan, updated)
      const old = new Map(before.faults.map((row) => [row.id + '@' + row.frame, row.value]))
      if (after.faults.some((r) => r.id === t.id)) log.reasons.push('unresolved')
      if (after.faults.some((r) => r.value > (old.get(r.id + '@' + r.frame) ?? -1) + 1e-6))
        log.reasons.push('new-or-worse')
      if (
        after.waived.length !== before.waived.length ||
        after.waived.some(
          (r) => !before.waived.some((v) => v.id === r.id && v.frame === r.frame && v.value === r.value),
        )
      )
        log.reasons.push('changed-intent')
      log.pixels = await driver.compare(film, copy, t, impact.frames)
      if (
        log.pixels.length !== impact.frames.length ||
        log.pixels.some(
          (v, j) =>
            v.frame !== impact.frames[j] ||
            ![v.changed, v.protected].every((x) => Number.isInteger(x) && x >= 0),
        )
      )
        throw Error('Incomplete pixel verification')
      if (log.pixels.some((v) => v.protected)) log.reasons.push('protected-pixels')
      if (!log.pixels.some((v) => v.changed)) log.reasons.push('no-visible-change')
      if (!log.reasons.length) {
        log.accepted = true
        steps.push(edit)
        rows = updated
        film = copy
        break
      }
    }
  }
  const result = fingerprint(film),
    recipe = { version: 1, source, result, steps }
  replayCorrections(film, recipe, true)
  const remaining = findings(plan, rows)
  return {
    film,
    recipe,
    report: {
      version: 1,
      plan: fingerprint(plan),
      coverage,
      initial,
      continuityBefore,
      continuityAfter: plan.sequence ? inspectSequence(film, plan.sequence).findings : [],
      attempts,
      remaining,
      needsReview: [...new Set(remaining.faults.map((r) => r.id))],
      rows,
    },
  }
}
