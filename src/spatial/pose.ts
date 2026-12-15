import {
  sampleBodyFoot,
  sampleBodyKeys,
  type BodyPlan,
  type BodyRig,
} from '../characters/body'
import { project, unproject, type V3, type Lens } from '../film/projection'
import { easing } from '../motion/core'
import type { Point } from '../motion/spaces'
import { interval, lensAt, mix, type Stage, type GripPolicy } from './schema'
import {
  translate,
  diff,
  orient,
  sum,
  minus,
  rotate,
  angle,
  card,
  segment,
  propFace,
  onCard,
  solveSpatialChain,
  type Placement,
} from './geometry'

type Cast = BodyRig['actors'][number]
type Role = BodyPlan['actors'][number]
type Hand = Stage['actors'][number]['hands'][number]
type Arm = Extract<Cast['limbs'][number], { kind: 'arm' }>
type Rigid = { center: V3; yaw: number; roll: number; order: number }
type Goal = {
  world: V3
  rotation: number
  contact: 'grip' | 'plant' | null
  pose?: string
  prop?: string
  handle?: string
  policy?: GripPolicy
}
export type SpatialContact = Goal & {
  actor: string
  socket: string
  actual: Point
  goal: Point
  error: number
  worldError: number
  wrist: V3
  joint: V3
  root: V3
  foreshortening: [number, number]
}
export type SpatialFrame = {
  frame: number
  lens: Lens
  centers: Record<string, V3>
  parts: Record<string, Placement>
  visible: Record<string, boolean>
  contacts: SpatialContact[]
  owners: { target: string; actor: string; socket: string }[]
}

function atDepth(keys: Stage['actors'][number]['depth'], frame: number) {
  const { a, b, lerp } = interval(keys, frame)
  return lerp(a.z, b.z)
}
function footDepth(
  foot: Role['feet'][number],
  depth: Stage['actors'][number]['feet'][number],
  f: number,
) {
  let z = depth.plant
  for (const [i, s] of foot.steps.entries()) {
    if (f <= s.start) break
    const to = depth.landings[i]!
    if (f >= s.end) z = to
    else
      return mix(z, to, easing('sine.inOut', (f - s.start) / (s.end - s.start)))
  }
  return z
}

