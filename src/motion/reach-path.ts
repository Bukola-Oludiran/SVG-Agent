import { z } from 'zod'
import { invert, rotateAround } from '../coords/mat'
import {
  compileMotion,
  parseProject,
  type PropertyTrack,
  type StudioProject,
} from './core'
import { bakeReach, chainSchema, solveTwoBone } from './ik'
import {
  svgAncestry,
  svgChainSpace,
  svgTargetSpace,
  transformPoint,
  type Point,
} from './spaces'

const n = z.number().finite(),
  frame = z.number().int().min(0).max(35999),
  point = z.tuple([n, n]),
  name = z.string().min(1).max(128)
export const reachRig = z
  .object({
    version: z.literal(1),
    fps: frame.min(1).max(120),
    upper: name,
    lower: name,
    hand: name,
    finger: name,
    folds: z.array(name).max(64).default([]),
    chain: chainSchema,
    knuckle: point,
    pad: point,
    support: name,
    mark: point,
    axis: point,
    pressZone: n.positive().optional(),
    contacts: z.array(z.tuple([frame, frame])).min(1),
    lows: z.array(frame).min(1),
    // Project frame, fingertip in the arm plane, absolute palm angle and local curl.
    chart: z
      .array(z.tuple([frame, n, n, n, n]))
      .min(3)
      .max(2047),
  })
  .strict()
const shape = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('line') }).strict(),
  z
    .object({ kind: z.literal('curve'), handles: z.tuple([point, point]) })
    .strict(),
  z
    .object({
      kind: z.literal('drawn'),
      points: z.array(point).min(1).max(512),
    })
    .strict(),
])
const speed = n.min(0).max(2)
export const segmentSchema = z
  .object({
    start: frame,
    end: frame,
    follow: z.enum(['tip', 'wrist']),
    shape,
    startSpeed: speed,
    endSpeed: speed,
    turn: n.min(-90).max(90).default(0),
    curl: n.min(-90).max(90).default(0),
    guide: point.optional(),
  })
  .strict()
export const reachEdits = z
  .object({ version: z.literal(1), segments: z.array(segmentSchema).max(128) })
  .strict()
export type ReachRig = z.infer<typeof reachRig>
export type ReachEdits = z.infer<typeof reachEdits>
export type ReachSegment = z.infer<typeof segmentSchema>
const plus = (a: Point, b: Point): Point => [a[0] + b[0], a[1] + b[1]]
const minus = (a: Point, b: Point): Point => [a[0] - b[0], a[1] - b[1]]
const distance = (a: Point, b: Point) => Math.hypot(...minus(a, b))
const mix = (a: Point, b: Point, u: number): Point => [
  a[0] + (b[0] - a[0]) * u,
  a[1] + (b[1] - a[1]) * u,
]
const turn = (p: Point, o: Point, d: number) =>
  transformPoint(rotateAround(d, { x: o[0], y: o[1] }), p)
function fail(f: number, reason: string): never {
  throw Error('Frame ' + f + ' · ' + reason)
}
export function progress(t: number, startSpeed: number, endSpeed: number) {
  return (
    t * t * (3 - 2 * t) +
    startSpeed * t * (1 - t) * (1 - t) -
    endSpeed * t * t * (1 - t)
  )
}

// Reparameterize the path by distance. Timing handles are velocities in
// multiples of mean speed. They never alter the endpoints or the shape.
export function pathSampler(a: Point, b: Point, s: ReachSegment) {
  const shape = s.shape
  const points = [a]
  if (shape.kind === 'drawn') points.push(...shape.points)
  if (shape.kind === 'curve') {
    const [c, d] = shape.handles
    for (let i = 1; i < 128; i++) {
      const t = i / 128
      const m = mix(c, d, t)
      points.push(mix(mix(mix(a, c, t), m, t), mix(m, mix(d, b, t), t), t))
    }
  }
  points.push(b)
  const lengths = [0]
  for (let i = 1; i < points.length; i++)
    lengths.push(lengths[i - 1]! + distance(points[i - 1]!, points[i]!))
  return (t: number): Point => {
    if (t <= 0) return a
    if (t >= 1) return b
    const d = progress(t, s.startSpeed, s.endSpeed) * lengths.at(-1)!
    const i = lengths.findIndex((v) => v > d)
    if (i < 1) return b
    return mix(
      points[i - 1]!,
      points[i]!,
      (d - lengths[i - 1]!) / (lengths[i]! - lengths[i - 1]!),
    )
  }
}

