import { IDENT, invert } from '../coords/mat'
import { svgChainSpace, transformPoint, type Point } from './spaces'
import { z } from 'zod'
import {
  compileMotion,
  sampleKeys,
  type MotionSpec,
  type PropertyTrack,
  type StudioProject,
} from './core'
import { easingNames } from './schema'
import { normalizedToPixel } from './rig'

const n = z.number().finite()
const point = z.tuple([n, n])
const limits = z
  .tuple([n, n])
  .refine(([min, max]) => min <= max, 'Reversed joint limits')
const frame = n.int().min(0).max(35999)
const id = z.string().min(1)
export const chainSchema = z
  .object({
    root: point,
    joint: point,
    tip: point,
    bend: z.union([z.literal(-1), z.literal(1)]),
    upperLimits: limits.optional(),
    lowerLimits: limits.optional(),
  })
  .strict()
export const actionSchema = z
  .object({
    id,
    upper: id,
    lower: id,
    chain: chainSchema,
    fps: n.int().min(1).max(120),
    required: z.boolean().default(true),
    tolerance: n.min(0).default(0.5),
    keys: z
      .array(
        z
          .object({ frame, point, ease: z.enum(easingNames).optional() })
          .strict(),
      )
      .min(2)
      .max(2048),
    plants: z
      .array(z.object({ start: frame, end: frame, point }).strict())
      .max(128)
      .optional(),
    grip: z
      .object({
        target: id,
        start: frame,
        end: frame,
        handle: point,
        rotateWithWrist: z.boolean().optional(),
      })
      .strict()
      .optional(),
  })
  .strict()
type Chain = z.infer<typeof chainSchema>
export type ReachAction = z.input<typeof actionSchema>
const rad = Math.PI / 180
const angle = (a: Point, b: Point) => Math.atan2(b[1] - a[1], b[0] - a[0]) / rad
const distance = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1])
const clamp = (x: number, lo: number, hi: number) =>
  Math.min(hi, Math.max(lo, x))
const wrap = (x: number) => x - 360 * Math.floor((x + 180) / 360)
const extend = (a: Point, r: number, x: number): Point => [
  a[0] + Math.cos(x * rad) * r,
  a[1] + Math.sin(x * rad) * r,
]

// Coordinates are expressed in the chain's rest plane. Both angles are
// offsets from the authored pose, including the parent's rotation at the elbow.
export function solveTwoBone(input: Chain, goal: Point) {
  const chain = chainSchema.parse(input)
  point.parse(goal)
  const { root, joint, tip, bend, upperLimits, lowerLimits } = chain
  const a = distance(root, joint),
    b = distance(joint, tip),
    d = distance(root, goal)
  if (Math.min(a, b) < 1e-8) throw Error('Zero-length IK segment')
  const base = angle(root, joint),
    rest = wrap(angle(joint, tip) - base)
  const elbow =
    (bend * Math.acos(clamp((d * d - a * a - b * b) / (2 * a * b), -1, 1))) /
    rad
  const lower = clamp(
    wrap(elbow - rest),
    ...(lowerLimits ?? ([-180, 180] as Point)),
  )
  const flex = (rest + lower) * rad
  const direction = d < 1e-10 ? base : angle(root, goal)
  const offset =
    Math.hypot(a + b * Math.cos(flex), b * Math.sin(flex)) < 1e-9
      ? 0
      : Math.atan2(b * Math.sin(flex), a + b * Math.cos(flex)) / rad
  const upper = clamp(
    wrap(direction - offset - base),
    ...(upperLimits ?? ([-180, 180] as Point)),
  )
  const hinge = extend(root, a, base + upper)
  const end = extend(hinge, b, base + upper + rest + lower)
  return { upper, lower, joint: hinge, tip: end, error: distance(goal, end) }
}

