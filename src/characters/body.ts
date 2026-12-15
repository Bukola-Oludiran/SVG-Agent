import { z } from 'zod'
import { solveTwoBone } from '../motion/ik'
import {
  compileMotion,
  parseProject,
  type PropertyTrack,
  type StudioProject,
} from '../motion/core'
import { restTransform, type Point } from '../motion/spaces'
import { inspectSvg } from '../project/artwork'
import { fingerprint } from '../film/continuity/schema'

const id = z.string().regex(/^[A-Za-z_][A-Za-z0-9_.-]{0,95}$/)
const value = z.number().finite().min(-1e6).max(1e6)
const length = value.positive()
const pt = z.tuple([value, value])
const frame = z.number().int().min(0).max(14399)
const pointKey = z
  .object({
    frame,
    point: pt,
    angle: value.default(0),
    ease: z.enum(['linear', 'hold', 'sine.inOut']).default('sine.inOut'),
  })
  .strict()
const keys = z.array(pointKey).min(1).max(4096)
const joint = z
  .object({
    socket: id,
    upper: id,
    lower: id,
    tip: id,
    base: pt,
    lengths: z.tuple([length, length]),
    offset: pt,
    bend: z.union([z.literal(1), z.literal(-1)]),
    limits: z.tuple([value, value]).optional(),
  })
  .strict()
const arm = joint.extend({
  kind: z.literal('arm'),
  drawings: z.object({ relax: id, open: id, grip: id, release: id }).strict(),
})
const leg = joint.extend({ kind: z.literal('leg') })
const actor = z
  .object({
    id,
    scale: length.max(100),
    facing: z.union([z.literal(1), z.literal(-1)]),
    pelvis: id,
    torso: id,
    head: id,
    neck: pt,
    limbs: z
      .array(z.discriminatedUnion('kind', [arm, leg]))
      .min(1)
      .max(8),
  })
  .strict()
const rigSchema = z
  .object({
    version: z.literal(1),
    artHash: z.string().regex(/^[a-f0-9]{64}$/),
    actors: z.array(actor).min(1).max(8),
    props: z
      .array(
        z
          .object({
            target: id,
            handles: z
              .array(z.object({ socket: id, point: pt }).strict())
              .min(1)
              .max(16),
          })
          .strict(),
      )
      .max(12),
  })
  .strict()
const step = z
  .object({
    start: frame,
    end: frame,
    to: pt,
    lift: length,
    toe: value.default(12),
  })
  .strict()
const grip = z
  .object({
    prop: id,
    handle: id,
    start: frame,
    end: z.number().int().min(1).max(14400),
    reach: frame,
    release: frame,
  })
  .strict()
const planSchema = z
  .object({
    version: z.literal(1),
    fps: z.number().int().min(1).max(120),
    frames: z.number().int().min(1).max(14400),
    tolerance: z.number().finite().min(0).max(10).default(0.1),
    targets: z.array(z.object({ id, keys }).strict()).max(32).default([]),
    actors: z
      .array(
        z
          .object({
            id,
            root: z
              .array(pointKey.extend({ head: value.default(0) }))
              .min(1)
              .max(4096),
            feet: z
              .array(
                z
                  .object({
                    socket: id,
                    platform: id.optional(),
                    plant: pt,
                    steps: z.array(step).max(512),
                  })
                  .strict(),
              )
              .max(8),
            hands: z
              .array(
                z
                  .object({
                    socket: id,
                    free: keys,
                    grips: z.array(grip).max(512),
                  })
                  .strict(),
              )
              .max(8),
          })
          .strict(),
      )
      .min(1)
      .max(8),
    props: z
      .array(
        z
          .object({
            target: id,
            keys,
            airborneUntil: frame.optional(),
            owners: z
              .array(z.object({ frame, actor: id, socket: id }).strict())
              .min(1)
              .max(256),
          })
          .strict(),
      )
      .max(12),
  })
  .strict()

