import { z } from 'zod'
import { characterSchema } from './actions'
import { dynamicsSchema } from '../motion/dynamics/recipe'
import type { Point } from '../motion/spaces'

const n = z.number().finite()
const point = z.tuple([n, n])
const frame = n.int().min(0).max(3600)
const name = z.string().min(1)
const key = z
  .object({
    frame,
    kind: z.enum(['story', 'breakdown']),
    offset: point,
    angle: n,
    goals: z.record(point),
    arc: point.optional(),
    hold: z.boolean().optional(),
  })
  .strict()
export const spacingSchema = z.enum(['linear', 'smooth', 'early', 'late'])
export const intervalSchema = z
  .object({
    version: z.literal(1),
    id: z.string().regex(/^[a-zA-Z][\w-]{0,63}$/),
    fps: z.union([z.literal(24), z.literal(30), z.literal(60)]),
    character: characterSchema,
    body: name,
    pivot: point,
    spacing: spacingSchema,
    budget: n.min(0).max(0.9).default(0.35),
    keys: z.array(key).min(2).max(256),
    guides: z
      .array(
        z
          .object({
            frame,
            limb: name.optional(),
            point,
            weight: n.min(0).max(1),
          })
          .strict(),
      )
      .max(128)
      .default([]),
    contacts: z
      .array(
        z
          .object({
            limb: name,
            kind: z.enum(['hand', 'foot']),
            start: frame,
            end: frame,
            point: point.optional(),
            prop: name.optional(),
          })
          .strict(),
      )
      .max(128)
      .default([]),
    swaps: z
      .array(
        z
          .object({
            targets: z.array(name).min(2),
            keys: z.array(z.object({ frame, target: name }).strict()).min(1),
          })
          .strict(),
      )
      .default([]),
    secondary: z
      .object({
        recipe: dynamicsSchema,
        bindings: z.array(
          z
            .object({
              target: name,
              limb: name.optional(),
              point: point.optional(),
            })
            .strict(),
        ),
      })
      .strict()
      .optional(),
  })
  .strict()
  .superRefine((p, ctx) => {
    const fail = (message: string) => ctx.addIssue({ code: 'custom', message })
    const roles = Object.keys(p.character.limbs)
    const valid = (role: string) => roles.includes(role)
    const end = p.keys.at(-1)!.frame
    const ordered = (values: { frame: number }[]) =>
      values.every(
        ({ frame }, i) =>
          frame <= end && (i ? frame > values[i - 1]!.frame : frame === 0),
      )
    if (
      !roles.length ||
      roles.length > 16 ||
      !ordered(p.keys) ||
      p.keys[0]!.kind !== 'story' ||
      p.keys.at(-1)!.kind !== 'story' ||
      end > 60 * p.fps
    )
      fail(
        'Lock the first and last story poses and advance from frame zero within 60 seconds',
      )
    if (
      p.keys.some(
        (k) =>
          Object.keys(k.goals).length !== roles.length ||
          !Object.keys(k.goals).every(valid),
      )
    )
      fail('Every hard pose needs one goal per limb')
    for (const g of p.guides)
      if (
        (g.limb !== undefined && !valid(g.limb)) ||
        g.frame >= end ||
        p.keys.some((k) => k.frame === g.frame)
      )
        fail('Guides must address a known limb or body between hard poses')
    for (const [i, c] of p.contacts.entries()) {
      if (
        !valid(c.limb) ||
        c.start > c.end ||
        c.end > end ||
        !!c.point === !!c.prop ||
        p.contacts
          .slice(0, i)
          .some(
            (d) => d.limb === c.limb && d.start <= c.end && c.start <= d.end,
          )
      ) {
        fail('Invalid or overlapping contacts')
        continue
      }
      const goal =
        c.point ??
        (c.prop && Object.hasOwn(p.character.props, c.prop)
          ? p.character.props[c.prop]!.handle
          : undefined)
      if (!goal) {
        fail('Unknown grip handle')
        continue
      }
      for (const k of p.keys)
        if (k.frame >= c.start && k.frame <= c.end) {
          const at = k.goals[c.limb]
          if (!at || distance(at, goal) > 1e-6)
            fail('Contact contradicts locked ' + c.limb + ' goal at ' + k.frame)
        }
    }
    for (const s of p.swaps)
      if (!ordered(s.keys) || s.keys.some((k) => !s.targets.includes(k.target)))
        fail('Supply ordered, exclusive drawing swaps starting at zero')
    if (p.secondary) {
      const { recipe, bindings } = p.secondary
      if (
        Math.abs(recipe.duration - end / p.fps) > 1e-7 ||
        end > 255 ||
        new Set(bindings.map((b) => b.target)).size !== bindings.length
      )
        fail(
          'Secondary bindings need a matching duration, unique roots and at most 256 frames',
        )
      for (const b of bindings)
        if (
          !recipe.chains.some((c) => c.targets[0] === b.target) ||
          !!b.point === !!b.limb ||
          (b.limb && !valid(b.limb))
        )
          fail('Bind a strip root to one known tip or body point')
    }
  })
export type PoseInterval = z.infer<typeof intervalSchema>
export type Spacing = PoseInterval['spacing']
export type PoseKey = PoseInterval['keys'][number]
export const distance = (a: Point, b: Point) =>
  Math.hypot(a[0] - b[0], a[1] - b[1])
export const turn = (a: number, b: number) =>
  b - 360 * Math.floor((b - a + 180) / 360)
export function contactAt(p: PoseInterval, role: string, frame: number) {
  const c = p.contacts.find(
    (c) => c.limb === role && frame >= c.start && frame <= c.end,
  )
  return c ? (c.point ?? p.character.props[c.prop!]!.handle) : undefined
}
export function spacing(x: number, kind: Spacing) {
  switch (kind) {
    case 'linear':
      return x
    case 'smooth':
      return x * x * (3 - 2 * x)
    case 'early':
      return 1 - (1 - x) ** 2
    case 'late':
      return x * x
  }
}
export function interpolate(
  p: PoseInterval,
  a: PoseKey,
  b: PoseKey,
  f: number,
) {
  const at = (frame: number) =>
    a.hold && frame < b.frame
      ? 0
      : spacing((frame - a.frame) / (b.frame - a.frame), p.spacing)
  const u = at(f)
  function path(start: Point, end: Point, role?: string) {
    function base(t: number): Point {
      const arc = role ? undefined : a.arc
      return [
        start[0] + (end[0] - start[0]) * t + 4 * t * (1 - t) * (arc?.[0] ?? 0),
        start[1] + (end[1] - start[1]) * t + 4 * t * (1 - t) * (arc?.[1] ?? 0),
      ]
    }
    const result = base(u)
    if (!a.hold && f > a.frame && f < b.frame)
      for (const g of p.guides) {
        if (g.limb !== role || g.frame <= a.frame || g.frame >= b.frame)
          continue
        const t = at(g.frame),
          pivot = base(t),
          falloff = u < t ? u / t : (1 - u) / (1 - t)
        const w = g.weight * spacing(falloff, 'smooth')
        result[0] += (g.point[0] - pivot[0]) * w
        result[1] += (g.point[1] - pivot[1]) * w
      }
    return result
  }
  return {
    offset: path(a.offset, b.offset),
    angle: a.angle + u * (turn(a.angle, b.angle) - a.angle),
    goal: (role: string) =>
      contactAt(p, role, f) ?? path(a.goals[role]!, b.goals[role]!, role),
  }
}
