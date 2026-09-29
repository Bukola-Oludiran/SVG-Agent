import { compileMotion, restValue, sampleTrack } from './core'
import type { MotionSpec, Property, PropertyTrack } from './types'

// Animation-principle checks computed from the compiled motion itself (no browser). They flag common
// mechanical failures; none of them is an artistic verdict, so the capture helper reports them as
// warnings and never fails a capture on them.

/** Exaggeration: scale every authored displacement from rest by `factor` (push it, then pull back). */
export function scaleMotion(spec: MotionSpec, factor: number): MotionSpec {
  if (!Number.isFinite(factor) || factor <= 0)
    throw new Error('Exaggeration factor must be a positive number')
  const around = (property: Property, value: number) => {
    if (property === 'visible') return value
    const rest = restValue(property)
    const scaled = rest + (value - rest) * factor
    return property === 'opacity' ? Math.min(1, Math.max(0, scaled)) : scaled
  }
  return {
    ...spec,
    presets: spec.presets.map((p) => {
      // Follow scales through its sources; blink and fade are not displacement amplitudes.
      if (p.amount === undefined || ['follow', 'blink', 'fade'].includes(p.verb))
        return { ...p }
      const amount = p.amount * factor
      return { ...p, amount: p.verb === 'squash' ? Math.max(-0.9, amount) : amount }
    }),
    tracks: spec.tracks.map((t) => ({
      ...t,
      keys: t.keys.map((k) => ({ ...k, value: around(t.property, k.value) })),
    })),
    sequences: spec.sequences.map((s) => ({
      ...s,
      steps: s.steps.map((step) => ({
        ...step,
        values: Object.fromEntries(
          Object.entries(step.values).map(([p, v]) => [p, around(p as Property, v)]),
        ),
      })),
    })),
  }
}

export interface VolumeFinding {
  target: string
  /** 'preserved': both axes, area held; 'single-axis': one axis scales so the area changes. */
  kind: 'preserved' | 'single-axis' | 'both-axes'
  maxAreaChange: number
}
export interface TwinFinding {
  property: Property
  targets: [string, string]
  amplitude: number
}
export interface PrinciplesReport {
  sampleRate: number
  steps: number
  volume: VolumeFinding[]
  twinning: TwinFinding[]
  warnings: string[]
}

const SAMPLE_RATE = 30
const DISPLACEMENT: Property[] = ['x', 'y', 'rotation', 'angle']

/** Sampled report over [0, duration]. Twins are channels on different parts that move identically. */
export function analyzePrinciples(
  spec: MotionSpec,
  duration = spec.previewDuration,
): PrinciplesReport {
  const compiled = compileMotion(spec)
  const count = Math.max(2, Math.ceil(duration * SAMPLE_RATE))
  const times = Array.from({ length: count + 1 }, (_, i) => (duration * i) / count)
  const scale = new Map<string, { x?: number[]; y?: number[] }>()
  for (const time of times)
    for (const s of compiled.sample(time)) {
      if (s.property !== 'scaleX' && s.property !== 'scaleY') continue
      const entry = scale.get(s.target) ?? {}
      const axis = s.property === 'scaleX' ? 'x' : 'y'
      ;(entry[axis] ??= []).push(s.value)
      scale.set(s.target, entry)
    }
  const volume: VolumeFinding[] = []
  const preserved = new Set(
    compiled.tracks.filter((t) => t.preserveVolume).map((t) => t.target),
  )
  for (const [target, { x, y }] of scale) {
    // A blink is a deliberate closing, not a volume question.
    if (spec.presets.some((p) => p.verb === 'blink' && p.target === target)) continue
    const n = Math.max(x?.length ?? 0, y?.length ?? 0)
    let maxAreaChange = 0
    for (let i = 0; i < n; i++)
      maxAreaChange = Math.max(
        maxAreaChange,
        Math.abs((x?.[i] ?? 1) * (y?.[i] ?? 1) - 1),
      )
    if (maxAreaChange < 0.005 && !preserved.has(target)) continue
    volume.push({
      target,
      kind: preserved.has(target) ? 'preserved' : x && y ? 'both-axes' : 'single-axis',
      maxAreaChange,
    })
  }
  const series = compiled.tracks
    .filter((t) => DISPLACEMENT.includes(t.property))
    .map((t) => ({
      track: t,
      values: times.map((time) => sampleTrack(t, time, spec.steps) ?? restValue(t.property)),
    }))
    .map((s) => ({
      ...s,
      amplitude: Math.max(...s.values) - Math.min(...s.values),
    }))
    .filter((s) => s.amplitude > 0.5)
  // Only a pivot on a named part or a fixed point is shared; box/joint pivots are per-part.
  const samePivot = (a: PropertyTrack, b: PropertyTrack) =>
    (a.pivot?.kind === 'point' ||
      (a.pivot?.kind === 'box' && a.pivot.target !== undefined)) &&
    JSON.stringify(a.pivot) === JSON.stringify(b.pivot)
  const twinning: TwinFinding[] = []
  for (let i = 0; i < series.length; i++)
    for (let j = i + 1; j < series.length; j++) {
      const a = series[i]!,
        b = series[j]!
      // Parts sharing one pivot (a hand and its tool) are one rigid chain, not twins.
      if (
        a.track.target === b.track.target ||
        a.track.property !== b.track.property ||
        samePivot(a.track, b.track)
      )
        continue
      const tolerance = 0.1 * Math.max(a.amplitude, b.amplitude)
      if (a.values.every((v, k) => Math.abs(v - b.values[k]!) <= tolerance))
        twinning.push({
          property: a.track.property,
          targets: [a.track.target, b.track.target],
          amplitude: Math.max(a.amplitude, b.amplitude),
        })
    }
  const warnings = [
    ...volume
      .filter((v) => v.kind !== 'preserved' && v.maxAreaChange > 0.03)
      .map(
        (v) =>
          `${v.target}: area changes ${(v.maxAreaChange * 100).toFixed(1)}% — fine for breathing or inflation; use squash/preserveVolume for squash & stretch`,
      ),
    ...twinning.map(
      (t) =>
        `${t.targets[0]} and ${t.targets[1]} move identically (${t.property}); offset timing or amount unless they are one rigid piece`,
    ),
  ]
  return { sampleRate: SAMPLE_RATE, steps: spec.steps ?? 0, volume, twinning, warnings }
}