export type BodyRig = z.infer<typeof rigSchema>
export type BodyPlan = z.infer<typeof planSchema>
export type BodyPose = BodyPlan['actors'][number]['root'][number]
type Transform = { point: Point; angle: number }
type Hand = keyof z.infer<typeof arm>['drawings']
type Goal = Transform & {
  contact: 'plant' | 'grip' | null
  hand?: Hand
  handle?: string
  prop?: string
}
type Contact = {
  actor: string
  socket: string
  goal: Point
  actual: Point
  error: number
  contact: Goal['contact']
  hand?: Hand
  prop?: string
  handle?: string
}
export type BodyFrame = {
  frame: number
  parts: Record<string, Transform>
  contacts: Contact[]
  owners: { target: string; actor: string; socket: string }[]
}
export type BodyMiss = {
  frame: number
  actor: string
  socket: string
  error: number
  goal: Point
  actual: Point
}
const rad = Math.PI / 180
const add = (a: Point, b: Point): Point => [a[0] + b[0], a[1] + b[1]]
const sub = (a: Point, b: Point): Point => [a[0] - b[0], a[1] - b[1]]
const rotate = ([x, y]: Point, a: number): Point => [
  Math.cos(a * rad) * x - Math.sin(a * rad) * y,
  Math.sin(a * rad) * x + Math.cos(a * rad) * y,
]
const mix = (a: number, b: number, t: number) => a + (b - a) * t
const blend = (a: Point, b: Point, t: number): Point => [
  mix(a[0], b[0], t),
  mix(a[1], b[1], t),
]
const smooth = (u: number) => (1 - Math.cos(Math.PI * u)) / 2
const mapVector = (actor: Cast, p: Point, angle = 0): Point => {
  const [x, y] = rotate(p, angle)
  return [x * actor.facing * actor.scale, y * actor.scale]
}

function unique(ids: string[], what: string) {
  if (new Set(ids).size !== ids.length) throw Error('Duplicate ' + what)
}
function match(input: string[], expected: string[], what: string) {
  unique(input, what)
  if (
    input.length !== expected.length ||
    expected.some((x) => !input.includes(x))
  )
    throw Error('Missing or unknown ' + what)
}
function checkKeys(list: { frame: number }[], frames: number, first = 0) {
  if (
    list[0]!.frame !== first ||
    list.some(
      (k, i) => k.frame >= frames || (i > 0 && list[i - 1]!.frame >= k.frame),
    )
  )
    throw Error(
      first
        ? 'First owner must start at impact and increase inside the shot'
        : 'Keyframes must start at zero and increase inside the shot',
    )
}
function select<T extends { frame: number }>(list: T[], f: number) {
  let lo = 0,
    hi = list.length
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1
    if (list[mid]!.frame <= f) lo = mid
    else hi = mid
  }
  return lo
}
function sample(
  keys: (z.infer<typeof pointKey> & { head?: number })[],
  f: number,
) {
  const i = select(keys, f),
    a = keys[i]!,
    b = keys[i + 1] ?? a
  let t = a === b || a.ease === 'hold' ? 0 : (f - a.frame) / (b.frame - a.frame)
  if (a.ease === 'sine.inOut') t = smooth(t)
  return {
    point: blend(a.point, b.point, t),
    angle: mix(a.angle, b.angle, t),
    head: mix(a.head ?? 0, b.head ?? 0, t),
  }
}

