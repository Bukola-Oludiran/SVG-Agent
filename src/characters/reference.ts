import { z } from 'zod'
import { inspectReach } from '../motion/ik'
import type { StudioProject } from '../motion/core'
import type { Point } from '../motion/spaces'
import { gripWeight, learnAction, mapAction } from './actions'

const role = z.string().trim().min(1).max(128)
const number = z.number().finite()
const confidence = number.min(0).max(1)
const span = number.min(1e-6).max(1e8)
const coord = number.min(-1e8).max(1e8)
const mark = z
  .object({ point: z.tuple([coord, coord]), confidence })
  .strict()
  .nullish()
const frame = number.int().nonnegative().max(2048)
const interval = z.object({ start: frame, end: frame }).strict()

export const referenceSchema = z
  .object({
    version: z.literal(1),
    id: role,
    source: z
      .object({
        label: role,
        method: z.enum(['manual', 'extracted', 'synthetic']),
      })
      .strict(),
    facing: z.enum(['right', 'left']),
    limb: role,
    hand: role,
    prop: role.optional(),
    fps: number.int().min(1).max(120),
    armSpan: span,
    samples: z
      .array(
        z
          .object({
            time: number.min(0).max(1e7),
            armSpan: span.optional(),
            shoulder: mark,
            wrist: mark,
            handle: mark,
          })
          .strict(),
      )
      .min(2)
      .max(20000),
  })
  .strict()
export const referenceOptions = z
  .object({
    minConfidence: confidence.default(0.6),
    smoothing: number.int().min(0).max(12).default(2),
    maxGapSeconds: number.positive().max(10).default(0.2),
    contactRadius: number.positive().max(0.25).default(0.02),
    minContactFrames: frame.min(2).default(3),
    grip: interval.optional(),
  })
  .strict()
export type MotionReference = z.infer<typeof referenceSchema>
type Mark = { point: Point; confidence: number }
type Interval = z.infer<typeof interval>

function runs(flags: boolean[]) {
  const result: Interval[] = []
  for (let start = 0; start < flags.length;) {
    if (!flags[start]) {
      start++
      continue
    }
    let end = start + 1
    while (flags[end]) end++
    result.push({ start, end })
    start = end
  }
  return result
}

// Resample on the destination clock. Gaps get provisional targets, never
// positive evidence of contact. Never smooth across a missing landmark.
function resample(
  samples: { frame: number; value: Mark | null }[],
  count: number,
  maxGap: number,
) {
  const good = samples.flatMap(({ frame, value }, index) =>
    value ? [{ frame, value, index }] : [],
  )
  if (!good.length) return
  let right = 0
  return Array.from({ length: count }, (_, f) => {
    while (right < good.length && good[right]!.frame < f - 1e-5) right++
    const b = good[right] ?? good.at(-1)!,
      a = good[right - 1] ?? b
    const exact = Math.abs(b.frame - f) < 1e-5
    const observed =
      exact ||
      (f >= a.frame &&
        f <= b.frame &&
        b.frame - a.frame <= maxGap + 1e-5 &&
        b.frame > a.frame &&
        b.index === a.index + 1)
    const t = exact
      ? 1
      : a === b
        ? 0
        : Math.min(1, Math.max(0, (f - a.frame) / (b.frame - a.frame)))
    const point: Point = [
      a.value.point[0] * (1 - t) + b.value.point[0] * t,
      a.value.point[1] * (1 - t) + b.value.point[1] * t,
    ]
    return {
      point,
      observed,
      confidence: exact
        ? b.value.confidence
        : Math.min(a.value.confidence, b.value.confidence),
    }
  })
}
type Track = NonNullable<ReturnType<typeof resample>>
function smooth(track: Track, radius: number) {
  return track.map(({ point, observed }, f): Point => {
    if (!observed || !radius) return point
    let x = 0,
      y = 0,
      sum = 0
    // A symmetric window keeps the first and last measurements of each
    // visible interval fixed. Interpolated frames join them continuously.
    for (let i = 0; i <= radius; i++) {
      if (!track[f - i]?.observed || !track[f + i]?.observed) break
      for (const k of i ? [f - i, f + i] : [f]) {
        const sample = track[k]!,
          w = sample.confidence * (radius + 1 - i)
        sum += w
        x += sample.point[0] * w
        y += sample.point[1] * w
      }
    }
    return sum ? [x / sum, y / sum] : point
  })
}

