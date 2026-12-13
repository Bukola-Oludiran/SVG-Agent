import { XMLParser } from 'fast-xml-parser'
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
    grip: z
      .object({ target: id, start: frame, end: frame, handle: point })
      .strict()
      .optional(),
  })
  .strict()
type Point = [number, number]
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
// depends on the previous seek. SVG inputs use nested, identity-axis groups
// with document pixels matching the reference viewport. Mesh inputs use
// normalized y-up rest space, converted to document pixels for solving.
export function bakeReach(project: StudioProject, input: unknown) {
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
  } else {
    const index = new Map<
      string,
      { parents: string[]; local: boolean; documentUnits: boolean }
    >()
    type Node = Record<string, any>
    function visit(nodes: Node[], parents: string[], local: boolean) {
      for (const node of nodes) {
        const attrs = node[':@'] ?? {}
        const id = attrs['@_id']
        const valid =
          local &&
          !attrs['@_transform'] &&
          !/transform\s*:/i.test(attrs['@_style'] ?? '')
        if (id) {
          if (index.has(id)) throw Error('Duplicate part ' + id)
          index.set(id, {
            parents,
            local: valid,
            documentUnits: attrs['@_data-motion-units'] === 'document',
          })
        }
        for (const [key, value] of Object.entries(node))
          if (key !== ':@' && Array.isArray(value))
            visit(value, id ? [...parents, id] : parents, valid)
      }
    }
    visit(
      new XMLParser({
        preserveOrder: true,
        ignoreAttributes: false,
        parseAttributeValue: false,
        processEntities: false,
      }).parse(asset.source),
      [],
      true,
    )
    for (const target of ids) {
      const binding = index.get(target)
      if (!binding) throw Error('Missing target ' + target)
      if (!binding.local)
        throw Error('Action needs untransformed SVG groups in document space')
      if (
        binding.parents.some((id) =>
          current.tracks.some(
            (t) =>
              t.target === id && !['opacity', 'visible'].includes(t.property),
          ),
        )
      )
        throw Error('Animated parent needs local target conversion')
      if (target === a.lower && !binding.parents.includes(a.upper))
        throw Error('Lower group must be a child of upper group')
      if (
        grip &&
        target === grip.target &&
        (!binding.documentUnits || binding.parents.some((id) => ids.has(id)))
      )
        throw Error('Use an independent prop with data-motion-units="document"')
      if (grip && binding.parents.includes(grip.target))
        throw Error('The prop cannot own the arm')
    }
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
  const keyList = (i: 0 | 1) =>
    keys.map((k) => ({ time: k.frame, value: k.point[i], ease: k.ease }))
  const xs = keyList(0),
    ys = keyList(1)
  const failures: { frame: number; error: number }[] = []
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
    const p = solveTwoBone(chain, [sampleKeys(xs, f), sampleKeys(ys, f)])
    maxError = Math.max(maxError, p.error)
    if (p.error > a.tolerance) failures.push({ frame: f, error: p.error })
    append(upper, mesh ? -p.upper : p.upper, time, !!chain.upperLimits)
    append(lower, mesh ? -p.lower : p.lower, time, !!chain.lowerLimits)
    if (grip && x && y) {
      if (f === grip.start) {
        pickup = p.tip
        if (distance(pickup, grip.handle) > a.tolerance)
          throw Error('Grip misses handle at frame ' + f)
      }
      if (pickup && f < grip.end) {
        dx = p.tip[0] - pickup[0]
        dy = pickup[1] - p.tip[1]
      }
      x.keys.push({ time, value: dx })
      y.keys.push({ time, value: dy })
    }
  }
  if (a.required && failures.length)
    throw Error(
      'Unreachable target at frame ' +
        failures[0]!.frame +
        ' (error ' +
        failures[0]!.error +
        ' px)',
    )
  const motion: MotionSpec = {
    ...project.motion,
    previewDuration: Math.max(project.motion.previewDuration, count / fps),
    tracks: [...project.motion.tracks, upper, lower, ...(x && y ? [x, y] : [])],
  }
  compileMotion(motion)
  return {
    project: { ...project, motion },
    report: { frames: count, maxError, failures },
  }
}