export function parseBodyRig(input: unknown) {
  const r = rigSchema.parse(input)
  unique(
    r.actors.map((a) => a.id),
    'actor',
  )
  const ids = r.props.map((p) => p.target)
  for (const p of r.props)
    unique(
      p.handles.map((h) => h.socket),
      'handle on ' + p.target,
    )
  for (const a of r.actors) {
    unique(
      a.limbs.map((l) => l.socket),
      'socket on ' + a.id,
    )
    ids.push(a.pelvis, a.torso, a.head)
    for (const l of a.limbs) {
      ids.push(l.upper, l.lower, l.tip)
      if (l.kind === 'arm') ids.push(...Object.values(l.drawings))
      if (l.limits && l.limits[0] > l.limits[1])
        throw Error('Reversed limits on ' + l.socket)
    }
  }
  unique(ids, 'body binding')
  return r
}
export function parseBodyPlan(input: unknown) {
  const p = planSchema.parse(input)
  if (p.frames > 3600 * p.fps) throw Error('Shot exceeds one hour')
  unique(
    p.targets.map((t) => t.id),
    'moving target',
  )
  unique(
    p.actors.map((a) => a.id),
    'actor plan',
  )
  unique(
    p.props.map((x) => x.target),
    'prop plan',
  )
  for (const t of p.targets) checkKeys(t.keys, p.frames)
  for (const prop of p.props) {
    checkKeys(prop.keys, p.frames)
    checkKeys(prop.owners, p.frames, prop.airborneUntil)
  }
  for (const a of p.actors) {
    checkKeys(a.root, p.frames)
    unique(
      [...a.hands, ...a.feet].map((x) => x.socket),
      'limb plan',
    )
    for (const foot of a.feet) {
      if (foot.platform && !p.targets.some((t) => t.id === foot.platform))
        throw Error('Unknown platform ' + foot.platform)
      let last = -1
      for (const s of foot.steps) {
        if (s.start < last || s.end - s.start < 2 || s.end >= p.frames)
          throw Error('Invalid step on ' + foot.socket)
        last = s.end
      }
    }
    for (const hand of a.hands) {
      checkKeys(hand.free, p.frames)
      let last = 0
      for (const g of hand.grips) {
        if (
          g.start - g.reach < last ||
          g.start >= g.end ||
          g.end + g.release > p.frames
        )
          throw Error('Invalid or overlapping reach on ' + hand.socket)
        last = g.end + g.release
      }
    }
  }
  return p
}

type Cast = BodyRig['actors'][number]
type ActorPlan = BodyPlan['actors'][number]
function validate(rig: BodyRig, plan: BodyPlan) {
  match(
    plan.actors.map((a) => a.id),
    rig.actors.map((a) => a.id),
    'actor',
  )
  match(
    plan.props.map((a) => a.target),
    rig.props.map((a) => a.target),
    'prop',
  )
  const contacts = new Map<
    string,
    Array<{
      actor: string
      socket: string
      start: number
      end: number
      handle: string
    }>
  >()
  for (const a of rig.actors) {
    const role = plan.actors.find((r) => r.id === a.id)!
    match(
      role.feet.map((f) => f.socket),
      a.limbs.filter((l) => l.kind === 'leg').map((l) => l.socket),
      'foot socket for ' + a.id,
    )
    match(
      role.hands.map((h) => h.socket),
      a.limbs.filter((l) => l.kind === 'arm').map((l) => l.socket),
      'hand socket for ' + a.id,
    )
    for (const hand of role.hands)
      for (const g of hand.grips) {
        const p = rig.props.find((p) => p.target === g.prop)
        if (!p?.handles.some((h) => h.socket === g.handle))
          throw Error('Unknown handle ' + g.handle + ' on ' + g.prop)
        if (
          g.start <
          (plan.props.find((p) => p.target === g.prop)!.airborneUntil ?? 0)
        )
          throw Error('Grip precedes landing on ' + g.prop)
        const list = contacts.get(g.prop) ?? []
        if (
          list.some(
            (c) => c.handle === g.handle && c.start < g.end && g.start < c.end,
          )
        )
          throw Error('Conflicting grips on ' + g.handle)
        list.push({
          actor: a.id,
          socket: hand.socket,
          start: g.start,
          end: g.end,
          handle: g.handle,
        })
        contacts.set(g.prop, list)
      }
  }
  for (const p of plan.props) {
    for (const [i, key] of p.owners.entries()) {
      const end = p.owners[i + 1]?.frame ?? plan.frames
      const contact = contacts
        .get(p.target)
        ?.find(
          (c) =>
            c.actor === key.actor &&
            c.socket === key.socket &&
            c.start <= key.frame &&
            c.end > key.frame,
        )
      if (!contact || contact.end < end)
        throw Error(
          'Owner ' +
            key.actor +
            '.' +
            key.socket +
            ' needs a grip on ' +
            p.target +
            ' at frame ' +
            (contact?.end ?? key.frame),
        )
    }
  }
}