function validate(r: ReachRig, edits: ReachEdits) {
  if (
    new Set([r.upper, r.lower, r.hand, r.finger, ...r.folds, r.support])
      .size !==
    5 + r.folds.length
  )
    throw Error('Use distinct joint and support IDs')
  if (r.chart.some(([f], i) => f !== r.chart[0]![0] + i))
    throw Error('Missing consecutive frame in the reference chart')
  if (Math.hypot(...r.axis) < 1e-6) throw Error('Missing press direction')
  const first = r.chart[0]![0],
    last = r.chart.at(-1)![0]
  if (r.contacts.length !== r.lows.length)
    throw Error('Each contact needs a locked impact')
  for (const [i, [a, b]] of r.contacts.entries()) {
    if (
      a <= first ||
      a >= b ||
      b > last ||
      a <= (r.contacts[i - 1]?.[1] ?? -1) ||
      r.lows[i]! < a ||
      r.lows[i]! >= b
    )
      throw Error('Invalid contact window ' + a)
  }
  for (const [i, s] of edits.segments.entries()) {
    if (s.start < first || s.end > last || s.end - s.start < 2)
      throw Error('Invalid editable range')
    if (r.contacts.some(([a, b]) => s.start + 1 < b && s.end > a))
      throw Error('Cannot replace locked contact frames')
    if (
      edits.segments
        .slice(0, i)
        .some((k) => Math.max(k.start, s.start) < Math.min(k.end, s.end))
    )
      throw Error('Overlapping path edits')
  }
}

