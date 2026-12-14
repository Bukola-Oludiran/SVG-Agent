import { z } from 'zod'
import {
  compileMotion,
  emptyMotion,
  parseProject,
  presetTracks,
  sampleKeys,
  sampleTrack,
} from './core'
import { analyzePrinciples } from './principles'
import type { PropertyTrack, StudioProject, Keyframe } from './types'
import { DOMParser } from '@xmldom/xmldom'

const id = z.string().regex(/^[a-zA-Z][\w-]{0,95}$/)
const n = z.number().finite()
const point = z.tuple([n, n])
type Point = z.infer<typeof point>
const sign = z.union([z.literal(-1), z.literal(1)])
const windKey = z
  .object({ time: n.nonnegative(), value: n.min(-5000).max(5000) })
  .strict()
const swing = z
  .object({
    target: id,
    pivot: point,
    root: id,
    // Outer to inner. Sign converts the parent rotation into SVG clockwise degrees.
    parents: z.array(z.object({ target: id, sign }).strict()).max(16),
    sign,
    frequency: n.min(0.5).max(6),
    damping: n.min(0.15).max(1),
    limit: n.positive().max(85),
    windage: n.min(0).max(5),
    overrides: z
      .array(
        z
          .object({ time: n.nonnegative(), angle: n, radius: n.positive() })
          .strict(),
      )
      .max(32)
      .default([]),
  })
  .strict()
const pose = z
  .object({
    shoulder: n.min(-130).max(130),
    elbow: n.min(-100).max(100),
    tip: n.min(-100).max(100),
    fold: n.min(0.05).max(1.4),
  })
  .strict()
const phase = n.min(0.08).max(10)
const flight = z
  .object({
    downstroke: phase,
    recovery: phase,
    glide: phase,
    poses: z
      .object({ up: pose, cross: pose, down: pose, folded: pose, glide: pose })
      .strict(),
    wings: z
      .array(
        z
          .object({
            shoulder: id,
            elbow: id,
            tip: id,
            fold: id,
            pivots: z.tuple([point, point, point]),
            offset: n.min(0).max(60),
          })
          .strict(),
      )
      .min(1)
      .max(48),
  })
  .strict()
export const secondarySchema = z
  .object({
    version: z.literal(1),
    seed: n.int(),
    gravity: z
      .object({ degrees: n.min(-180).max(180), strength: n.min(1).max(5000) })
      .strict(),
    wind: z
      .object({
        keys: z.array(windKey).min(1).max(256),
        gust: n.min(0).max(1),
        rate: n.min(0.1).max(12),
      })
      .strict(),
    swings: z.array(swing).max(48),
    flight: flight.optional(),
  })
  .strict()
export type SecondaryPlan = z.infer<typeof secondarySchema>
const pivot = ([x, y]: Point) => ({
  kind: 'point' as const,
  space: 'document' as const,
  x,
  y,
})
const rad = Math.PI / 180
const round = (v: number) => Number(v.toFixed(6))
const bound = (a: number, k: number) => Math.max(-k, Math.min(k, a))
const wrap = (a: number) =>
  Math.atan2(Math.sin(a * rad), Math.cos(a * rad)) / rad

function wings(f: z.infer<typeof flight>): PropertyTrack[] {
  const { downstroke: d, recovery: r, glide: g, poses: p } = f
  const cycle = d + r + g
  const frames: [number, z.infer<typeof pose>][] = [
    [0, p.up],
    [d * 0.46, p.cross],
    [d, p.down],
    [d + r * 0.48, p.folded],
    [d + r, p.glide],
    [d + r + g * 0.72, p.glide],
    [cycle, p.up],
  ]
  return f.wings.flatMap((w) => {
    const delay = (w.offset % cycle) - cycle
    return (['shoulder', 'elbow', 'tip', 'fold'] as const).map((key, i) => {
      const scale = key === 'fold'
      return {
        target: w[key],
        id: 'secondary:' + w[key],
        property: scale ? ('scaleY' as const) : ('rotation' as const),
        pivot: pivot(w.pivots[scale ? 0 : i]!),
        repeat: true,
        delay,
        steps: 0,
        ...(scale
          ? { projection: { reason: 'wing-fold' as const, min: 0.18, max: 1 } }
          : { angleLimit: i === 0 ? 110 : 90 }),
        keys: frames.map(([time, v]) => ({
          time,
          value: v[key],
          ease: 'sine.inOut',
        })),
      }
    })
  })
}

