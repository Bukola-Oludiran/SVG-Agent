import { z } from 'zod'
import { lensSchema, point3Schema, type Lens } from '../film/projection'
import {
  parseBodyPlan,
  parseBodyRig,
  validateBodySchedule,
} from '../characters/body'
import { easing } from '../motion/core'

const id = z.string().regex(/^[a-zA-Z_][a-zA-Z_0-9.-]{0,95}$/)
const number = z.number().finite().min(-1e6).max(1e6)
const frame = z.number().int().min(0).max(14399)
const key = z
  .object({
    frame,
    ease: z.enum(['linear', 'hold', 'sine.inOut']).default('sine.inOut'),
  })
  .strict()
const depth = key.extend({ z: number })
const keys = z.array(depth).min(1).max(4096)
const direction = point3Schema.refine(
  (v) => Math.abs(Math.hypot(...v) - 1) < 1e-5,
  'Expected a unit direction',
)
const handle = z
  .object({
    socket: id,
    normal: direction,
    approach: direction,
    clearance: number.nonnegative(),
    style: z.enum(['wrap', 'pinch', 'push', 'support']),
    occlusion: z.enum(['split', 'front', 'behind']),
  })
  .strict()
const actor = z
  .object({
    id,
    depth: keys,
    shadow: id.optional(),
    feet: z
      .array(
        z
          .object({
            socket: id,
            plant: number,
            landings: z.array(number).max(512),
            shadow: id.optional(),
          })
          .strict(),
      )
      .max(8),
    hands: z
      .array(
        z
          .object({
            socket: id,
            back: id.optional(),
            turn: id.optional(),
            freeZ: keys.optional(),
          })
          .strict(),
      )
      .max(8),
  })
  .strict()
const prop = z
  .object({
    target: id,
    depth: z
      .array(depth.extend({ yaw: number.min(-85).max(85) }))
      .min(1)
      .max(4096),
    handles: z.array(handle).min(1).max(2),
    // Extra sections model the thickness of a rigid prop, behind its decorated face.
    sections: z
      .array(z.object({ target: id, offset: number.positive() }).strict())
      .max(24)
      .default([]),
  })
  .strict()
const layer = z
  .object({
    target: id,
    point: point3Schema,
    scale: number.positive(),
    kind: z.enum(['plane', 'floor', 'chair', 'object']),
    end: point3Schema.optional(),
  })
  .strict()
const schema = z
  .object({
    version: z.literal(1),
    groundY: number,
    camera: z.array(lensSchema.merge(key)).min(1).max(4096),
    actors: z.array(actor).min(1).max(8),
    props: z.array(prop).max(12),
    layers: z.array(layer).max(256),
  })
  .strict()