// Bake in chronological order only once. Seeking a generated track never
// depends on the previous seek. Only bakeReach can publish tracks.
// inspectReach also reports invalid contacts so the editor can show the miss.
export interface ReachPose {
  frame: number
  root: Point
  joint: Point
  tip: Point
  goal: Point
  error: number
  contact: 'grip' | 'plant' | null
}
function evaluateReach(
  project: StudioProject,
  input: unknown,
  inspect: boolean,
) {
  const a = actionSchema.parse(input)
  const { keys, chain, grip, fps } = a,
    asset = project.asset
  if (
    keys[0]!.frame !== 0 ||
    keys.some((k, i) => i > 0 && k.frame <= keys[i - 1]!.frame)
  )
    throw Error('Begin at frame zero and increase key times')
  const count = keys.at(-1)!.frame + 1
  if (count / fps > 3600) throw Error('Action exceeds timeline limit')
  if (grip && (grip.end <= grip.start || grip.end > count))
    throw Error('Invalid grip interval')
  const plants = [...(a.plants ?? [])].sort((x, y) => x.start - y.start)
  for (const [i, p] of plants.entries()) {
    if (p.end <= p.start || p.end > count)
      throw Error('Invalid plant interval at frame ' + p.start)
    if (i > 0 && plants[i - 1]!.end > p.start)
      throw Error('Conflicting plants at frame ' + p.start)
    if (grip && p.start < grip.end && grip.start < p.end)
      throw Error(
        'Plant conflicts with grip at frame ' + Math.max(p.start, grip.start),
      )
  }
  const current = compileMotion(project.motion)
  if (project.motion.steps)
    throw Error(
      'Bake in continuous time. Stepped playback changes contact times.',
    )
  const ids = new Set([a.upper, a.lower, ...(grip ? [grip.target] : [])])
  if (ids.size !== (grip ? 3 : 2)) throw Error('Use distinct action targets')
  for (const t of current.tracks)
    if (ids.has(t.target) && !['opacity', 'visible'].includes(t.property))
      throw Error('Action conflicts with ' + t.id)
  for (const p of current.spec.presets)
    if (p.verb === 'blink' && ids.has(p.target))
      throw Error('Action conflicts with ' + p.id)
  if (asset.kind === 'mesh') {
    const part = asset.parts.find((p) => p.bones.some((b) => b.id === a.upper))
    const upper = part?.bones.find((b) => b.id === a.upper),
      lower = part?.bones.find((b) => b.id === a.lower)
    if (
      !upper ||
      !lower ||
      lower.parent !== upper.id ||
      upper.parent ||
      part?.parent
    )
      throw Error('Expected a root two-bone chain on an ungrouped mesh')
    if (grip) throw Error('Mesh prop attachment requires composed landmarks')
    const px = (p: Point) => normalizedToPixel(...p, asset.width, asset.height)
    if (
      [
        distance(px(upper.pivot), chain.root),
        distance(px(upper.tip), chain.joint),
        distance(px(lower.pivot), chain.joint),
        distance(px(lower.tip), chain.tip),
      ].some((d) => d > 1e-4)
    )
      throw Error('Action landmarks disagree with mesh rest pose')
    if (
      current.tracks.some(
        (t) =>
          t.target === part?.id && !['opacity', 'visible'].includes(t.property),
      )
    )
      throw Error('Moving mesh parent needs local target conversion')
  }
  const space =
    asset.kind === 'svg'
      ? svgChainSpace(asset, current, a.upper, a.lower, grip?.target)
      : { rest: IDENT, at: () => IDENT }
  const local = (v: Point) => transformPoint(invert(space.rest), v)
  const localChain = {
    ...chain,
    root: local(chain.root),
    joint: local(chain.joint),
    tip: local(chain.tip),
  }
  const track = (
    target: string,
    property: PropertyTrack['property'],
    pivot?: Point,
  ): PropertyTrack => ({
    id: a.id + '-' + target + '-' + property,
    target,
    property,
    keys: [],
    ...(pivot
      ? {
          pivot: { kind: 'point', space: 'document', x: pivot[0], y: pivot[1] },
        }
      : {}),
  })
  const mesh = asset.kind === 'mesh'
  const upper = track(
    a.upper,
    mesh ? 'angle' : 'rotation',
    mesh ? undefined : chain.root,
  )
  const lower = track(
    a.lower,
    mesh ? 'angle' : 'rotation',
    mesh ? undefined : chain.joint,
  )
  const x = grip && track(grip.target, 'x'),
    y = grip && track(grip.target, 'y')
  const spin =
    grip?.rotateWithWrist && track(grip.target, 'rotation', grip.handle)
  const keyList = (i: 0 | 1) =>
    keys.map((k) => ({ time: k.frame, value: k.point[i], ease: k.ease }))
  const xs = keyList(0),
    ys = keyList(1)
  const poses: ReachPose[] = []
  type Miss = {
    frame: number
    error: number
    reason: 'grip' | 'plant' | 'reach'
    suggestion: string
  }
  const failures: Miss[] = []
  let spinValue = 0,
    previousAngle = 0,
    plantIndex = 0,
    maxPlantError = 0,
    pickupError: number | undefined
  const contactRequired = (f: Miss) => f.reason !== 'reach' || a.required
  let maxError = 0,
    pickup: Point | undefined,
    dx = 0,
    dy = 0
  const append = (
    track: PropertyTrack,
    v: number,
    time: number,
    limited: boolean,
  ) => {
    const prior = track.keys.at(-1)
    const value = prior && !limited ? prior.value + wrap(v - prior.value) : v
    track.keys.push({ time, value })
  }
  for (let f = 0; f < count; f++) {
    const time = f / fps
    while (plants[plantIndex] && plants[plantIndex]!.end <= f) plantIndex++
    const pin = plants[plantIndex],
      planted = pin && f >= pin.start
    const held = grip && f >= grip.start && f < grip.end
    const goal: Point = planted
      ? pin.point
      : [sampleKeys(xs, f), sampleKeys(ys, f)]
    const parent = space.at(time)
    const p = solveTwoBone(localChain, transformPoint(invert(parent), goal))
    const tip = transformPoint(parent, p.tip),
      joint = transformPoint(parent, p.joint)
    const error = distance(goal, tip)
    if (!Number.isFinite(error)) throw Error('Non-finite pose at frame ' + f)
    if (
      inspect ||
      f === 0 ||
      f === count - 1 ||
      f === Math.floor(count / 2) ||
      f === grip?.start ||
      f === grip?.end ||
      (error > a.tolerance && !failures.length)
    )
      poses.push({
        frame: f,
        root: transformPoint(parent, localChain.root),
        joint,
        tip,
        goal,
        error,
        contact: planted ? 'plant' : held ? 'grip' : null,
      })
    maxError = Math.max(maxError, error)
    if (planted) maxPlantError = Math.max(maxPlantError, error)
    if (error > a.tolerance)
      failures.push({
        frame: f,
        error,
        reason: planted ? 'plant' : 'reach',
        suggestion: planted
          ? 'Move the body closer to the planted point or relax the joint limits.'
          : 'Move the target closer or relax the joint limits.',
      })
    append(upper, mesh ? -p.upper : p.upper, time, !!chain.upperLimits)
    append(lower, mesh ? -p.lower : p.lower, time, !!chain.lowerLimits)
    if (grip && x && y) {
      if (f === grip.start) {
        pickup = tip
        previousAngle = angle(joint, tip)
        pickupError = distance(tip, grip.handle)
        maxError = Math.max(maxError, pickupError)
        if (pickupError > a.tolerance)
          failures.push({
            frame: f,
            error: pickupError,
            reason: 'grip',
            suggestion:
              'Place the target on the prop handle at the pickup frame.',
          })
      }
      if (pickup && f < grip.end) {
        dx = tip[0] - pickup[0]
        dy = pickup[1] - tip[1]
        const now = angle(joint, tip)
        spinValue += wrap(now - previousAngle)
        previousAngle = now
      }
      if (spin) spin.keys.push({ time, value: spinValue })
      x.keys.push({ time, value: dx })
      y.keys.push({ time, value: dy })
    }
  }
  const blocked = failures.find(contactRequired)
  if (!inspect && blocked) {
    const reason =
      blocked.reason === 'grip'
        ? 'Grip misses handle'
        : blocked.reason === 'plant'
          ? 'Unreachable plant'
          : 'Unreachable target'
    throw Error(
      reason +
        ' at frame ' +
        blocked.frame +
        ' (error ' +
        blocked.error +
        ' px). ' +
        blocked.suggestion,
    )
  }
  const report = {
    frames: count,
    maxError,
    failures,
    canBake: !blocked,
    ...(plants.length ? { maxPlantError } : {}),
    ...(grip ? { pickupError } : {}),
    preview: poses.filter((p) =>
      [
        0,
        count - 1,
        Math.floor(count / 2),
        grip?.start,
        grip?.end,
        failures[0]?.frame,
      ].includes(p.frame),
    ),
  }
  const motion: MotionSpec = {
    ...project.motion,
    previewDuration: Math.max(project.motion.previewDuration, count / fps),
    tracks: [
      ...project.motion.tracks,
      upper,
      lower,
      ...(x && y ? [x, y] : []),
      ...(spin ? [spin] : []),
    ],
  }
  compileMotion(motion)
  return {
    project: { ...project, motion },
    report,
    poses,
  }
}

export function inspectReach(project: StudioProject, input: unknown) {
  const {
    report,
    poses,
    project: preview,
  } = evaluateReach(project, input, true)
  return { report, poses, previewMotion: preview.motion }
}
export function bakeReach(project: StudioProject, input: unknown) {
  const { project: baked, report } = evaluateReach(project, input, false)
  return { project: baked, report }
}
