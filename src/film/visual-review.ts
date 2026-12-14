import { z } from 'zod'
import type { FilmProject } from './core'
import { compileMotion } from '../motion/core'
import { shotMotion } from './core'
import { sequenceSchema } from './continuity/schema'
import { transitionSchema, compileTransitions } from './transitions/plan'

const name = z.string().trim().min(1).max(128)
const frame = z.number().int().nonnegative()
const range = z
  .tuple([frame, frame])
  .refine(([a, b]) => a < b, 'Empty review interval')
const severity = z.enum(['minor', 'major', 'critical'])
export const visualBase = z
  .object({
    version: z.literal(1),
    compiler: z.literal('visual-1'),
    film: name,
    transitions: transitionSchema.optional(),
    sequence: sequenceSchema.optional(),
    checks: z
      .array(
        z
          .object({
            id: name,
            kind: z.enum([
              'visible',
              'hidden',
              'weather',
              'exposure',
              'contrast',
              'jump',
            ]),
            target: name,
            shot: name.optional(),
            range,
            severity,
            threshold: z.number().finite().positive().optional(),
          })
          .strict(),
      )
      .max(128),
    intent: z
      .array(
        z
          .object({
            kind: z.enum([
              'blackout',
              'camera',
              'geography',
              'palette',
              'transition',
            ]),
            range,
            reason: name,
            checks: z.array(name).min(1),
          })
          .strict(),
      )
      .default([]),
    prompts: z
      .array(
        z
          .object({
            target: name,
            range,
            question: z.string().trim().min(1).max(500),
          })
          .strict(),
      )
      .default([]),
    extraFrames: z.array(frame).max(512).default([]),
    extremes: z
      .array(z.object({ shot: name, target: name, property: name }).strict())
      .max(64)
      .default([]),
    regions: z
      .array(z.tuple([frame, frame, frame.positive(), frame.positive()]))
      .max(64)
      .default([]),
    lockedFrames: z.array(frame).max(7200).default([]),
    repair: z
      .discriminatedUnion('route', [
        z
          .object({ route: z.literal('weather'), rule: name, check: name })
          .strict(),
        z.object({ route: z.literal('mechanical'), check: name }).strict(),
      ])
      .optional(),
  })
  .strict()
