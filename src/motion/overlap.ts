import { z } from 'zod'
import {
  compileMotion,
  emptyMotion,
  sampleKeys,
  type Keyframe,
  type PropertyTrack,
} from './core'
import type { Point } from './spaces'

const frame = z.number().int().min(0).max(3600)
const id = z.string().regex(/^[a-zA-Z][\w-]{0,80}$/)
const part = z
  .object({
    id,
    driver: id,
    sign: z.union([z.literal(1), z.literal(-1)]),
    delay: frame,
    stop: frame,
    tip: z
      .array(z.tuple([frame, z.number().finite()]))
      .min(2)
      .max(3600)
      .optional(),
  })
  .strict()
export const overlapPlan = z
  .object({
    version: z.literal(1),
    frames: frame.min(2),
    fps: frame.min(1).max(120),
    preRoll: frame.max(240),
    release: frame,
    settle: frame,
    recovery: frame.min(1),
    frequency: z.number().min(0.2).max(12),
    damping: z.number().min(0.1).max(2),
    limit: z.number().positive().max(85),
    parts: z.array(part).min(1).max(48),
  })
  .strict()
  .superRefine((p, ctx) => {
    const error = (message: string) => ctx.addIssue({ code: 'custom', message })
    if (p.release >= p.settle || p.settle >= p.frames)
      error('Invalid release or settle boundary')
    if (new Set(p.parts.map((a) => a.id)).size !== p.parts.length)
      error('Duplicate overlap target')
    for (const a of p.parts) {
      if (a.stop <= p.release || a.stop + a.delay >= p.settle)
        error('Stop outside interval for ' + a.id)
      if (
        a.tip &&
        (a.tip[0]![0] !== p.release ||
          a.tip[0]![1] !== 0 ||
          a.tip.at(-1)![0] > p.settle ||
          a.tip.some(
            ([f, v], i) =>
              Math.abs(v) > p.limit || (i > 0 && f <= a.tip![i - 1]![0]),
          ))
      )
        error('Invalid tip keys for ' + a.id)
    }
  })
export type OverlapPlan = z.infer<typeof overlapPlan>
export type Run = {
  base: number[]
  tip: number[]
  stop: number
  lastTip: number
}
export const ramp = (n: number) =>
  0.5 - 0.5 * Math.cos(Math.PI * Math.max(0, Math.min(1, n)))
export const rotation = (
  target: string,
  values: number[],
  fps: number,
  start: number,
  point: Point,
): PropertyTrack => ({
  target,
  id: target + '-rotation',
  property: 'rotation',
  pivot: { kind: 'point', space: 'document', x: point[0], y: point[1] },
  keys: values.map((value, i) => ({
    time: (start + i) / fps,
    value,
    ease: 'linear',
  })),
})

// Driver time is relative to the shot, including negative pre-roll frames.
// Targets share the driver's clock until release. Ease into a delayed clock
// without going backwards, then stop at the requested source frame.
export function bakeOverlap(
  input: unknown,
  drivers: Map<string, (frame: number) => number>,
) {
  const p = overlapPlan.parse(input),
    { frames, fps, release, settle, preRoll } = p
  const byId = new Map(p.parts.map((a) => [a.id, a]))
  const signals = new Map(drivers),
    busy = new Set<string>()
  for (const a of p.parts)
    if (signals.has(a.id)) throw Error('Ambiguous driver ' + a.id)
  function signal(name: string): (n: number) => number {
    const known = signals.get(name)
    if (known) return known
    const a = byId.get(name)
    if (!a) throw Error('Missing driver ' + name)
    if (busy.has(name)) throw Error('Driver cycle at ' + name)
    busy.add(name)
    const parent = signal(a.driver)
    const span = Math.min(a.stop + a.delay - release, Math.max(1, 2 * a.delay))
    const fn = (f: number) => {
      const u = (f - release) / span
      const shift = span >= 2 * a.delay ? ramp(u) : Math.min(1, Math.max(0, u))
      return a.sign * parent(Math.min(a.stop, f - a.delay * shift))
    }
    signals.set(name, fn)
    busy.delete(name)
    return fn
  }
  const out = new Map<string, Run>()
  for (const a of p.parts) {
    const src = signal(a.id)
    const values = Array.from({ length: frames + preRoll }, (_, i) =>
      src(i - preRoll),
    )
    const base = values.slice(preRoll)
    const drive = rotation('base', values, fps, 0, [0, 0])
    const lag = compileMotion({
      ...emptyMotion(),
      previewDuration: values.length / fps,
      tracks: [drive],
      presets: [
        {
          id: 'overlap',
          target: 'tip',
          verb: 'follow',
          mode: 'drag',
          period: 1,
          source: [{ target: 'base', property: 'rotation' }],
          frequency: p.frequency,
          damping: p.damping,
        },
      ],
    }).tracks.find((t) => t.target === 'tip')!
    const manual: Keyframe[] | undefined = a.tip?.map(([time, value]) => ({
      time,
      value,
      ease: 'linear',
    }))
    const stop = a.stop + a.delay,
      end = Math.min(settle, stop + p.recovery)
    const tip = base.map((_, f) => {
      if (f <= release) return 0
      if (manual) return sampleKeys(manual, f)
      const response = sampleKeys(lag.keys, (f + preRoll) / fps)
      return (
        Math.max(-p.limit, Math.min(p.limit, response)) *
        ramp((f - release) / 8) *
        ramp((end - f) / Math.min(8, Math.max(1, end - stop)))
      )
    })
    let lastTip = 0
    for (let i = 1; i < frames; i++)
      if (Math.abs(tip[i]! - tip[i - 1]!) > 1e-6) lastTip = i
    out.set(a.id, { base, tip, stop, lastTip })
  }
  return out
}