export function analyzeReference(input: unknown, settings: unknown = {}) {
  const take = referenceSchema.parse(input),
    options = referenceOptions.parse(settings)
  const { samples, fps } = take
  const start = samples[0]!.time
  const count = 1 + Math.round((samples.at(-1)!.time - start) * fps)
  if (count < 2 || count > 2048)
    throw Error('Use a clip spanning 2 to 2048 output frames')
  if (samples.some((s, i) => i > 0 && s.time <= samples[i - 1]!.time))
    throw Error('Timestamps must increase strictly')
  const reliable = (p: Mark | null | undefined): p is Mark =>
    !!p && p.confidence > 0 && p.confidence >= options.minConfidence
  const track = (key: 'wrist' | 'handle') =>
    resample(
      samples.map((s) => {
        const frame = (s.time - start) * fps,
          anchor = s.shoulder,
          target = s[key]
        if (!reliable(anchor) || !reliable(target))
          return { frame, value: null }
        const scale = s.armSpan ?? take.armSpan
        const point: Point = [
          ((take.facing === 'left' ? -1 : 1) *
            (target.point[0] - anchor.point[0])) /
            scale,
          (target.point[1] - anchor.point[1]) / scale,
        ]
        return {
          frame,
          value: {
            point,
            confidence: Math.min(target.confidence, anchor.confidence),
          },
        }
      }),
      count,
      options.maxGapSeconds * fps,
    )
  const wrist = track('wrist')
  if (!wrist || wrist.filter((p) => p.observed).length < 2)
    throw Error('Mark at least two reliable shoulder and wrist frames')
  const handle = take.prop ? track('handle') : undefined
  const points = smooth(wrist, options.smoothing)
  const candidates = runs(
    wrist.map((p, f) => {
      const h = handle?.[f]
      return (
        !!h?.observed &&
        p.observed &&
        Math.hypot(p.point[0] - h.point[0], p.point[1] - h.point[1]) <=
          options.contactRadius
      )
    }),
  ).filter((r) => r.end - r.start >= options.minContactFrames)
  const grip = options.grip
  if (grip && (!take.prop || grip.start >= grip.end || grip.end > count))
    throw Error('A grip requires a prop role and a valid frame interval')
  const review = {
    source: take.source,
    frames: count,
    fps,
    firstTimestamp: start,
    occlusions: runs(wrist.map((p) => !p.observed)),
    missingHandle: take.prop
      ? runs(wrist.map((_, f) => !handle?.[f]?.observed))
      : [],
    candidates,
    grip: grip ?? null,
    settings: options,
  }
  return { take, points, review }
}

export function importReference(
  project: StudioProject,
  profile: unknown,
  input: unknown,
  settings: unknown = {},
) {
  const { take, points, review } = analyzeReference(input, settings)
  const { grip } = review
  // Map the free trajectory first. At pickup, align it to the destination
  // handle and ease that offset in and out over a quarter second.
  const { action } = mapAction(project, profile, {
    version: 1,
    id: take.id,
    limb: take.limb,
    hand: take.hand,
    fps: take.fps,
    keys: points.map((offset, frame) => ({ frame, origin: 'root', offset })),
    grip: grip ? { ...grip, prop: take.prop } : undefined,
  })
  if (action.grip) {
    const { start, end, handle } = action.grip
    const [x, y] = action.keys[start]!.point
    for (const key of action.keys) {
      const w = gripWeight(key.frame, start, end, action.fps / 4)
      key.point = [
        key.point[0] + (handle[0] - x) * w,
        key.point[1] + (handle[1] - y) * w,
      ]
    }
  }
  const { report } = inspectReach(project, action)
  const recipe = learnAction(action, profile, take)
  return { action, recipe, review, report }
}
