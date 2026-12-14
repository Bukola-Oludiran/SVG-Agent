import { z } from 'zod'
import {
  cameraAt,
  cameraRect,
  type Camera,
  type FilmProject,
  type FilmShot,
} from './core'

const n = z.number().finite(),
  frame = n.int().nonnegative(),
  id = z.string().min(1)
const margin = n.min(0).lt(0.5)
const range = z.object({ start: frame, end: frame }).strict()
const camera = z.object({ x: n, y: n, scale: n.positive() }).strict()
const pose = z
  .object({
    frame,
    mode: z.enum(['locked', 'follow', 'push', 'pullback', 'reveal']),
    target: id,
    scale: n.positive().optional(),
    lead: n.min(-0.45).max(0.45).default(0),
    lift: n.min(-0.45).max(0.45).default(0),
    margin: margin.optional(),
  })
  .strict()
const windowSchema = range.extend({
  target: id,
  rule: z.enum(['inside', 'outside']),
  margin: margin.optional(),
  allow: z.array(id).default([]),
})
export const cameraSchema = z
  .object({
    version: z.literal(1),
    shot: id,
    description: z.string().default(''),
    margin: margin.default(0.04),
    poses: z.array(pose).min(1).max(256),
    windows: z.array(windowSchema).default([]),
    occluders: z.array(id).default([]),
    locks: z.array(range).default([]),
    overrides: z
      .array(camera.extend({ frame, radius: frame.positive() }))
      .default([]),
    maxSpeed: n.positive().default(2.5),
    maxAcceleration: n.positive().default(9),
  })
  .strict()
