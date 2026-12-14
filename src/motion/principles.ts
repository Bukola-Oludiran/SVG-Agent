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
  projection?: {reason:string; inRange:boolean}
}
export interface TwinFinding {
  property: Property
  targets: [string, string]
  amplitude: number
}
/** A stretch where no authored acting channel changes. Ambient preset loops and follow-through don't count. */
export interface HoldFinding {
  start: number
  end: number
  position: 'opening' | 'middle' | 'ending'
}
export interface PrinciplesReport {
  sampleRate: number
  steps: number
  volume: VolumeFinding[]
  twinning: TwinFinding[]
  holds: HoldFinding[]
  warnings: string[]
}

const SAMPLE_RATE = 30
const DISPLACEMENT: Property[] = ['x', 'y', 'rotation', 'angle']
/** Longer than a deliberate pause before a payoff (0.3–0.75 s) reads as the clip waiting. */
export const HOLD_LIMIT = 1
/**
 * Smallest travel that reads as acting at normal speed: 2 px or 2° for displacement, 2% for a
 * factor. A 1° settle is real motion, but a viewer sees it as a freeze. Any visibility swap counts.
 */
const visibleTravel = (property: Property) =>
  property === 'visible' ? 0.5 : DISPLACEMENT.includes(property) ? 2 : 0.02

/**
 * Holds: maximal stretches where no keyed track or sequence changes. Presets (breathe, bob, blink…)
 * are ambient and follow is secondary motion, so neither keeps a clip from waiting.
 */
function findHolds(
  spec: MotionSpec,
  tracks: PropertyTrack[],
  times: number[],
): HoldFinding[] {
  const authored = new Set(spec.tracks.map((t) => t.id))
  const acting = tracks.filter(
    (t) =>
      authored.has(t.id) || spec.sequences.some((s) => t.id.startsWith(`${s.id}:`)),
  )
  // A pure idle loop (only presets) is a requested ambience, not a clip that stalls.
  if (!acting.length) return []
  const values = acting.map((t) =>
    times.map((time) => sampleTrack(t, time, spec.steps) ?? restValue(t.property)),
  )
  // Grow a window from each start while every channel's travel inside it stays below what reads.
  const holds: HoldFinding[] = [],
    last = times.length - 1
  for (let i = 0; i < last; ) {
    const lo = values.map((v) => v[i]!),
      hi = [...lo]
    let j = i
    while (j < last) {
      const ok = acting.every((t, k) => {
        const v = values[k]![j + 1]!
        return Math.max(hi[k]!, v) - Math.min(lo[k]!, v) < visibleTravel(t.property)
      })
      if (!ok) break
      j++
      values.forEach((v, k) => {
        lo[k] = Math.min(lo[k]!, v[j]!)
        hi[k] = Math.max(hi[k]!, v[j]!)
      })
    }
    if (times[j]! - times[i]! >= HOLD_LIMIT - 1e-9) {
      holds.push({
        start: times[i]!,
        end: times[j]!,
        position: i === 0 ? 'opening' : j === last ? 'ending' : 'middle',
      })
      i = j
    } else i++
  }
  return holds
}

const seconds = (t: number) => `${t.toFixed(2)}s`
function holdWarning(h: HoldFinding): string | undefined {
  const span = `${seconds(h.start)}–${seconds(h.end)}`
  if (h.position === 'opening')
    return `Nothing acts ${span} (opening hold): start on an action or give the wait its own beat; ambient loops don't count`
  if (h.position === 'middle')
    return `Nothing acts ${span}: a dead hold. A pause before a payoff reads best at 0.3–0.75s`
  // A final hold is often the button of a gag; only a very long one is worth a note.
  if (h.end - h.start > 2 * HOLD_LIMIT)
    return `Final hold ${span}: fine as a deliberate button, otherwise end sooner`
  return undefined
}

/** Sampled report over [0, duration]. Twins are channels on different parts that move identically. */
export function analyzePrinciples(
  spec: MotionSpec,
  duration = spec.previewDuration,
): PrinciplesReport {
  const compiled = compileMotion(spec)
  const count = Math.max(2, Math.ceil(duration * SAMPLE_RATE))
  const times = Array.from({ length: count + 1 }, (_, i) => (duration * i) / count)
  const limits: string[] = []
  for (const track of compiled.tracks) {
    const bound = track.angleLimit
    if (
      bound !== undefined &&
      (track.keys.some((k) => Math.abs(k.value) > bound + 1e-7) ||
        times.some(
          (t) =>
            Math.abs(sampleTrack(track, t, spec.steps) ?? 0) > bound + 1e-7,
        ))
    )
      limits.push(
        track.target + ' exceeds the ' + bound + ' degree angle limit',
      )
  }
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
    const axes = compiled.tracks.filter(
      (t) =>
        t.target === target &&
        (t.property === 'scaleX' || t.property === 'scaleY'),
    )
    // A label on one axis must never excuse an unrelated scale animation.
    const axis = axes.length === 1 ? axes[0] : undefined
    const mark = axis?.projection
    const values = x ?? y ?? []
    const projection =
      mark && axis
        ? {
            reason: mark.reason,
            inRange: [...values, ...axis.keys.map((k) => k.value)].every(
              (v) => v >= mark.min - 1e-7 && v <= mark.max + 1e-7,
            ),
          }
        : undefined
    if (projection && !projection.inRange)
      limits.push(
        target +
          ' outside the declared ' +
          projection.reason +
          ' projection range',
      )
    if (maxAreaChange < 0.005 && !preserved.has(target) && !projection) continue
    volume.push({
      ...(projection?{projection}:{}),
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
  const holds = findHolds(spec, compiled.tracks, times)
  const warnings = [
    ...limits,
    ...holds.map(holdWarning).filter((w): w is string => w !== undefined),
    ...volume
      .filter((v) => !v.projection && v.kind !== 'preserved' && v.maxAreaChange > 0.03)
      .map(
        (v) =>
          `${v.target}: area changes ${(v.maxAreaChange * 100).toFixed(1)}% — fine for breathing or inflation; use squash/preserveVolume for squash & stretch`,
      ),
    ...twinning.map(
      (t) =>
        `${t.targets[0]} and ${t.targets[1]} move identically (${t.property}); offset timing or amount unless they are one rigid piece`,
    ),
  ]
  return { sampleRate: SAMPLE_RATE, steps: spec.steps ?? 0, volume, twinning, holds, warnings }
}