function footGoal(
  f: ActorPlan['feet'][number],
  plan: BodyPlan,
  cast: Cast,
  time: number,
): Goal {
  const surface = f.platform
    ? sample(plan.targets.find((t) => t.id === f.platform)!.keys, time)
    : { point: [0, 0] as Point, angle: 0 }
  let point = f.plant,
    angle = 0
  let contact: Goal['contact'] = 'plant'
  for (const step of f.steps) {
    if (time <= step.start) break
    if (time >= step.end) {
      point = step.to
      continue
    }
    const t = (time - step.start) / (step.end - step.start)
    const arc = Math.sin(t * Math.PI)
    point = blend(point, step.to, smooth(t))
    point[1] -= arc * step.lift
    angle = cast.facing * step.toe * Math.sin(2 * Math.PI * t)
    contact = null
    break
  }
  return {
    contact,
    point: add(surface.point, rotate(point, surface.angle)),
    angle: angle + surface.angle,
  }
}

function handGoal(
  plan: BodyPlan,
  h: ActorPlan['hands'][number],
  cast: Cast,
  root: Point,
  rig: BodyRig,
  props: Map<string, Transform>,
  time: number,
): Goal {
  const free = sample(h.free, time)
  const rest: Goal = {
    point: add(root, mapVector(cast, free.point)),
    angle: free.angle * cast.facing,
    hand: 'relax',
    contact: null,
  }
  for (const g of h.grips) {
    if (time < g.start - g.reach || time >= g.end + g.release) continue
    if (
      time < g.start &&
      plan.props.find((p) => p.target === g.prop)?.airborneUntil === g.start
    )
      return { ...rest, hand: 'open' }
    const prop = props.get(g.prop)!
    const handle = rig.props
      .find((p) => p.target === g.prop)!
      .handles.find((x) => x.socket === g.handle)!
    const goal = add(prop.point, rotate(handle.point, prop.angle))
    if (time >= g.start && time < g.end)
      return {
        point: goal,
        angle: prop.angle,
        hand: 'grip',
        contact: 'grip',
        prop: g.prop,
        handle: g.handle,
      }
    const reaching = time < g.start
    const t = reaching
      ? 1 - (g.start - time) / g.reach
      : 1 - (time - g.end) / g.release
    const weight = smooth(t)
    const hand = reaching ? 'open' : t > 0.6 ? 'release' : 'open'
    return {
      point: blend(rest.point, goal, weight),
      angle: mix(rest.angle, prop.angle, weight),
      hand,
      contact: null,
    }
  }
  return rest
}

function poseAt(rig: BodyRig, plan: BodyPlan, frame: number): BodyFrame {
  const parts: BodyFrame['parts'] = Object.create(null),
    contacts: Contact[] = []
  const props = new Map<string, Transform>()
  for (const p of plan.props) props.set(p.target, sample(p.keys, frame))
  const place = (id: string, point: Point, angle: number) => {
    parts[id] = { point, angle }
  }
  for (const a of rig.actors) {
    const role = plan.actors.find((r) => r.id === a.id)!
    const root = sample(role.root, frame)
    const at = (offset: Point, angle = 0) =>
      add(root.point, mapVector(a, offset, angle))
    place(a.pelvis, root.point, 0)
    place(a.torso, root.point, root.angle * a.facing)
    place(a.head, at(a.neck, root.angle), root.head * a.facing)
    for (const limb of a.limbs) {
      const pivot = at(limb.base, limb.kind === 'arm' ? root.angle : 0)
      const goal =
        limb.kind === 'arm'
          ? handGoal(
              plan,
              role.hands.find((h) => h.socket === limb.socket)!,
              a,
              pivot,
              rig,
              props,
              frame,
            )
          : footGoal(
              role.feet.find((f) => f.socket === limb.socket)!,
              plan,
              a,
              frame,
            )
      const offset = rotate(mapVector(a, limb.offset), goal.angle)
      const [x, y] = sub(sub(goal.point, offset), pivot)
      const [upper, lower] = limb.lengths
      const solve = solveTwoBone(
        {
          root: [0, 0],
          joint: [0, upper],
          tip: [0, upper + lower],
          bend: limb.bend,
          lowerLimits: limb.limits,
        },
        [(a.facing * x) / a.scale, y / a.scale],
      )
      const tip = add(pivot, mapVector(a, solve.tip))
      const actual = add(tip, offset)
      const error = Math.hypot(...sub(actual, goal.point))
      contacts.push({
        actor: a.id,
        socket: limb.socket,
        goal: goal.point,
        actual,
        error,
        contact: goal.contact,
        hand: goal.hand,
        prop: goal.prop,
        handle: goal.handle,
      })
      place(limb.upper, pivot, solve.upper * a.facing)
      place(
        limb.lower,
        add(pivot, mapVector(a, solve.joint)),
        (solve.upper + solve.lower) * a.facing,
      )
      place(limb.tip, tip, goal.angle)
    }
  }
  // Both hands may touch different handles. Exactly one wrist drives the
  // rigid object's position throughout each half-open ownership interval.
  const owners = plan.props.flatMap((p) => {
    if (frame < (p.airborneUntil ?? 0)) {
      const free = props.get(p.target)!
      place(p.target, free.point, free.angle)
      return []
    }
    const { actor, socket } = p.owners[select(p.owners, frame)]!
    const c = contacts.find((c) => c.actor === actor && c.socket === socket)!
    const handle = rig.props
      .find((r) => r.target === p.target)!
      .handles.find((h) => h.socket === c.handle)!
    const { angle } = props.get(p.target)!
    const point = sub(c.actual, rotate(handle.point, angle))
    place(p.target, point, angle)
    for (const other of contacts.filter((x) => x.prop === p.target)) {
      const h = rig.props
        .find((r) => r.target === p.target)!
        .handles.find((h) => h.socket === other.handle)!
      other.error = Math.max(
        other.error,
        Math.hypot(...sub(other.actual, add(point, rotate(h.point, angle)))),
      )
    }
    return { target: p.target, actor, socket }
  })
  return { frame, parts, contacts, owners }
}