function reach(
  plan: BodyPlan,
  lens: Lens,
  rig: BodyRig,
  stage: Stage,
  objects: Map<string, Rigid>,
  cast: Cast,
  arm: Arm,
  h: Role['hands'][number],
  binding: Hand,
  shoulder: V3,
  f: number,
): Goal {
  const p = sampleBodyKeys(h.free, f)
  const world: V3 = [
    shoulder[0] + cast.scale * cast.facing * p.point[0],
    shoulder[1] + cast.scale * p.point[1],
    shoulder[2] + (binding.freeZ ? atDepth(binding.freeZ, f) : 0),
  ]
  const rest: Goal = {
    world,
    rotation: p.angle * cast.facing - lens.roll,
    contact: null,
    pose: 'relax',
  }
  for (const g of h.grips) {
    if (f < g.start - g.reach || f >= g.end + g.release) continue
    // Reach for the interception point. Following a flying object's current
    // position would pull the arm off the shoulder before the catch.
    if (
      f < g.start &&
      plan.props.find((p) => p.target === g.prop)?.airborneUntil === g.start
    )
      return {
        ...rest,
        pose: binding.turn && g.start - f <= 2 ? 'turn' : 'open',
      }
    const { center, yaw, roll } = objects.get(g.prop)!
    const point = rig.props
      .find((p) => p.target === g.prop)!
      .handles.find((q) => q.socket === g.handle)!.point
    const policy = stage.props
      .find((p) => p.target === g.prop)!
      .handles.find((q) => q.socket === g.handle)!
    const grip = translate(center, orient([...point, 0], yaw, roll))
    const inward = orient(policy.normal, yaw, roll)
    const approach = orient(policy.approach, yaw, roll)
    const vector = minus(
      project(lens, translate(grip, inward)).point,
      project(lens, grip).point,
    )
    if (Math.hypot(...vector) < 1e-5)
      throw Error('Handle normal projects to a point on ' + g.handle)
    const local: Point = [arm.offset[0] * cast.facing, arm.offset[1]]
    if (g.start <= f && f < g.end && policy.style === 'wrap') {
      // A contact behind the wrist cannot be fixed by flipping the glove
      // through 180 degrees. The hand must come from the accessible side.
      const reach = diff(grip, shoulder)
      const alignment = reach.reduce((v, n, i) => v + n * inward[i]!, 0)
      if (alignment <= 0)
        throw Error(
          'Outward wrap on ' + cast.id + '.' + arm.socket + ' at ' + g.handle,
        )
    }
    const rotation = angle(vector) - angle(local)
    const travel = ((((rotation - rest.rotation) % 360) + 540) % 360) - 180
    const touching = f >= g.start && f < g.end
    const entering = f < g.start
    const u = touching
      ? 1
      : entering
        ? 1 - (g.start - f) / g.reach
        : 1 - (f - g.end) / g.release
    // First reach a point just outside the handle. The final third of the
    // motion follows its authored approach vector, including motion in Z.
    const outside = translate(grip, approach, -policy.clearance)
    const weight = easing('sine.inOut', Math.min(1, u / 0.7))
    const dock = easing('sine.inOut', Math.max(0, (u - 0.7) / 0.3))
    const tip = touching
      ? grip
      : u < 0.7
        ? translate(world, diff(outside, world), weight)
        : translate(outside, diff(grip, outside), dock)
    const pose = touching
      ? 'grip'
      : !entering && u > 0.7
        ? 'release'
        : u > 0.42 && binding.turn
          ? 'turn'
          : 'open'
    return {
      world: tip,
      rotation: rest.rotation + weight * travel,
      contact: touching ? 'grip' : null,
      pose,
      prop: g.prop,
      handle: g.handle,
      policy,
    }
  }
  return rest
}
export function drawingIds(arm: Arm, h: Hand, role: Role, stage: Stage) {
  const drawings = new Set(Object.values(arm.drawings))
  if (h.turn) drawings.add(h.turn)
  for (const g of role.hands.find((c) => c.socket === arm.socket)!.grips) {
    const style = stage.props
      .find((p) => p.target === g.prop)!
      .handles.find((v) => v.socket === g.handle)!.style
    if (style !== 'wrap') drawings.add(arm.drawings.grip + '-' + style)
  }
  return [...drawings]
}
export const backId = (id: string) => id + '-back'
export function poseStage(
  rig: BodyRig,
  plan: BodyPlan,
  stage: Stage,
  f: number,
): SpatialFrame {
  const lens = lensAt(stage, f)
  const centers: Record<string, V3> = Object.create(null),
    parts: Record<string, Placement> = Object.create(null),
    visible: Record<string, boolean> = Object.create(null)
  const contacts: SpatialContact[] = [],
    objects = new Map<string, Rigid>()
  for (const [i, layer] of stage.layers.entries()) {
    const pose = card(lens, layer.point, layer.scale)
    if (layer.end) {
      const other = project(lens, layer.end),
        delta = minus(other.point, pose.point)
      pose.rotation = angle(delta)
      pose.sx = Math.hypot(...delta) / 1000
      pose.sy = (other.scale * layer.scale + pose.sy) / 2
    }
    // Backdrop and floor use authored order. Furniture and other solids
    // participate in the same depth sort as the bodies and props.
    if (layer.kind === 'plane' || layer.kind === 'floor') pose.order = -1e8 + i
    parts[layer.target] = pose
  }
  const owners = stage.props
    .map((p) => {
      const cue = plan.props.find((o) => o.target === p.target)!
      const flat = sampleBodyKeys(cue.keys, f)
      const { a, b, lerp } = interval(p.depth, f)
      const yaw = lerp(a.yaw, b.yaw),
        roll = flat.angle
      const center: V3 = [...flat.point, lerp(a.z, b.z)]
      centers[p.target] = center
      const handles = rig.props
        .find((o) => o.target === p.target)!
        .handles.map((h) => h.point)
      const face = propFace(lens, center, yaw, roll, handles)
      parts[p.target] = face
      objects.set(p.target, { center, yaw, roll, order: face.order })
      for (const section of p.sections)
        parts[section.target] = propFace(
          lens,
          center,
          yaw,
          roll,
          handles,
          section.offset,
        )
      if (f < (cue.airborneUntil ?? 0)) return undefined
      const { actor, socket } = cue.owners.filter((o) => o.frame <= f).at(-1)!
      return { target: p.target, actor, socket }
    })
    .filter((owner) => owner !== undefined)
  for (const a of rig.actors) {
    const actor = stage.actors.find((s) => s.id === a.id)!,
      role = plan.actors.find((c) => c.id === a.id)!
    const root = sampleBodyKeys(role.root, f)
    const origin: V3 = [...root.point, atDepth(actor.depth, f)]
    centers[a.id] = origin
    const local = ([x, y]: Point): Point => [
      x * a.scale * a.facing,
      y * a.scale,
    ]
    const pelvis = card(lens, origin),
      torso = card(lens, origin, 1, root.angle * a.facing)
    const order = pelvis.order
    parts[a.pelvis] = pelvis
    parts[a.torso] = torso
    parts[a.head] = {
      ...pelvis,
      point: onCard(torso, local(a.neck)),
      rotation: root.head * a.facing - lens.roll,
    }
    const ground = (target: string, p: V3) => {
      const pos = card(lens, [p[0], stage.groundY, p[2]], a.scale)
      parts[target] = { ...pos, order: -1e7 + order }
    }
    if (actor.shadow) ground(actor.shadow, origin)
    for (const limb of a.limbs) {
      const base = onCard(
        limb.kind === 'arm' ? torso : pelvis,
        local(limb.base),
      )
      const pivot = unproject(lens, base, -order)
      let goal: Goal
      const socket = limb.socket
      if (limb.kind === 'arm') {
        const h = role.hands.find((h) => h.socket === socket)!
        const binding = actor.hands.find((b) => b.socket === socket)!
        goal = reach(
          plan,
          lens,
          rig,
          stage,
          objects,
          a,
          limb,
          h,
          binding,
          pivot,
          f,
        )
        const drawings = drawingIds(limb, binding, role, stage)
        const grip = limb.drawings.grip
        const style = goal.policy?.style
        const active =
          goal.pose === 'turn'
            ? binding.turn
            : goal.pose === 'grip' && style !== 'wrap'
              ? grip + '-' + style
              : limb.drawings[goal.pose as keyof Arm['drawings']]
        for (const id of drawings) {
          visible[id] = active === id
          if (binding.back) visible[backId(id)] = active === id
        }
      } else {
        const foot = role.feet.find((s) => s.socket === socket)!
        const depth = actor.feet.find((s) => s.socket === socket)!
        const p = sampleBodyFoot(foot, plan, a, f)
        goal = {
          world: [...p.point, footDepth(foot, depth, f)],
          rotation: p.angle - lens.roll,
          contact: p.contact,
        }
        if (depth.shadow) ground(depth.shadow, goal.world)
      }
      const target = project(lens, goal.world)
      const offset = rotate(local(limb.offset), goal.rotation, target.scale)
      // The boot or glove is a rigid cutout. Compute its pivot along the exact
      // target-depth plane so contact stays locked at every camera angle.
      const desired = unproject(lens, minus(target.point, offset), target.depth)
      const [upper, lower] = limb.lengths
      const lengths: Point = [upper * a.scale, lower * a.scale]
      const chain = solveSpatialChain(
        pivot,
        desired,
        lengths,
        (a.facing * limb.bend) as 1 | -1,
        limb.limits,
      )
      const joint = project(lens, chain.joint),
        tip = project(lens, chain.tip)
      const actual = sum(tip.point, offset)
      const u = segment(
        base,
        joint.point,
        lengths[0],
        (pelvis.sx + joint.scale) / 2,
        order,
      )
      const v = segment(
        joint.point,
        tip.point,
        lengths[1],
        (joint.scale + tip.scale) / 2,
        order,
      )
      parts[limb.upper] = u
      parts[limb.lower] = v
      const end: Placement = {
        point: tip.point,
        rotation: goal.rotation,
        sx: target.scale,
        sy: target.scale,
        order,
      }
      if (limb.kind === 'arm') {
        const binding = actor.hands.find((b) => b.socket === socket)!
        const z = goal.prop ? objects.get(goal.prop)!.order : order
        const rule = goal.policy?.occlusion
        if (goal.prop) end.order = z + (rule === 'behind' ? -0.02 : 0.02)
        if (binding.back)
          parts[binding.back] = {
            ...end,
            order:
              z + (rule === 'front' ? 0.01 : rule === 'behind' ? -0.03 : -0.01),
          }
      }
      parts[limb.tip] = end
      contacts.push({
        ...goal,
        socket,
        actor: a.id,
        actual,
        goal: target.point,
        error: Math.hypot(...minus(actual, target.point)),
        worldError: chain.error,
        root: pivot,
        joint: chain.joint,
        wrist: chain.tip,
        foreshortening: [u.sy / u.sx, v.sy / v.sx],
      })
    }
  }
  return { frame: f, lens, centers, parts, visible, contacts, owners }
}