// Sample the acceleration of the moving suspension point, including its rotating
// parents. Compose in rest coordinates so direct and reverse seeks are identical.
export function compileSecondary(input: StudioProject, source: unknown) {
  const plan = secondarySchema.parse(source)
  const project = parseProject(input)
  const asset = project.asset
  if (asset.kind !== 'svg') throw Error('Secondary motion needs an SVG project')
  const duration = project.motion.previewDuration
  if (duration > 60)
    throw Error('Bake secondary motion in shots of at most 60 seconds')
  const { keys, gust, rate } = plan.wind
  if (
    keys[0]!.time !== 0 ||
    keys.some(
      (k, i) => k.time > duration || (i > 0 && k.time <= keys[i - 1]!.time),
    )
  )
    throw Error('Wind keys must advance from zero within the shot')
  const doc = new DOMParser({
    onError: (_level, m) => {
      throw Error(m)
    },
  }).parseFromString(asset.source, 'image/svg+xml')
  const elements = new Map<string, import('@xmldom/xmldom').Element>()
  for (const el of Array.from(doc.getElementsByTagName('*'))) {
    const name = el.getAttribute('id')
    if (!name) continue
    if (elements.has(name)) throw Error('Duplicate SVG ID ' + name)
    elements.set(name, el)
  }
  const group = (name: string) => {
    const el = elements.get(name)
    if (!el || el.localName !== 'g') throw Error('Missing group ' + name)
    return el
  }
  const nested = (name: string, parent: string) => {
    let ancestor = group(name).parentNode
    while (ancestor && ancestor !== group(parent))
      ancestor = ancestor.parentNode
    if (!ancestor) throw Error(name + ' must be inside ' + parent)
  }
  const wingTracks = plan.flight ? wings(plan.flight) : []
  for (const w of plan.flight?.wings ?? []) {
    nested(w.shoulder, w.fold)
    nested(w.elbow, w.shoulder)
    nested(w.tip, w.elbow)
  }
  const targets = [...plan.swings, ...wingTracks].map((s) => s.target)
  if (!targets.length || new Set(targets).size !== targets.length)
    throw Error('Expected unique secondary targets')
  const { motion } = project
  const old = motion.tracks.filter(
    (t) => targets.includes(t.target) && t.id === 'secondary:' + t.target,
  )
  motion.tracks = motion.tracks.filter((t) => !old.includes(t))
  const drivers = compileMotion(motion).tracks
  const channel = (target: string, property: PropertyTrack['property']) =>
    drivers.find((t) => t.target === target && t.property === property)
  // Use the follow solver's native output rate for frame-independent sampling.
  const count = Math.max(2, Math.ceil(duration * 60))
  const jitter = presetTracks(
    {
      id: 'wind',
      target: 'air',
      verb: 'jitter',
      property: 'x',
      amount: gust,
      period: duration,
      rate,
    },
    plan.seed,
  )[0]!
  const wind = keys.map((k) => ({ ...k, ease: 'sine.inOut' }))
  const diagnostics: string[] = []
  const active = new Map<string, PropertyTrack>()
  const g = plan.gravity
  for (const s of plan.swings) {
    nested(s.target, s.root)
    const root = group(s.root)
    if (root.getAttribute('data-motion-units') !== 'document')
      throw Error('Use document units for ' + s.root)
    const x = channel(s.root, 'x'),
      y = channel(s.root, 'y')
    if (new Set(s.parents.map((p) => p.target)).size !== s.parents.length)
      throw Error('Duplicate rotation driver for ' + s.target)
    const chain = s.parents
      .map(({ target, sign }) => {
        const bone = asset.pathRig?.bones.find((b) => b.id === target)
        const track =
          active.get(target) ?? channel(target, bone ? 'angle' : 'rotation')
        if (!track) throw Error('Missing rotation driver ' + target)
        if (!bone) nested(s.target, target)
        else {
          const ancestor = asset.pathRig!.attachments?.some((a) => {
            let node = group(s.target).parentNode
            while (node && node !== elements.get(a.id)) node = node.parentNode
            if (!node) return false
            let parent = asset.pathRig!.bones.find((b) => b.id === a.bone)
            while (parent) {
              if (parent.id === target) return true
              const id = parent.parent
              parent = asset.pathRig!.bones.find((b) => b.id === id)
            }
            return false
          })
          if (!ancestor) throw Error('Unrelated bone ' + target)
        }
        const p = track.pivot
        const center =
          bone?.pivot ??
          (p?.kind === 'point' && p.space === 'document'
            ? ([p.x, p.y] as Point)
            : undefined)
        if (!center) throw Error('Use document pivots for ' + target)
        return { track, center, sign }
      })
      .reverse()
    const anchor = (t: number) => {
      const time = Math.max(0, Math.min(duration, t))
      let [u, v] = s.pivot,
        angle = 0
      for (const {
        track,
        center: [cx, cy],
        sign,
      } of chain) {
        const a = sign * (sampleTrack(track, time, motion.steps) ?? 0)
        const cos = Math.cos(a * rad),
          sin = Math.sin(a * rad)
        const dx = u - cx,
          dy = v - cy
        u = cx + dx * cos - dy * sin
        v = cy + dx * sin + dy * cos
        angle += a
      }
      return {
        x: u + (x ? (sampleTrack(x, time, motion.steps) ?? 0) : 0),
        y: -v + (y ? (sampleTrack(y, time, motion.steps) ?? 0) : 0),
        angle,
      }
    }
    // A coherent gust drives the scene. Local turbulence varies by stable target ID.
    const local = presetTracks(
      {
        id: 'gust-' + s.target,
        target: 'air',
        verb: 'jitter',
        property: 'x',
        amount: gust,
        period: duration,
        rate,
      },
      plan.seed,
    )[0]!
    const h = 1 / 10
    const inherited: number[] = []
    let previousHeading: number | undefined
    const drive = Array.from({ length: count + 1 }, (_, i) => {
      const time = (duration * i) / count
      const a = anchor(time - h),
        b = anchor(time),
        c = anchor(time + h)
      inherited.push(b.angle)
      const ax = (a.x - 2 * b.x + c.x) / (h * h),
        ay = (a.y - 2 * b.y + c.y) / (h * h)
      const air =
        sampleKeys(wind, time) *
        (1 +
          0.57 * (sampleTrack(jitter, time) ?? 0) +
          0.43 * (sampleTrack(local, time) ?? 0)) *
        s.windage
      const heading =
        Math.atan2(
          g.strength * Math.sin(g.degrees * rad) + air - ax,
          g.strength * Math.cos(g.degrees * rad) + ay,
        ) / rad
      // Unwrap the direction through the atan2 branch cut before spring integration.
      const value: number =
        previousHeading === undefined ||
        Math.abs(-heading - previousHeading) < 180
          ? -heading
          : previousHeading + wrap(-heading - previousHeading)
      previousHeading = value
      return { time, value }
    })
    // The existing follow solver integrates spring drag and damping at fixed substeps.
    const excitation = {
      ...emptyMotion(),
      previewDuration: duration,
      tracks: [{ id: 'drive', target: 'force', property: 'x', keys: drive }],
      presets: [
        {
          id: 'damp',
          verb: 'follow',
          target: s.target,
          period: 1,
          source: [{ target: 'force', property: 'x' }],
          mode: 'lag',
          frequency: s.frequency,
          damping: s.damping,
        },
      ],
    }
    const lag = compileMotion(excitation).tracks.find(
      (t) => t.target === s.target && t.property === 'rotation',
    )!
    for (const a of s.overrides) {
      if (a.time > duration || Math.abs(a.angle) > s.limit)
        throw Error('Override outside limits for ' + s.target)
    }
    const times = [
      ...new Set([
        ...drive.map((k) => k.time),
        ...s.overrides.flatMap((o) => [
          Math.max(0, o.time - o.radius),
          o.time,
          Math.min(duration, o.time + o.radius),
        ]),
      ]),
    ].sort((a, b) => a - b)
    let clipped = 0
    const baked: Keyframe[] = times.map((time) => {
      const i = Math.round((time * count) / duration)
      const parent =
        drive[i]!.time === time ? inherited[i]! : anchor(time).angle
      let angle = wrap((sampleTrack(lag, time) ?? 0) - parent) * s.sign
      if (Math.abs(angle) > s.limit) clipped++
      angle = bound(angle, s.limit)
      for (const o of s.overrides) {
        const u = Math.abs(time - o.time) / o.radius
        if (u < 1)
          angle += ((o.angle - angle) * (1 + Math.cos(Math.PI * u))) / 2
      }
      return { time, value: round(angle) }
    })
    if (clipped)
      diagnostics.push(
        s.target + ' reached its angle limit on ' + clipped + ' samples',
      )
    const track: PropertyTrack = {
      target: s.target,
      id: 'secondary:' + s.target,
      property: 'rotation',
      pivot: pivot(s.pivot),
      steps: 0,
      angleLimit: s.limit,
      keys: baked,
    }
    active.set(s.target, track)
  }
  const generated = [...active.values(), ...wingTracks]
  motion.tracks.push(...generated)
  const result = parseProject(project)
  const report = analyzePrinciples(result.motion)
  return {
    project: result,
    report: {
      targets,
      warnings: [...diagnostics, ...report.warnings],
      volume: report.volume,
      duration,
    },
  }
}

export { compileDynamics, reviseDynamics, type DynamicsBake } from './dynamics/bake'
export { dynamicsSchema, type DynamicsRecipe } from './dynamics/recipe'