function bind(base: StudioProject, rig: BodyRig) {
  if (base.asset.kind !== 'svg' || base.asset.pathRig)
    throw Error('Use a layered SVG for a body rig')
  if (fingerprint(base.asset.source) !== rig.artHash)
    throw Error('Body artwork has changed')
  const { byId, root } = inspectSvg(base.asset.source)
  const motion = compileMotion(base.motion)
  const animated = new Set(
    [...motion.tracks, ...motion.spec.presets].map((t) => t.target),
  )
  if (
    root.hasAttribute('transform') ||
    animated.has(root.getAttribute('id') ?? '')
  )
    throw Error('The outer SVG must remain untransformed and static')
  const origins = new Map<string, Point>()
  function layer(id: string, sx = 1, sy = 1) {
    const node = byId.get(id)
    if (animated.has(id)) throw Error('Motion already owns ' + id)
    if (
      !node ||
      node.localName !== 'g' ||
      node.parentNode !== root ||
      node.getAttribute('data-motion-units') !== 'document'
    )
      throw Error('Expected root group with document units on ' + id)
    const [x, b, c, y, dx, dy] = restTransform(
      node.getAttribute('transform') ?? '',
    )
    if (
      Math.abs(x - sx) > 1e-7 ||
      Math.abs(y - sy) > 1e-7 ||
      b ||
      c ||
      node.hasAttribute('display') ||
      node.hasAttribute('visibility') ||
      node.hasAttribute('transform-origin') ||
      Number(node.getAttribute('opacity') ?? 1) !== 1
    )
      throw Error('Unexpected orientation, scale or visibility on ' + id)
    origins.set(id, [dx, dy])
  }
  for (const p of rig.props) layer(p.target)
  for (const a of rig.actors) {
    for (const id of [
      a.pelvis,
      a.torso,
      a.head,
      ...a.limbs.flatMap((l) => [l.upper, l.lower, l.tip]),
    ])
      layer(id, a.facing * a.scale, a.scale)
    for (const l of a.limbs) {
      if (l.kind !== 'arm') continue
      const holder = byId.get(l.tip)!
      const ids = Object.values(l.drawings)
      for (const id of ids) {
        const d = byId.get(id)
        if (animated.has(id)) throw Error('Motion already owns ' + id)
        if (
          d?.localName !== 'g' ||
          d.parentNode !== holder ||
          d.hasAttribute('display') ||
          d.hasAttribute('visibility')
        )
          throw Error('Missing or hidden hand drawing ' + id)
      }
      for (const child of Array.from(holder.childNodes))
        if (
          child.nodeType === 1 &&
          !ids.includes((child as typeof root).getAttribute('id') ?? '')
        )
          throw Error('Fixed artwork inside hand ' + l.tip)
    }
  }
  return origins
}