export type CameraPlan = z.infer<typeof cameraSchema>
type Pose = CameraPlan['poses'][number]
type Box = { x: number; y: number; width: number; height: number }
export type SubjectFrame = Record<string, Box & { visible: boolean }>
type Issue = {
  frame: number
  code: string
  target?: string
  suggestion: string
}
export function cameraTargets(plan: CameraPlan) {
  return [
    ...new Set([
      ...plan.poses.map((p) => p.target),
      ...plan.windows.map((w) => w.target),
      ...plan.occluders,
    ]),
  ]
}
const smooth = (t: number) => t * t * t * (10 + t * (-15 + 6 * t))
const mix = (a: number, b: number, t: number) => a + (b - a) * t
function blend(a: Camera, b: Camera, t: number): Camera {
  if (t <= 0) return a
  if (t >= 1) return b
  return {
    x: mix(a.x, b.x, t),
    y: mix(a.y, b.y, t),
    scale: Math.exp(mix(Math.log(a.scale), Math.log(b.scale), t)),
  }
}
function overlap(a: Box, b: Box) {
  return (
    a.x < b.x + b.width &&
    a.x + a.width > b.x &&
    a.y < b.y + b.height &&
    a.y + a.height > b.y
  )
}
function contains(a: Box, b: Box, pad: number) {
  return (
    b.x >= a.x + a.width * pad - 1e-5 &&
    b.y >= a.y + a.height * pad - 1e-5 &&
    b.x + b.width <= a.x + a.width * (1 - pad) + 1e-5 &&
    b.y + b.height <= a.y + a.height * (1 - pad) + 1e-5
  )
}
export function validateCamera(plan: CameraPlan, shot: FilmShot) {
  const count = shot.durationFrames
  if (
    plan.shot !== shot.id ||
    plan.poses[0]!.frame !== 0 ||
    plan.poses.some(
      (p, i) => p.frame >= count || (i && plan.poses[i - 1]!.frame >= p.frame),
    )
  )
    throw Error('Camera poses must start at zero and increase within the shot')
  for (const w of [...plan.locks, ...plan.windows]) {
    if (w.start > w.end || w.end >= count)
      throw Error('Invalid camera frame range')
  }
  for (const w of plan.windows)
    if (w.allow.some((id) => !plan.occluders.includes(id)))
      throw Error('Unknown allowed occluder')
  for (const [i, p] of plan.overrides.entries()) {
    if (
      p.frame >= count ||
      plan.locks.some((l) => p.frame >= l.start && p.frame <= l.end)
    )
      throw Error('Camera override is locked or outside the shot')
    if (
      plan.overrides
        .slice(0, i)
        .some((o) => Math.abs(o.frame - p.frame) < p.radius + o.radius)
    )
      throw Error('Overlapping camera overrides')
  }
  if (count * cameraTargets(plan).length > 500000)
    throw Error('Split this camera study into smaller shots')
}
export function solveCamera(
  view: Pick<FilmProject, 'width' | 'height' | 'fps'>,
  shot: FilmShot,
  plan: CameraPlan,
  frames: SubjectFrame[],
) {
  validateCamera(plan, shot)
  const count = shot.durationFrames
  if (frames.length !== count)
    throw Error('Expected one measurement per shot frame')
  const targets = cameraTargets(plan)
  for (const f of frames)
    for (const t of targets) {
      const b = f[t]
      if (
        !Object.hasOwn(f, t) ||
        !b ||
        ![b.x, b.y, b.width, b.height].every(Number.isFinite) ||
        b.width < 0 ||
        b.height < 0 ||
        typeof b.visible !== 'boolean'
      )
        throw Error('Missing or invalid bounds for ' + t)
    }
  const { width, height, fps } = view
  const { poses } = plan
  // Size an automatic reveal for the entire subsequent hold. A blink or
  // flapping wing at the destination must not determine a tight final crop.
  const scales = new Map<Pose, number>()
  for (const [i, p] of poses.entries()) {
    const m = p.margin ?? plan.margin
    if (m + Math.max(Math.abs(p.lead), Math.abs(p.lift)) >= 0.5)
      throw Error('Leading room and margins leave no space for ' + p.target)
    const end =
      p.mode === 'reveal' ? (poses[i + 1]?.frame ?? count) - 1 : p.frame
    let fit = Infinity
    for (let f = p.frame; f <= end; f++) {
      const box = frames[f]![p.target]!
      fit = Math.min(
        fit,
        (width * (1 - 2 * (m + Math.abs(p.lead)))) / Math.max(1, box.width),
        (height * (1 - 2 * (m + Math.abs(p.lift)))) / Math.max(1, box.height),
      )
    }
    scales.set(p, p.scale ?? Math.max(1, fit))
  }
  const issues: Issue[] = []
  // Average subject motion in a short symmetric window. Never let iris
  // compression change the focal length during a blink.
  function goal(p: Pose, frame: number): Camera {
    const f = p.mode === 'locked' ? p.frame : frame
    let x = 0,
      y = 0,
      weight = 0
    for (let i = Math.max(0, f - 4); i <= Math.min(count - 1, f + 4); i++) {
      const b = frames[i]![p.target]!,
        w = 5 - Math.abs(f - i)
      x += w * (b.x + b.width / 2)
      y += w * (b.y + b.height / 2)
      weight += w
    }
    const scale = scales.get(p)!
    return {
      x: x / weight + (p.lead * width) / scale,
      y: y / weight - (p.lift * height) / scale,
      scale,
    }
  }
  for (const [i, p] of poses.entries()) {
    if (!i) continue
    const from = goal(poses[i - 1]!, p.frame).scale,
      to = goal(p, p.frame).scale
    if (
      (p.mode === 'push' && to <= from) ||
      (p.mode === 'pullback' && to >= from)
    )
      issues.push({
        frame: p.frame,
        target: p.target,
        code: 'direction',
        suggestion: 'Adjust the destination scale to match the camera move.',
      })
  }
  const locked = (f: number) =>
    plan.locks.some((l) => l.start <= f && f <= l.end)
  let index = 0
  const keys: FilmShot['camera'] = []
  let preserved = 0
  for (let f = 0; f < count; f++) {
    if (locked(f)) {
      keys.push({ frame: f, ...cameraAt(shot, f) })
      preserved++
      continue
    }
    while (index + 1 < poses.length && poses[index + 1]!.frame <= f) index++
    const a = poses[index]!,
      b = poses[index + 1]
    // Blend evolving subjects, not frozen centres. A quintic reaches each
    // moving target with the target's velocity and acceleration.
    let c = goal(a, f)
    if (b) c = blend(c, goal(b, f), smooth((f - a.frame) / (b.frame - a.frame)))
    // Keep the viewport within the original plate whenever possible.
    const w = width / (2 * c.scale),
      h = height / (2 * c.scale)
    c.x = Math.max(w, Math.min(width - w, c.x))
    c.y = Math.max(h, Math.min(height - h, c.y))
    keys.push({ frame: f, x: c.x, y: c.y, scale: c.scale })
  }
  // Correct by the pin's residual, preserving the shape of the underlying
  // move. A pin placed on the current view is initially a no-op.
  for (const o of plan.overrides) {
    const center = keys[o.frame]!
    const dx = o.x - center.x,
      dy = o.y - center.y,
      ratio = o.scale / center.scale
    for (
      let f = Math.max(0, o.frame - o.radius + 1);
      f <= Math.min(count - 1, o.frame + o.radius - 1);
      f++
    ) {
      if (locked(f)) continue
      const k = keys[f]!,
        w = smooth(1 - Math.abs(o.frame - f) / o.radius)
      keys[f] =
        f === o.frame
          ? { frame: f, x: o.x, y: o.y, scale: o.scale }
          : {
              frame: f,
              x: k.x + w * dx,
              y: k.y + w * dy,
              scale: k.scale * ratio ** w,
            }
    }
  }
  let speed = 0,
    acceleration = 0
  let previous: number[] | undefined
  const minimumMargins: Record<string, number> = Object.create(null)
  const checks = [
    ...plan.windows,
    ...poses
      .filter(
        (p) =>
          !plan.windows.some(
            (w) =>
              w.target === p.target &&
              w.rule === 'inside' &&
              w.start <= p.frame &&
              w.end >= p.frame &&
              (w.margin ?? plan.margin) >= (p.margin ?? plan.margin),
          ),
      )
      .map((p) => ({
        target: p.target,
        start: p.frame,
        end: p.frame,
        rule: 'inside',
        margin: p.margin,
        allow: [] as string[],
      })),
  ]
  for (const [f, c] of keys.entries()) {
    if (![c.x, c.y, c.scale].every(Number.isFinite) || c.scale <= 0)
      throw Error('Invalid camera at frame ' + f)
    const rect = cameraRect(view, c)
    if (!contains({ x: 0, y: 0, width, height }, rect, 0))
      issues.push({
        frame: f,
        code: 'plate',
        suggestion: 'Extend the artwork or move the camera inside the plate.',
      })
    const sample = frames[f]!
    for (const check of checks) {
      if (f < check.start || f > check.end) continue
      const { target, rule } = check
      const b = sample[target]!
      const issue = (code: string, suggestion: string) =>
        issues.push({ frame: f, target, code, suggestion })
      if (rule === 'outside') {
        if (b.visible && overlap(rect, b))
          issue(
            'early',
            'Delay the reveal until frame ' +
              (check.end + 1) +
              ' or tighten the crop.',
          )
        continue
      }
      const m = check.margin ?? plan.margin
      const actual = Math.min(
        (b.x - rect.x) / rect.width,
        (b.y - rect.y) / rect.height,
        (rect.x + rect.width - b.x - b.width) / rect.width,
        (rect.y + rect.height - b.y - b.height) / rect.height,
      )
      minimumMargins[target] = Math.min(minimumMargins[target] ?? 1, actual)
      if (!b.visible)
        issue('hidden', 'Move the visibility window or restore the subject.')
      else if (!contains(rect, b, m))
        issue(
          'clipped',
          'Center on ' +
            target +
            ' and widen to scale ' +
            Math.min(
              ((1 - 2 * m) * width) / Math.max(1, b.width),
              ((1 - 2 * m) * height) / Math.max(1, b.height),
            ).toFixed(3) +
            ' or less.',
        )
      for (const id of plan.occluders)
        if (
          id !== target &&
          !check.allow.includes(id) &&
          sample[id]!.visible &&
          overlap(b, sample[id]!)
        )
          issue(
            'overlap',
            'Review ' +
              id +
              ' in front of ' +
              target +
              ' or allow that crossing.',
          )
    }
    if (!f) continue
    const last = keys[f - 1]!
    const velocity = [
      ((c.x - last.x) * c.scale * fps) / width,
      ((c.y - last.y) * c.scale * fps) / height,
      Math.log(c.scale / last.scale) * fps,
    ]
    const v = Math.hypot(...velocity)
    const acc = previous
      ? Math.hypot(...velocity.map((x, i) => fps * (x - previous![i]!)))
      : 0
    previous = velocity
    speed = Math.max(speed, v)
    acceleration = Math.max(acceleration, acc)
    if (v > plan.maxSpeed || acc > plan.maxAcceleration)
      issues.push({
        frame: f,
        code: 'velocity',
        suggestion:
          'Allow more frames before the next pose or soften the pinned move.',
      })
  }
  return {
    keys,
    report: {
      frames: count,
      preserved,
      solved: count - preserved,
      minimumMargins,
      peakSpeed: speed,
      peakAcceleration: acceleration,
      issues,
    },
  }
}
