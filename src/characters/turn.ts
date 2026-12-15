import { z } from 'zod'
import {
  compileMotion,
  parseProject,
  sampleTrack,
  easing,
  type StudioProject,
  type PropertyTrack,
} from '../motion/core'
import { inspectSvg } from '../project/artwork'
import { fingerprint } from '../film/continuity/schema'

const id = z.string().regex(/^[a-zA-Z_][a-zA-Z_0-9.-]{0,95}$/)
const frame = z.number().int().nonnegative()
const yaw = z.number().finite().min(-360).max(360)
const axis = z
  .object({
    id,
    keys: z
      .array(
        z
          .object({
            frame,
            yaw,
            ease: z
              .enum(['linear', 'hold', 'sine.inOut'])
              .default('sine.inOut'),
          })
          .strict(),
      )
      .min(1)
      .max(4096),
    views: z
      .array(
        z
          .object({ yaw, target: id, stack: z.array(id).max(64).default([]) })
          .strict(),
      )
      .min(1)
      .max(128),
  })
  .strict()
const exposure = z
  .object({
    id,
    axis: id.optional(),
    keys: z
      .array(z.object({ frame, value: id }).strict())
      .min(1)
      .max(14400),
    drawings: z
      .array(
        z.object({ value: id, targets: z.array(id).min(1).max(128) }).strict(),
      )
      .min(1)
      .max(64),
  })
  .strict()
const schema = z
  .object({
    version: z.literal(1),
    artHash: z.string().regex(/^[a-f0-9]{64}$/),
    fps: z.number().int().min(1).max(120),
    frames: z.number().int().min(1).max(14400),
    axes: z.array(axis).min(1).max(32),
    exposures: z.array(exposure).max(64).default([]),
  })
  .strict()