function evaluate(base: StudioProject, rigInput: unknown, planInput: unknown) {
  const rig = parseBodyRig(rigInput),
    plan = parseBodyPlan(planInput)
  validate(rig, plan)
  const origins = bind(base, rig)
  if (plan.frames * origins.size > 480000)
    throw Error('Split the performance into shots')
  const misses: BodyMiss[] = []
  let maxError = 0,
    maxGrip = 0,
    maxPlant = 0,
    grips = 0,
    plants = 0
  const poses = Array.from({ length: plan.frames }, (_, i) => {
    const pose = poseAt(rig, plan, i)
    for (const c of pose.contacts) {
      maxError = Math.max(maxError, c.error)
      if (c.contact === 'plant') {
        maxPlant = Math.max(maxPlant, c.error)
        plants++
      }
      if (c.contact === 'grip') {
        maxGrip = Math.max(maxGrip, c.error)
        grips++
      }
      if (c.error > plan.tolerance + 1e-8)
        misses.push({
          frame: i,
          actor: c.actor,
          socket: c.socket,
          error: c.error,
          goal: c.goal,
          actual: c.actual,
        })
    }
    return pose
  })
  const sample = (frame: number) => {
    if (!Number.isInteger(frame) || !poses[frame])
      throw Error('Frame outside body performance')
    return structuredClone(poses[frame]!)
  }
  const report = {
    ok: !misses.length,
    revision: fingerprint([base, rig, plan]),
    frames: plan.frames,
    fps: plan.fps,
    misses,
    maxError,
    maxGrip,
    maxPlant,
    grips,
    plants,
  }
  return { rig, plan, origins, poses, report, sample }
}
export function inspectBody(base: StudioProject, rig: unknown, plan: unknown) {
  const { report, sample } = evaluate(base, rig, plan)
  return { report, sample }
}
export class UnreachableBody extends Error {
  constructor(readonly misses: BodyMiss[]) {
    const m = misses[0]!
    super(
      'Unreachable ' +
        m.actor +
        '.' +
        m.socket +
        ' at frame ' +
        m.frame +
        ' by ' +
        m.error.toFixed(3) +
        ' units',
    )
  }
}
export function bakeBody(
  base: StudioProject,
  rigInput: unknown,
  planInput: unknown,
) {
  const { rig, plan, origins, poses, report, sample } = evaluate(
    base,
    rigInput,
    planInput,
  )
  if (!report.ok) throw new UnreachableBody(report.misses)
  const tracks = new Map<string, PropertyTrack>()
  const write = (
    target: string,
    property: PropertyTrack['property'],
    raw: number,
    frame: number,
  ) => {
    const id = 'body:' + target + ':' + property
    let track = tracks.get(id)
    if (!track) {
      track = {
        target,
        property,
        id,
        steps: 0,
        keys: [],
        ...(property === 'rotation' ? { pivot: { kind: 'root' } } : {}),
      }
      tracks.set(id, track)
    }
    const value = Number(raw.toFixed(7)) || 0
    if (value !== track.keys.at(-1)?.value)
      track.keys.push({ time: frame / plan.fps, value, ease: 'hold' })
  }
  for (const { frame, parts, contacts } of poses) {
    for (const [target, { point, angle }] of Object.entries(parts)) {
      const [x, y] = sub(point, origins.get(target)!)
      write(target, 'x', x, frame)
      write(target, 'y', -y, frame)
      write(target, 'rotation', angle, frame)
    }
    for (const a of rig.actors)
      for (const l of a.limbs) {
        if (l.kind !== 'arm') continue
        const hand = contacts.find(
          (c) => c.actor === a.id && c.socket === l.socket,
        )!.hand
        for (const [key, id] of Object.entries(l.drawings))
          write(id, 'visible', Number(key === hand), frame)
      }
  }
  const project = parseProject({
    ...base,
    motion: {
      ...base.motion,
      previewDuration: Math.max(
        base.motion.previewDuration,
        plan.frames / plan.fps,
      ),
      tracks: [...base.motion.tracks, ...tracks.values()],
    },
  })
  compileMotion(project.motion)
  return { report, sample, project }
}

// Spatial shots share the M49 timing, support and ownership contracts.
export {
  sample as sampleBodyKeys,
  validate as validateBodySchedule,
  footGoal as sampleBodyFoot,
}
