import { z } from 'zod'
import type { ActingBeat, ActingSheet } from './performance'
import type { Keyframe } from '../motion/types'
import { sampleKeys } from '../motion/core'

const unit = z.number().finite().min(0).max(1)
const target = z.string().trim().min(1).max(100)
const travel = z.number().finite().positive().max(8192)
export const lidRig = z
  .object({
    upper: target,
    lower: target,
    upperTravel: travel,
    lowerTravel: travel,
  })
  .strict()
const adjustment = z
  .object({ upper: unit.optional(), lower: unit.optional() })
  .strict()
export const lidOverride = z
  .object({ left: adjustment.optional(), right: adjustment.optional() })
  .strict()
export const blinkEvent = z
  .object({
    frame: z.number().int().min(0).max(1000000),
    eye: z.enum(['both', 'left', 'right']).default('both'),
    closeFrames: z.number().int().positive().max(120).default(2),
    holdFrames: z.number().int().positive().max(120).default(1),
    openFrames: z.number().int().positive().max(120).default(3),
  })
  .strict()

// Left and right are screen sides on the authored front view. Both panels
// meet at the same seam. Neither has authority over the eye or its pupil.
export const eyePoses = {
  neutral: { upper: 0.05, lower: 0 },
  alert: { upper: 0, lower: 0 },
  doubt: { upper: 0.47, lower: 0.12 },
  joy: { upper: 0.04, lower: 0.56 },
  alarm: { upper: 0, lower: 0 },
  sleepy: { upper: 1, lower: 1 },
  tired: { upper: 0.63, lower: 0.06 },
  sad: { upper: 0.34, lower: 0.22 },
} as const
// Portraits can use the same timing functions without a body or shot rig.
type EyeBeat = Pick<
  ActingBeat,
  'frame' | 'transition' | 'expression' | 'override'
> & { recognition?: boolean }
export type EyeTimeline = Pick<
  ActingSheet,
  'compiler' | 'protect' | 'blocking' | 'blinks'
> & { beats: EyeBeat[] }
export function eyePose(b: EyeBeat, side: 'left' | 'right') {
  const fallback = eyePoses[b.expression]
  const custom = b.override?.eyes?.[side]
  return {
    upper: custom?.upper ?? fallback.upper,
    lower: custom?.lower ?? fallback.lower,
  }
}

export function blinkPlan(sheet: EyeTimeline, length: number) {
  const legacy = sheet.compiler === 1
  const events = sheet.blinks
    .map((raw) => {
      if (legacy && typeof raw !== 'number')
        throw Error('Independent blink timing requires compiler 2')
      const b =
        typeof raw === 'number'
          ? blinkEvent.parse({ frame: raw, openFrames: legacy ? 2 : 3 })
          : raw
      const start = b.frame - b.closeFrames,
        last = b.frame + b.holdFrames - 1,
        end = last + b.openFrames
      if (start < 0 || end >= length) throw Error('Blink outside take')
      const suppressed = sheet.beats.some(
        (beat) =>
          beat.recognition &&
          start <= beat.frame + sheet.protect &&
          end >= beat.frame - sheet.protect,
      )
      return { ...b, start, last, end, suppressed }
    })
    .sort((a, b) => a.start - b.start)
  const active = events.filter((e) => !e.suppressed)
  for (const side of ['left', 'right']) {
    let end = -1
    for (const e of active) {
      if (e.eye !== 'both' && e.eye !== side) continue
      if (e.start <= end) throw Error('Overlapping blinks on ' + side + ' eye')
      end = e.end
    }
  }
  return {
    events,
    active,
    blinks: active.map((e) => e.frame),
    suppressed: events.filter((e) => e.suppressed).map((e) => e.frame),
  }
}

// Combine closure with the instantaneous expression. Sample the expression
// during the event, including when it changes underneath a closed eyelid.
export function closureKeys(
  sheet: EyeTimeline,
  events: ReturnType<typeof blinkPlan>['active'],
  eye: 0 | 1,
  panel: 'upper' | 'lower',
): Keyframe[] {
  const side = eye === 0 ? 'left' : 'right'
  const base: Keyframe[] = []
  for (const beat of sheet.beats) {
    const last = base.at(-1),
      time = beat.frame
    if (last && !sheet.blocking && beat.transition) {
      const from = Math.max(last.time, time - beat.transition)
      if (from > last.time)
        base.push({ time: from, value: last.value, ease: 'hold' })
      base.at(-1)!.ease = 'sine.inOut'
    }
    base.push({ time, value: eyePose(beat, side)[panel], ease: 'hold' })
  }
  const relevant = events.filter((b) => b.eye === 'both' || b.eye === side)
  // Split only intervals touched by a blink. Preserve all unaffected curves.
  const frames = new Set(base.map((k) => k.time))
  for (let i = 1; i < base.length; i++) {
    const a = base[i - 1]!,
      b = base[i]!
    if (
      a.ease !== 'hold' &&
      a.value !== b.value &&
      relevant.some((e) => e.start < b.time && e.end > a.time)
    ) {
      for (let f = a.time; f < b.time; f++) frames.add(f)
    }
  }
  for (const b of relevant) for (let f = b.start; f <= b.end; f++) frames.add(f)
  const times = [...frames].sort((a, b) => a - b)
  let eventIndex = 0,
    segment = 0
  return times.map((time, i) => {
    while (relevant[eventIndex] && relevant[eventIndex]!.end < time)
      eventIndex++
    while (base[segment + 1] && base[segment + 1]!.time <= time) segment++
    const key = base[segment]!,
      next = base[segment + 1]
    const value = next ? sampleKeys([key, next], time) : key.value
    const b = relevant[eventIndex]
    let amount = 0
    if (b && time >= b.start) {
      if (time < b.frame) amount = (time - b.start) / b.closeFrames
      else if (time <= b.last) amount = 1
      else
        amount = (1 + Math.cos((Math.PI * (time - b.last)) / b.openFrames)) / 2
    }
    const fullInterval = key.time === time && next?.time === times[i + 1]
    const ease =
      b && time >= b.start && time < b.end
        ? 'linear'
        : fullInterval
          ? key.ease
          : key.ease === 'hold'
            ? 'hold'
            : 'linear'
    return { time, value: value + (1 - value) * amount, ease }
  })
}

// Compiler 2 translates panels. Compiler 3 consumes the same normalized curves.
export function panelKeys(
  sheet: ActingSheet,
  events: ReturnType<typeof blinkPlan>['active'],
  eye: 0 | 1,
  panel: 'upper' | 'lower',
): Keyframe[] {
  const rig = sheet.profile.controls.eyelids![eye]
  const travel = panel === 'upper' ? -rig.upperTravel : rig.lowerTravel
  return closureKeys(sheet, events, eye, panel).map((k) => ({
    ...k,
    value: k.value * travel,
  }))
}