export function planReachPath(
  source: StudioProject,
  rig: unknown,
  input: unknown,
) {
  const r = reachRig.parse(rig),
    edits = reachEdits.parse(input)
  validate(r, edits)
  if (source.asset.kind !== 'svg' || source.asset.pathRig)
    throw Error('Use an articulated rigid SVG chain')
  const motion = compileMotion(source.motion)
  const path = svgAncestry(source.asset.source)
  const moving = new Set(
    motion.tracks
      .filter((t) => !['visible', 'opacity'].includes(t.property))
      .map((t) => t.target),
  )
  for (const [child, parent] of [
    [r.hand, r.lower],
    [r.finger, r.hand],
    ...r.folds.map((f) => [f, r.upper]),
  ] as [string, string][]) {
    const nodes = path(child)
    if (
      nodes.at(-2)?.id !== parent ||
      nodes.at(-1)!.transform ||
      moving.has(child)
    )
      throw Error(
        'Use an unanimated direct child ' + child + ' under ' + parent,
      )
  }
  if (
    path(r.support).some((l) =>
      [r.upper, r.lower, r.hand, r.finger, ...r.folds].includes(l.id),
    )
  )
    throw Error('The support cannot follow the solved arm')
  const space = svgChainSpace(source.asset, motion, r.upper, r.lower)
  const support = svgTargetSpace(source.asset, motion, r.support)
  const world = (p: Point) => transformPoint(space.rest, p)
  const { root, joint, tip: wrist } = r.chain
  const a = distance(root, joint),
    b = distance(joint, wrist)
  if (Math.min(a, b) < 1e-6)
    throw Error('Singular arm · separate the joint pivots')
  const axisLength = Math.hypot(...r.axis)
  const offset = (angle: number, curl: number) =>
    minus(turn(turn(r.pad, r.knuckle, curl), wrist, angle), wrist)
  const start = r.chart[0]![0]
  const rows = r.chart.map(([frame, x, y, angle, curl]) => {
    const time = frame / r.fps
    const parent = space.at(time),
      surface = transformPoint(support.at(time), r.mark)
    const shift = minus(surface, transformPoint(support.rest, r.mark))
    const travel = (shift[0] * r.axis[0] + shift[1] * r.axis[1]) / axisLength
    const contact = r.contacts.some(([a, b]) => frame >= a && frame < b)
    const tip = contact
      ? transformPoint(invert(parent), surface)
      : ([x, y] as Point)
    return {
      frame,
      angle,
      curl,
      parent,
      surface,
      travel,
      contact,
      tip,
      wrist: minus(tip, offset(angle, curl)),
    }
  })
  const lows: number[] = []
  for (const [i, v] of rows.entries()) {
    const prev = rows[i - 1],
      next = rows[i + 1]
    if (prev && v.travel > prev.travel + 1e-5 && !v.contact)
      fail(
        v.frame,
        'The surface moves down before contact. Move the contact start earlier.',
      )
    if (
      prev &&
      next &&
      v.travel > prev.travel + 1e-5 &&
      v.travel >= next.travel - 1e-5
    )
      lows.push(v.frame)
  }
  if (lows.join() !== r.lows.join())
    throw Error('Impact frames changed. Expected ' + r.lows.join(', '))
  for (const s of edits.segments) {
    const from = rows[s.start - start]!,
      to = rows[s.end - start]!
    const sample = pathSampler(from[s.follow], to[s.follow], s)
    for (let f = s.start + 1; f < s.end; f++) {
      const v = rows[f - start]!,
        t = (f - s.start) / (s.end - s.start)
      const influence = Math.sin(Math.PI * t)
      v.angle += s.turn * influence
      v.curl += s.curl * influence
      const delta = offset(v.angle, v.curl)
      const point = sample(t)
      v.wrist = s.follow === 'tip' ? minus(point, delta) : point
      // A two-bone arm with fixed lengths has no independent elbow translation.
      // Steer the free wrist around the shoulder, preserving the chosen bend.
      if (s.guide) {
        const { joint: elbow } = solveTwoBone(r.chain, v.wrist)
        const direction = (p: Point) =>
          Math.atan2(p[1] - root[1], p[0] - root[0])
        if (distance(s.guide, root) < 1e-5)
          fail(
            f,
            'Elbow guide at shoulder. Move the guide away from the shoulder.',
          )
        const diff = direction(s.guide) - direction(elbow)
        const adjust =
          (Math.atan2(Math.sin(diff), Math.cos(diff)) * 180) / Math.PI
        v.wrist = turn(v.wrist, root, adjust * influence)
      }
      v.tip = plus(v.wrist, delta)
    }
  }
  const planned = rows.map((v) => {
    const d = distance(v.wrist, root)
    const excess = Math.max(d - a - b, Math.abs(a - b) - d)
    if (excess > 1e-5)
      fail(
        v.frame,
        'Unreachable by ' +
          excess.toFixed(2) +
          ' px. Move the path toward the reachable ring or move the torso.',
      )
    if (Math.abs(excess) < 1e-5)
      fail(v.frame, 'Singular elbow. Shorten or open the reach slightly.')
    const pose = solveTwoBone(r.chain, v.wrist)
    if (pose.error > 0.001)
      fail(v.frame, 'Joint limit. Adjust the elbow guide or move the torso.')
    const goal = transformPoint(v.parent, v.wrist)
    const tip = transformPoint(v.parent, v.tip)
    if (!v.contact && r.pressZone) {
      const [dx, dy] = minus(tip, v.surface)
      const across = Math.abs(dx * r.axis[1] - dy * r.axis[0]) / axisLength
      const depth = (dx * r.axis[0] + dy * r.axis[1]) / axisLength
      if (across <= r.pressZone && depth >= -1e-5)
        fail(
          v.frame,
          'Tip passes the contact plane. Lift the free path away from the button.',
        )
    }
    return {
      ...v,
      goal,
      documentTip: tip,
      elbow: pose.joint,
      root,
      gap: distance(tip, v.surface),
    }
  })
  const keys = planned.map((v) => ({ frame: v.frame, point: v.goal }))
  if (start > 0) keys.unshift({ frame: 0, point: keys[0]!.point })
  // The project may have an animated pre-roll outside this shot. Validate every
  // in-shot goal above and reject any in-shot solver error below.
  const action = {
    id: 'path',
    upper: r.upper,
    lower: r.lower,
    fps: r.fps,
    chain: {
      ...r.chain,
      root: world(root),
      joint: world(joint),
      tip: world(wrist),
    },
    keys,
    required: false,
    tolerance: 0.001,
  }
  const { project, report } = bakeReach(source, action)
  const miss = report.failures.find((v) => v.frame >= start)
  if (miss) fail(miss.frame, miss.suggestion)
  const rotations = [r.upper, r.lower].map((id) =>
    project.motion.tracks.find(
      (t) => t.target === id && t.property === 'rotation',
    )!,
  )
  const angles = (i: number, f: number) => rotations[i]!.keys[f]!.value
  const rotation = (
    target: string,
    pivot: Point,
    value: (v: (typeof planned)[number]) => number,
  ): PropertyTrack => {
    const [x, y] = world(pivot)
    return {
      id: 'path-' + target + '-rotation',
      target,
      property: 'rotation',
      pivot: { kind: 'point', space: 'document', x, y },
      keys: planned.map((v) => ({ time: v.frame / r.fps, value: value(v) })),
    }
  }
  project.motion.tracks.push(
    rotation(
      r.hand,
      wrist,
      (v) => v.angle - angles(0, v.frame) - angles(1, v.frame),
    ),
    rotation(r.finger, r.knuckle, (v) => v.curl),
    ...r.folds.map((id, i) =>
      rotation(
        id,
        joint,
        (v) => (angles(1, v.frame) * (i + 1)) / r.folds.length,
      ),
    ),
  )
  return { project: parseProject(project), rows: planned, action, lows }
}
