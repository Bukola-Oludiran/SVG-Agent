import { z } from 'zod'
import type { Point } from '../motion/spaces'
import { totalFrames, type FilmProject } from './core'

const name = z.string().trim().min(1).max(140)
const frame = z.number().int().nonnegative()
const coord = z.number().finite()
const ref = z.object({ target: name, point: z.tuple([coord, coord]) }).strict()
const landmark = ref.extend({
  swaps: z.array(ref.extend({ frame })).default([]),
})
const pair = z
  .object({
    id: name,
    subject: landmark,
    support: landmark,
    tolerance: coord.min(0).max(8192),
    contacts: z.array(z.tuple([frame, frame])).min(1),
    breaks: z.array(frame).default([]),
  })
  .strict()
export const traceSchema = z
  .object({
    version: z.literal(1),
    start: frame,
    end: frame,
    pairs: z.array(pair).min(1).max(32),
  })
  .strict()
export type TracePlan = z.infer<typeof traceSchema>
export type TracePair = TracePlan['pairs'][number]
export type Reference = z.infer<typeof ref>
export type Matrix = [number, number, number, number, number, number]
export type Visibility =
  'visible' | 'overlap' | 'hidden' | 'occluded' | 'outside' | 'unknown'

export function parseTrace(input: unknown, film: FilmProject): TracePlan {
  const p = traceSchema.parse(input)
  if (p.start >= p.end || p.end > totalFrames(film))
    throw Error('Expected a nonempty film-frame range inside the film')
  if (new Set(p.pairs.map((v) => v.id)).size !== p.pairs.length)
    throw Error('Duplicate trace pair')
  for (const v of p.pairs) {
    let limit = p.start
    for (const [a, b] of v.contacts) {
      if (a < limit || b <= a || b > p.end)
        throw Error(
          'Contact windows must be ordered, disjoint and inside the trace: ' +
            v.id,
        )
      limit = b
    }
    for (const keys of [
      v.breaks,
      v.subject.swaps.map((k) => k.frame),
      v.support.swaps.map((k) => k.frame),
    ]) {
      if (keys.some((f, i) => f <= (keys[i - 1] ?? p.start) || f >= p.end))
        throw Error('Breaks and swaps must increase inside the range: ' + v.id)
    }
  }
  return p
}
export function referenceAt(
  spec: TracePair['subject'],
  frame: number,
): Reference {
  const { point, target } =
    spec.swaps.filter((s) => s.frame <= frame).at(-1) ?? spec
  return { point, target }
}
export interface Mark extends Reference {
  visibility: Visibility
  reason?: string
  screen?: Point
  document?: Point
  matrix?: Matrix
}
export type Observation = {
  subject: Mark
  support: Mark
  relative?: Point
  gap?: number
}
export type TraceFrame = {
  frame: number
  shot: string
  shotFrame: number
  project: string
  projectFrame: number
  camera: { x: number; y: number; scale: number }
  measurements: Observation[]
}
export interface TraceTake {
  label: string
  sourceHash: string
  frames: TraceFrame[]
  plan: TracePlan
}
export type Space = 'screen' | 'document' | 'relative'
export function coordinate(m: Observation, space: Space): Point | undefined {
  return space === 'relative' ? m.relative : m.subject[space]
}
export function place([a, b, c, d, e, f]: Matrix, [x, y]: Point): Point {
  return [a * x + c * y + e, b * x + d * y + f]
}
export function visible(m: Observation) {
  return [m.subject, m.support].every(
    (v) => v.visibility === 'visible' || v.visibility === 'overlap',
  )
}
export function classify(m: Observation, required: boolean, tolerance: number) {
  if (!required) return 'free'
  if (!visible(m) || m.gap === undefined || !Number.isFinite(m.gap))
    return 'unverified'
  return m.gap > tolerance ? 'miss' : 'contact'
}
export type Status = ReturnType<typeof classify>
export interface Segment {
  start: number
  end: number
  status: 'miss' | 'unverified'
  peak?: number
}
export interface Reading {
  frame: number
  state: Status
  gap?: number
  split: boolean
  steps: Partial<Record<Space, { distance: number; turn?: number }>>
}
export function analyzeTrace(
  take: TraceTake,
  index: number,
  start = take.plan.start,
  end = take.plan.end,
  tolerance = take.plan.pairs[index]?.tolerance ?? NaN,
) {
  const pair = take.plan.pairs[index]
  if (
    !pair ||
    !Number.isFinite(tolerance) ||
    tolerance < 0 ||
    !Number.isInteger(start) ||
    !Number.isInteger(end) ||
    start < take.plan.start ||
    end > take.plan.end ||
    start >= end
  )
    throw Error('Invalid trace selection')
  const cuts = new Set([
    ...pair.breaks,
    ...pair.subject.swaps.map((s) => s.frame),
    ...pair.support.swaps.map((s) => s.frame),
  ])
  const runs: Segment[] = [],
    samples: Reading[] = []
  let peak: number | undefined,
    peakFrame: number | undefined,
    checked = 0
  let previous: TraceFrame | undefined
  const last: Partial<Record<Space, Point>> = {}
  for (let f = start; f < end; f++) {
    const row = take.frames[f - take.plan.start],
      m = row?.measurements[index]
    if (!row || row.frame !== f || !m) throw Error('Missing trace row ' + f)
    const state = classify(
      m,
      pair.contacts.some(([a, b]) => a <= f && f < b),
      tolerance,
    )
    const prev = previous?.measurements[index]
    const split =
      !prev ||
      previous?.shot !== row.shot ||
      cuts.has(f) ||
      !visible(prev) ||
      !visible(m)
    const steps: Reading['steps'] = {}
    for (const key of ['screen', 'document', 'relative'] as const) {
      const before = prev && coordinate(prev, key),
        after = coordinate(m, key)
      if (!split && before && after) {
        const d: Point = [after[0] - before[0], after[1] - before[1]]
        const length = Math.hypot(...d),
          v = last[key]
        const turn =
          v && length > 0.001
            ? (Math.atan2(
                v[0] * d[1] - v[1] * d[0],
                v[0] * d[0] + v[1] * d[1],
              ) *
                180) /
              Math.PI
            : undefined
        steps[key] = { distance: length, turn }
        last[key] = length > 0.001 ? d : undefined
      } else last[key] = undefined
    }
    samples.push({ frame: f, state, gap: m.gap, split, steps })
    if (state === 'contact' || state === 'miss') {
      checked++
      if (m.gap !== undefined && (peak === undefined || m.gap > peak)) {
        peak = m.gap
        peakFrame = f
      }
    }
    if (state === 'miss' || state === 'unverified') {
      const run = runs.at(-1)
      const value = state === 'miss' ? m.gap : undefined
      if (
        run &&
        run.status === state &&
        run.end === f &&
        !cuts.has(f) &&
        previous?.shot === row.shot
      ) {
        run.end++
        if (value !== undefined) run.peak = Math.max(value, run.peak ?? 0)
      } else runs.push({ start: f, end: f + 1, status: state, peak: value })
    }
    previous = row
  }
  const longest = runs
    .filter((s) => s.status === 'miss')
    .sort((a, b) => b.end - b.start - (a.end - a.start))[0]
  return {
    id: pair.id,
    checked,
    peak,
    peakFrame,
    longest,
    runs,
    samples,
    ok: checked > 0 && runs.length === 0,
  }
}