export type VisualPlan = z.infer<typeof visualBase>
type Check = VisualPlan['checks'][number]
export type Reading = {
  frame: number
  rule: string
  support: number
  changed: number
  delta: number
  luma: number
  image: string
  isolated?: string
  without?: string
}
export type VisualFinding = {
  category: 'measured' | 'suspicion' | 'creative'
  rule: string
  target: string
  range: [number, number]
  frame: number
  image: string
  confidence: 'high' | 'medium' | 'unassessed'
  severity: 'minor' | 'major' | 'critical' | 'unassessed'
  suggestion: string
  value?: number
  threshold?: number
}
export const limits = {
  visible: 0.08,
  hidden: 0.01,
  weather: 0.002,
  exposure: 6,
  contrast: 24,
  jump: 75,
}
const suggestions = {
  visible:
    'Inspect the isolated shape and clear the occluder or revise the blocking.',
  hidden: 'Check the reveal key and the foreground mask.',
  weather: 'Check the continuous particle source and its clock at this cut.',
  exposure: 'Check the lighting and blackout interval.',
  contrast: 'Review foreground contrast against the surrounding artwork.',
  jump: 'Check for an unintended flash or a missing transition declaration.',
}
export const inside = (f: number, r: [number, number]) => f >= r[0] && f < r[1]
export function scheduleReview(film: FilmProject, p: VisualPlan) {
  if (film.id !== p.film) throw Error('Wrong review film')
  const program = p.transitions
    ? compileTransitions(film, p.transitions)
    : undefined
  let clock = 0
  const starts = film.shots.map((s, i) => {
    const start = program?.starts[i] ?? clock
    clock = start + s.durationFrames
    return start
  })
  const cuts = starts
    .slice(1)
    .map(
      (start, i) =>
        program?.windows.find((w) => w.index === i + 1)?.cut ?? start,
    )
  const length = program?.length ?? clock
  const names = new Set(p.checks.map((c) => c.id))
  if (names.size !== p.checks.length) throw Error('Duplicate visual rule')
  for (const exemption of p.intent)
    for (const id of exemption.checks) {
      const c = p.checks.find((c) => c.id === id)
      if (
        !c ||
        (exemption.kind !== 'blackout' &&
          c.kind !== 'jump' &&
          exemption.kind !== 'transition')
      )
        throw Error('Invalid intent for ' + id)
    }
  for (const entry of [...p.intent, ...p.checks, ...p.prompts])
    if (entry.range[1] > length) throw Error('Range exceeds film')
  for (const c of p.checks) {
    if (c.shot && !film.shots.some((s) => s.id === c.shot))
      throw Error('Unknown shot ' + c.shot)
    if (c.kind === 'jump' && c.range[0] === 0)
      throw Error('A jump needs a previous frame')
  }
  for (const [x, y, w, h] of p.regions)
    if (x + w > film.width || y + h > film.height)
      throw Error('Protection outside film')
  for (const f of [
    ...p.extraFrames,
    ...p.lockedFrames,
    ...(p.sequence?.lockedFrames ?? []),
  ])
    if (f >= length) throw Error('Frame exceeds film')
  const samples = new Set<number>([
    0,
    length - 1,
    ...p.extraFrames,
    ...p.lockedFrames,
    ...(p.sequence?.lockedFrames ?? []),
  ])
  const add = (f: number) => {
    if (f >= 0 && f < length) samples.add(f)
  }
  const strip = (f: number) => {
    for (let i = -2; i <= 2; i++) add(f + i)
  }
  for (const cut of cuts) strip(cut)
  for (const w of program?.windows ?? []) {
    strip(w.start)
    strip(w.end - 1)
  }
  let count = 0
  for (const c of p.checks) {
    const [a, b] = c.range
    count += b - a
    if (count > 20000) throw Error('Split the review into shorter intervals')
    for (let i = a - 1; i <= b; i++) add(i)
  }
  for (const q of p.prompts) {
    strip(q.range[0])
    strip(Math.floor((q.range[0] + q.range[1] - 1) / 2))
    strip(q.range[1] - 1)
  }
  const extrema = p.extremes.map((e) => {
    const i = film.shots.findIndex((s) => s.id === e.shot),
      s = film.shots[i]
    if (!s || s.durationFrames > 7200)
      throw Error('Unknown or long action ' + e.shot)
    const motion = compileMotion(
      shotMotion(film.projects[s.project]!.motion, s, film.fps),
    )
    let min = Infinity,
      max = -Infinity,
      low = 0,
      high = 0
    for (let j = 0; j < s.durationFrames; j++) {
      const v = motion
        .sample((s.motionStartFrame + j) / film.fps)
        .find((k) => k.target === e.target && k.property === e.property)?.value
      if (v === undefined || !Number.isFinite(v))
        throw Error('Missing action channel ' + e.target)
      if (v < min) {
        min = v
        low = starts[i]! + j
      }
      if (v > max) {
        max = v
        high = starts[i]! + j
      }
    }
    strip(low)
    strip(high)
    return { ...e, low, high, min, max }
  })
  if (samples.size > 7200) throw Error('Split long reviews')
  return {
    length,
    cuts,
    starts,
    extrema,
    frames: [...samples].sort((a, b) => a - b),
  }
}
export function readingValue(c: Check, m: Reading) {
  switch (c.kind) {
    case 'visible':
    case 'hidden':
      return m.changed / Math.max(1, m.support)
    case 'weather':
      return m.changed / Math.max(1, m.support)
    case 'exposure':
      return m.luma
    case 'contrast':
    case 'jump':
      return m.delta
  }
}
export function classify(
  p: VisualPlan,
  readings: Reading[],
  images: Record<number, string>,
) {
  const findings: VisualFinding[] = [],
    waived: { rule: string; frame: number; reason: string }[] = []
  for (const c of p.checks) {
    const rows = readings
      .filter((m) => m.rule === c.id)
      .sort((a, b) => a.frame - b.frame)
    const [a, b] = c.range
    if (rows.length !== b - a || rows.some((m, i) => m.frame !== a + i))
      throw Error('Incomplete evidence for ' + c.id)
    let active: VisualFinding | undefined
    const threshold = c.threshold ?? limits[c.kind],
      upper = c.kind === 'hidden' || c.kind === 'jump'
    for (const m of rows) {
      const value = readingValue(c, m)
      if (!Number.isFinite(value) || !m.image)
        throw Error('Invalid measurement')
      if (upper ? value <= threshold : value >= threshold) continue
      const exception = p.intent.find(
        (x) => x.checks.includes(c.id) && inside(m.frame, x.range),
      )
      if (exception) {
        waived.push({ rule: c.id, frame: m.frame, reason: exception.reason })
        continue
      }
      const suspicion = c.kind === 'contrast' || c.kind === 'jump'
      if (!active || active.range[1] !== m.frame) {
        active = {
          category: suspicion ? 'suspicion' : 'measured',
          rule: c.id,
          target: c.target,
          range: [m.frame, m.frame + 1],
          frame: m.frame,
          image: m.image,
          confidence: suspicion ? 'medium' : 'high',
          severity: c.severity,
          suggestion: suggestions[c.kind],
          value,
          threshold,
        }
        findings.push(active)
      } else {
        active.range[1]++
        if (upper ? value > active.value! : value < active.value!)
          Object.assign(active, { frame: m.frame, image: m.image, value })
      }
    }
  }
  for (const q of p.prompts)
    findings.push({
      category: 'creative',
      rule: 'director',
      target: q.target,
      range: q.range,
      frame: q.range[0],
      image: images[q.range[0]]!,
      confidence: 'unassessed',
      severity: 'unassessed',
      suggestion: q.question,
    })
  return { findings, waived }
}
export function regressionReasons(
  before: VisualFinding[],
  after: VisualFinding[],
  rule: string,
) {
  const reasons = new Set<string>()
  const faults = (a: VisualFinding[]) =>
    a.filter((f) => f.category !== 'creative')
  if (!faults(before).some((f) => f.rule === rule && f.category === 'measured'))
    reasons.add('not-mechanical')
  for (const f of faults(after)) {
    if (f.rule === rule) reasons.add('unresolved')
    const prior = faults(before).find(
      (a) =>
        a.rule === f.rule &&
        a.target === f.target &&
        a.range[0] <= f.range[0] &&
        a.range[1] >= f.range[1],
    )
    if (!prior) reasons.add('new-failure')
    else if (
      f.threshold !== undefined &&
      Math.abs(f.value! - f.threshold) >
        Math.abs(prior.value! - prior.threshold!) + 1e-6
    )
      reasons.add('worse-measurement')
  }
  return [...reasons]
}
