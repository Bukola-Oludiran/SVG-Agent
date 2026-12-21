import { z } from 'zod'
import {
  analyzeReference,
  referenceSchema,
} from '../../src/characters/reference'
import { gripWeight, recipeSchema } from '../../src/characters/actions'
import type { Point } from '../../src/motion/spaces'
import type { StudioProject } from '../../src/motion/core'

const frame = z.number().int().nonnegative()
export const clipSchema = z
  .object({
    kind: z.enum(['drink', 'wipe']),
    subject: frame.min(1).max(6),
    take: frame.max(9),
    hand: z.enum(['left_hand', 'right_hand']),
    sourceStart: frame,
    sourceEnd: frame,
    labels: z.array(frame).max(100),
    active: z.object({ start: frame, end: frame }).strict(),
    reference: referenceSchema,
  })
  .strict()
  .superRefine((c, ctx) => {
    const {
      reference: r,
      kind,
      subject,
      take,
      labels,
      active,
      sourceStart,
      sourceEnd,
    } = c
    const check = (ok: boolean, message: string) => {
      if (!ok) ctx.addIssue({ code: 'custom', message })
    }
    check(
      r.id === kind + '-s' + subject + '-t' + take &&
        r.source.method === 'extracted',
      'Invalid KIT clip identity',
    )
    check(
      r.facing === (c.hand === 'left_hand' ? 'left' : 'right') &&
        r.limb === 'arm.right' &&
        r.hand === 'grasp' &&
        r.prop === (kind === 'drink' ? 'drink' : undefined),
      'Unexpected KIT binding',
    )
    check(
      r.samples.length === sourceEnd - sourceStart &&
        r.samples.every((s, i) => Math.abs(s.time * r.fps - i) < 1e-6),
      'Preserve the recording frame indices',
    )
    const times = labels.filter((_, i) => i % 2 === 0)
    check(
      labels.length % 2 === 1 &&
        times[0] === 0 &&
        times.every((f, i) => i === 0 || f > times[i - 1]!) &&
        times.at(-1)! >= sourceEnd,
      'Invalid segmentation',
    )
    const k = labels.findIndex(
      (v, i) => i % 2 === 1 && v === (kind === 'drink' ? 12 : 13),
    )
    const first = kind === 'drink' ? k - 3 : k - 1,
      last = kind === 'drink' ? k + 3 : k + 1
    check(
      k >= 1 &&
        (kind === 'wipe' || (labels[k - 2] === 3 && labels[k + 2] === 4)) &&
        labels[first] === sourceStart + active.start &&
        labels[last] === sourceStart + active.end &&
        active.start > 0 &&
        active.end < r.samples.length - 1 &&
        active.end - active.start > 2,
      'Missing approach, active motion or withdrawal',
    )
  })

export type Clip = z.infer<typeof clipSchema>
export const collectionSchema = z
  .array(clipSchema)
  .min(1)
  .max(120)
  .refine(
    (clips) => new Set(clips.map((c) => c.reference.id)).size === clips.length,
    'Duplicate recording',
  )
const ease = (t: number) =>
  (1 - Math.cos(Math.PI * Math.min(1, Math.max(0, t)))) / 2
const mix = (a: number, b: number, t: number) => a + (b - a) * t

export function adaptClip(clip: Clip) {
  const {
    active: { start, end },
    kind,
    reference,
  } = clip
  const { points, review } = analyzeReference(reference, { smoothing: 3 })
  const last = points.length - 1
  const gaps = review.occlusions.flatMap((g) => {
    const a = Math.max(g.start, start),
      b = Math.min(g.end, end)
    return b > a ? [b - a] : []
  })
  const visible = end - start - gaps.reduce((n, x) => n + x, 0)
  const coverage = visible / (end - start)
  const longestGap = Math.max(0, ...gaps)
  const reviewNeeded = coverage < 0.8 || longestGap > reference.fps * 0.2
  // Preserve source frame indices. Align the held wrist to a side-view handle,
  // compensating for the different projected start and end table positions.
  const active = points.slice(start, end)
  const center = (axis: 0 | 1) =>
    active.reduce((n, p) => n + p[axis], 0) / active.length
  const cx = center(0),
    cy = center(1)
  const path = active.map(([x, y], i): Point => {
    if (kind === 'wipe') {
      // A free sweep above the counter. There is no tracked sponge or grip.
      return [
        0.415 + Math.max(-0.26, Math.min(0.26, (x - cx) * 0.8)),
        0.425 + Math.max(-0.04, Math.min(0.04, (y - cy) * 0.24)),
      ]
    }
    const t = ease(i / (active.length - 1))
    const dx = x - mix(active[0]![0], active.at(-1)![0], t)
    const dy = y - mix(active[0]![1], active.at(-1)![1], t)
    // Frame zero and the final held frame rest exactly on the handle.
    const envelope = ease(Math.min(i, active.length - 1 - i) / 3)
    return [
      Math.max(-0.61, Math.min(0, 0.46 * dx + 0.365 * dy)) * envelope,
      Math.max(-0.54, Math.min(0, -0.365 * dx + 0.46 * dy)) * envelope,
    ]
  })
  const home: Point = [0.467, 0.192]
  const blendFrames = Math.min(
    start,
    last - end,
    Math.ceil(reference.fps * 0.35),
  )
  const keys = points.map((_, frame) => {
    if (frame >= start && frame <= end) {
      return {
        frame,
        origin: kind === 'drink' ? 'handle' : 'root',
        offset: path[Math.min(frame - start, path.length - 1)],
      }
    }
    const before = frame < start
    const w =
      kind === 'drink'
        ? gripWeight(frame, start, end, blendFrames)
        : ease(before ? frame / start : (last - frame) / (last - end))
    const p = before ? path[0]! : path.at(-1)!
    const arc = 0.046 * Math.sin(Math.PI * w)
    // For grips, mapAction adds the handle's share of the blended origin.
    const offset: Point =
      kind === 'drink'
        ? [home[0] * (1 - w), home[1] * (1 - w) - arc]
        : [mix(home[0], p[0], w), mix(home[1], p[1], w) - arc]
    return { frame, origin: 'root', offset }
  })
  const recipe = recipeSchema.parse({
    version: 1,
    id: reference.id,
    limb: reference.limb,
    hand: reference.hand,
    fps: reference.fps,
    keys,
    grip:
      kind === 'drink' ? { start, end, prop: 'drink', blendFrames } : undefined,
  })
  return {
    clip,
    recipe,
    coverage,
    longestGap,
    reviewNeeded,
    occlusions: review.occlusions,
  }
}
export type Entry = ReturnType<typeof adaptClip>
export type Rig = { profile: unknown; rest: StudioProject }
export type Library = {
  corrections?: unknown
  entries: Entry[]
  rigs: Record<'robot' | 'fox', Rig>
}
