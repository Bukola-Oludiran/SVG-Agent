import { z } from 'zod'

export const hz = 120
export const tick = (seconds: number) => Math.round(seconds * hz)
const n = z.number().finite()
const time = n
  .min(0)
  .max(60)
  .refine((v) => Math.abs(v * hz - tick(v)) < 1e-7, 'Use the 120 Hz time grid')
const id = z.string().regex(/^[a-zA-Z][\w-]{0,95}$/)
const coordinate = n.min(-100000).max(100000)
const vector = z.tuple([coordinate, coordinate])
export type Point = z.infer<typeof vector>
const material = {
  damping: n.min(0).max(40),
  windage: n.min(0).max(10),
  lag: time.default(0),
}
const chain = z
  .object({
    ...material,
    flutter: n.min(0).max(3).optional(),
    family: z.enum(['scarf', 'hair', 'ribbon']),
    targets: z.array(id).min(1).max(16),
    rest: z.array(vector).min(2).max(17),
    pins: z
      .array(z.object({ time, point: vector }).strict())
      .max(256)
      .default([]),
    stiffness: n.min(0).max(500),
  })
  .strict()
const water = z
  .object({
    ...material,
    targets: z.array(id).min(3).max(64),
    reflection: z
      .object({
        swell: n.min(0).max(5),
        phase: n.min(-20).max(20),
        spread: n.min(0).max(1),
      })
      .strict()
      .optional(),
    speed: n.min(0.1).max(65),
    stiffness: n.min(0).max(500),
  })
  .strict()
const warmup = time.refine((t) => t <= 5, 'Warm-up exceeds five seconds')
export const dynamicsSchema = z
  .object({
    version: z.literal(1),
    solver: z.literal('pbd-1'),
    seed: n.int().min(-2147483648).max(2147483647),
    duration: time.refine((t) => t > 0),
    gravity: vector,
    warmup: warmup.default(0),
    gusts: z
      .array(z.object({ start: time, end: time, force: vector }).strict())
      .max(64),
    impulses: z
      .array(z.object({ time, velocity: vector }).strict())
      .max(64)
      .default([]),
    collisions: z
      .array(
        z
          .object({
            kind: z.literal('circle'),
            center: vector,
            radius: n.positive().max(10000),
          })
          .strict(),
      )
      .max(8)
      .default([]),
    resets: z.array(z.object({ time, warmup }).strict()).max(16).default([]),
    chains: z.array(chain).max(32),
    water: z.array(water).max(8).default([]),
  })
  .strict()
  .superRefine((r, ctx) => {
    const fail = (message: string) => ctx.addIssue({ code: 'custom', message })
    const targets = [...r.chains, ...r.water].flatMap((c) => c.targets)
    if (
      !targets.length ||
      targets.length > 96 ||
      targets.length !== new Set(targets).size
    )
      fail('Expected 1–96 unique dynamics targets')
    for (const c of r.chains) {
      if (
        c.rest.length !== c.targets.length + 1 ||
        c.rest
          .slice(1)
          .some(
            ([x, y], i) => Math.hypot(x - c.rest[i]![0], y - c.rest[i]![1]) < 1,
          )
      )
        fail('Supply one rest segment of at least one pixel per target')
      if (
        c.pins.some(
          (k, i) =>
            k.time > r.duration ||
            (i === 0 ? k.time !== 0 : k.time <= c.pins[i - 1]!.time),
        )
      )
        fail('Pin times must increase from zero within the shot')
    }
    if (
      r.gusts.some((g) => g.start >= g.end || g.end > r.duration) ||
      r.impulses.some((k) => k.time > r.duration) ||
      r.resets.some(
        (k, i) => k.time > r.duration || k.time <= (r.resets[i - 1]?.time ?? 0),
      )
    )
      fail('Invalid force or reset interval')
  })
export type DynamicsRecipe = z.infer<typeof dynamicsSchema>
export type Chain = DynamicsRecipe['chains'][number]
export function pinAt(c: Chain, time: number): Point {
  const next = c.pins.findIndex((p) => p.time > time)
  if (next === -1) return c.pins.at(-1)?.point ?? c.rest[0]!
  if (!next) return c.pins[0]!.point
  const a = c.pins[next - 1]!,
    b = c.pins[next]!,
    u = (time - a.time) / (b.time - a.time)
  return [
    a.point[0] + (b.point[0] - a.point[0]) * u,
    a.point[1] + (b.point[1] - a.point[1]) * u,
  ]
}
// One global field. A material delays the clock, never reseeds the field.
export function forceAt(r: DynamicsRecipe, frame: number) {
  const t = frame / hz
  let x = 0,
    y = 0,
    vx = 0,
    vy = 0
  for (const g of r.gusts)
    if (t > g.start && t < g.end) {
      const u = (t - g.start) / (g.end - g.start)
      const a =
        Math.sin(Math.PI * u) ** 2 * (1 + 0.12 * Math.sin(t * 13 + r.seed))
      x += g.force[0] * a
      y += g.force[1] * a
    }
  for (const k of r.impulses)
    if (tick(k.time) === frame) {
      vx += k.velocity[0]
      vy += k.velocity[1]
    }
  return { x, y, vx, vy }
}