export type TurnPlan = z.infer<typeof schema>
type Axis = TurnPlan['axes'][number]
const unique = (names: string[]) => new Set(names).size === names.length
export function parseTurn(input: unknown) {
  const p = schema.parse(input)
  const lanes = [...p.axes, ...p.exposures]
  if (!unique(lanes.map((l) => l.id))) throw Error('Duplicate turn lane')
  for (const l of lanes)
    if (
      l.keys[0]!.frame !== 0 ||
      l.keys.some(
        (k, i) =>
          k.frame >= p.frames || (i > 0 && k.frame <= l.keys[i - 1]!.frame),
      )
    )
      throw Error('Expected increasing frames from zero inside shot on ' + l.id)
  const all: string[] = []
  for (const a of p.axes) {
    const stack = a.views[0]!.stack
    all.push(...stack)
    const lo = a.views[0]!.yaw,
      hi = a.views.at(-1)!.yaw
    if (a.keys.some((k) => k.yaw < lo || k.yaw > hi))
      throw Error('Missing angle coverage on ' + a.id)
    a.views.forEach((v, i) => {
      if (i && v.yaw <= a.views[i - 1]!.yaw)
        throw Error('Sort distinct views by yaw on ' + a.id)
      if (
        !unique(v.stack) ||
        v.stack.length !== stack.length ||
        v.stack.some((s) => !stack.includes(s))
      )
        throw Error('Each view must order the same layers on ' + a.id)
    })
  }
  if (!unique(all)) throw Error('Overlapping stack controls')
  for (const l of p.exposures) {
    const values = l.drawings.map((d) => d.value)
    if (!unique(values) || l.keys.some((k) => !values.includes(k.value)))
      throw Error('Missing or duplicate exposure on ' + l.id)
    if (l.axis && !p.axes.some((a) => a.id === l.axis))
      throw Error('Unknown exposure axis ' + l.axis)
  }
  return p
}
function active<T extends { frame: number }>(keys: T[], f: number) {
  let low = 0,
    high = keys.length
  while (high - low > 1) {
    const mid = (low + high) >> 1
    if (keys[mid]!.frame <= f) low = mid
    else high = mid
  }
  return low
}
// Sample an artist's continuous head construction between its landmark
// views. Keep the authored angles exact. View selection still uses one
// opaque drawing at a time, including at changes of eye visibility.
export function inbetweenViews(landmarks: number[], maxGap: number) {
  if (!Number.isFinite(maxGap) || maxGap <= 0 || !landmarks.length)
    throw Error('Expected angle landmarks and a positive gap')
  const result: number[] = []
  for (const [i, a] of landmarks.entries()) {
    const prev = landmarks[i - 1]
    if (!yaw.safeParse(a).success || (prev !== undefined && a <= prev))
      throw Error('Expected increasing angle landmarks')
    if (prev !== undefined) {
      const n = Math.ceil((a - prev) / maxGap)
      if (result.length + n > 128) throw Error('Too many turn views')
      for (let j = 1; j < n; j++) result.push(prev + ((a - prev) * j) / n)
    }
    result.push(a)
  }
  return result
}
// Roundoff in easing must not select a different drawing at a midpoint.
export function turnAt(axis: Axis, f: number) {
  const i = active(axis.keys, f)
  const a = axis.keys[i]!,
    b = axis.keys[i + 1]
  const angle = b
    ? a.yaw +
      (b.yaw - a.yaw) * easing(a.ease, (f - a.frame) / (b.frame - a.frame))
    : a.yaw
  const view = axis.views.reduce((best, v) =>
    Math.abs(angle - v.yaw) + 1e-10 < Math.abs(angle - best.yaw) ? v : best,
  )
  return { angle, view }
}
export function bakeTurn(input: StudioProject, raw: unknown) {
  const base = parseProject(input),
    plan = parseTurn(raw)
  if (
    base.asset.kind !== 'svg' ||
    base.asset.pathRig ||
    fingerprint(base.asset.source) !== plan.artHash
  )
    throw Error('Expected the original turn artwork')
  const { byId, root } = inspectSvg(base.asset.source)
  const clock = compileMotion(base.motion)
  const busy = new Set(
    clock.tracks
      .filter((t) => t.property === 'visible' || t.property === 'opacity')
      .map((t) => t.target),
  )
  const orders = new Map(
    base.motion.tracks
      .filter((t) => t.property === 'paintOrder')
      .map((t) => [t.target, t]),
  )
  const replaced = new Set<string>()
  function group(target: string) {
    const el = byId.get(target)
    if (
      !el ||
      el.localName !== 'g' ||
      el.hasAttribute('display') ||
      el.hasAttribute('visibility')
    )
      throw Error('Invalid turn group ' + target)
    return el
  }
  function claim(target: string) {
    const el = group(target)
    if (busy.has(target))
      throw Error('Duplicate visibility control on ' + target)
    busy.add(target)
    return el
  }
  for (const axis of plan.axes) {
    const parent = group(axis.views[0]!.target).parentNode
    for (const v of axis.views)
      if (claim(v.target).parentNode !== parent)
        throw Error('Turn drawings must be siblings on ' + axis.id)
    for (const target of axis.views[0]!.stack) {
      if (group(target).parentNode !== root || !orders.has(target))
        throw Error('Missing root paintOrder on ' + target)
      replaced.add(target)
    }
  }
  for (const e of plan.exposures) {
    const views = plan.axes.find((a) => a.id === e.axis)?.views
    const parents = e.drawings[0]!.targets.map((t) => group(t).parentNode)
    for (const d of e.drawings) {
      if (d.targets.length !== (views?.length ?? 1))
        throw Error('Incomplete view coverage for ' + e.id)
      d.targets.forEach((t, i) => {
        const part = claim(t)
        if (part.parentNode !== parents[i])
          throw Error('Exposure drawings must be siblings on ' + e.id)
        if (views) {
          const host = group(views[i]!.target)
          let el = part.parentNode
          while (el && el !== host) el = el.parentNode
          if (!el) throw Error('Exposure on wrong view ' + t)
        }
      })
    }
  }
  const { generated, emit } = swapWriter('turn', plan.fps)
  const samples = Array.from({ length: plan.frames }, (_, f) => {
    const axes = plan.axes.map((a) => {
      const { angle, view } = turnAt(a, f)
      for (const v of a.views) emit(v.target, 'visible', f, Number(v === view))
      // Reassign just the slots owned by this axis. Retain spatial crossings
      // with unrelated groups, including both halves of an inward grip.
      const ranks = view.stack
        .map((t) =>
          sampleTrack(orders.get(t)!, f / plan.fps, base.motion.steps),
        )
        .sort((a, b) => a! - b!)
      if (ranks.includes(undefined) || new Set(ranks).size !== ranks.length)
        throw Error('Ambiguous layer slots on ' + a.id + ' at ' + f)
      view.stack.forEach((t, i) => emit(t, 'paintOrder', f, ranks[i]!))
      return { id: a.id, angle, target: view.target, stack: view.stack }
    })
    const exposures = plan.exposures.map((l) => {
      const value = l.keys[active(l.keys, f)]!.value
      for (const d of l.drawings)
        for (const t of d.targets)
          emit(t, 'visible', f, Number(d.value === value))
      return { id: l.id, value }
    })
    return { frame: f, axes, exposures }
  })
  const tracks = base.motion.tracks.filter(
    (t) => !(t.property === 'paintOrder' && replaced.has(t.target)),
  )
  const project = parseProject({
    ...base,
    motion: {
      ...base.motion,
      previewDuration: Math.max(
        base.motion.previewDuration,
        plan.frames / plan.fps,
      ),
      tracks: [...tracks, ...generated.values()],
    },
  })
  compileMotion(project.motion)
  const switches = samples.flatMap((s, f) =>
    s.axes
      .filter((a, i) => f > 0 && samples[f - 1]!.axes[i]!.target !== a.target)
      .map((a) => ({ frame: f, axis: a.id, target: a.target })),
  )
  return {
    project,
    plan,
    report: { revision: fingerprint([base, plan]), switches, samples },
  }
}

// Exposure sheets and turns share the same stepped visibility channels.
export function swapWriter(prefix: string, fps: number) {
  const generated = new Map<string, PropertyTrack>()
  function emit(
    target: string,
    property: 'visible' | 'paintOrder',
    frame: number,
    value: number,
  ) {
    const id = prefix + ':' + property + ':' + target
    let t = generated.get(id)
    if (!t) {
      t = { id, target, property, steps: 0, keys: [] }
      generated.set(id, t)
    }
    if (t.keys.at(-1)?.value !== value)
      t.keys.push({ time: frame / fps, value, ease: 'hold' })
  }
  return { generated, emit }
}