export type Stage = z.infer<typeof schema>
export type Layer = Stage['layers'][number]
export type GripPolicy = z.infer<typeof handle>
export function parseStage(
  input: unknown,
  rigInput: unknown,
  planInput: unknown,
) {
  const stage = schema.parse(input)
  const rig = parseBodyRig(rigInput),
    plan = parseBodyPlan(planInput)
  validateBodySchedule(rig, plan)
  const series = (keys: { frame: number }[]) => {
    if (
      keys[0]?.frame !== 0 ||
      keys.some(
        (k, i) =>
          k.frame >= plan.frames || (i > 0 && keys[i - 1]!.frame >= k.frame),
      )
    )
      throw Error(
        'Start each spatial track at zero and increase inside the shot',
      )
  }
  const same = (actual: string[], expected: string[], what: string) => {
    if (
      new Set(actual).size !== actual.length ||
      actual.length !== expected.length ||
      expected.some((a) => !actual.includes(a))
    )
      throw Error('Incorrect or duplicate ' + what)
  }
  series(stage.camera)
  const centers = [
    ...stage.actors.map((a) => a.id),
    ...stage.props.map((p) => p.target),
  ]
  if (new Set(centers).size !== centers.length)
    throw Error('Actors and props must have distinct world IDs')
  for (const l of stage.layers) {
    if (
      l.kind === 'floor' &&
      (l.point[1] !== stage.groundY || (l.end && l.end[1] !== stage.groundY))
    )
      throw Error('Floor anchor off the ground on ' + l.target)
    if (l.end && Math.hypot(...subtract(l.point, l.end)) < 1e-6)
      throw Error('Zero length strip on ' + l.target)
  }
  same(
    stage.actors.map((a) => a.id),
    rig.actors.map((a) => a.id),
    'actors',
  )
  same(
    stage.props.map((a) => a.target),
    rig.props.map((a) => a.target),
    'props',
  )
  for (const a of stage.actors) {
    const cast = plan.actors.find((c) => c.id === a.id)!
    series(a.depth)
    same(
      a.feet.map((f) => f.socket),
      cast.feet.map((f) => f.socket),
      'feet',
    )
    same(
      a.hands.map((h) => h.socket),
      cast.hands.map((h) => h.socket),
      'hands',
    )
    for (const h of a.hands) if (h.freeZ) series(h.freeZ)
    for (const foot of a.feet) {
      const f = cast.feet.find((c) => c.socket === foot.socket)!
      if (foot.landings.length !== f.steps.length)
        throw Error('One depth per step on ' + a.id + '.' + f.socket)
      if (
        !f.platform &&
        [f.plant, ...f.steps.map((s) => s.to)].some(
          (p) => p[1] !== stage.groundY,
        )
      )
        throw Error('Plant off the ground on ' + a.id + '.' + f.socket)
    }
  }
  for (const p of stage.props) {
    series(p.depth)
    const art = rig.props.find((a) => a.target === p.target)!
    same(
      p.handles.map((h) => h.socket),
      art.handles.map((h) => h.socket),
      'handle policies',
    )
    if (
      art.handles.length === 2 &&
      Math.hypot(...subtract(art.handles[0]!.point, art.handles[1]!.point)) <
        1e-6
    )
      throw Error('Coincident grip sockets')
    for (const h of p.handles) {
      if (h.normal.reduce((dot, v, i) => dot + v * h.approach[i]!, 0) <= 0)
        throw Error(
          'Approach must face the contact on ' + p.target + '.' + h.socket,
        )
    }
  }
  const bound = stage.layers
    .map((l) => l.target)
    .concat(stage.props.flatMap((p) => p.sections.map((s) => s.target)))
  if (new Set(bound).size !== bound.length)
    throw Error('Repeated spatial layer')
  return { stage, rig, plan }
}
function subtract(a: number[], b: number[]) {
  return a.map((v, i) => v - b[i]!)
}
export const mix = (a: number, b: number, t: number) => a + (b - a) * t
export function interval<T extends { frame: number; ease: string }>(
  keys: T[],
  f: number,
) {
  let lo = 0,
    hi = keys.length
  while (hi - lo > 1) {
    const m = (lo + hi) >> 1
    if (keys[m]!.frame <= f) lo = m
    else hi = m
  }
  const a = keys[lo]!,
    b = keys[lo + 1] ?? a
  const t = a === b ? 0 : easing(a.ease, (f - a.frame) / (b.frame - a.frame))
  return { a, b, t, lerp: (x: number, y: number) => mix(x, y, t) }
}
export function lensAt(stage: Stage, f: number): Lens {
  const { a, b, lerp } = interval(stage.camera, f)
  const p = (i: number) => lerp(a.position[i]!, b.position[i]!)
  return {
    position: [p(0), p(1), p(2)],
    yaw: lerp(a.yaw, b.yaw),
    pitch: lerp(a.pitch, b.pitch),
    roll: lerp(a.roll, b.roll),
    focal: lerp(a.focal, b.focal),
    near: lerp(a.near, b.near),
    principal: [
      lerp(a.principal[0], b.principal[0]),
      lerp(a.principal[1], b.principal[1]),
    ],
  }
}
