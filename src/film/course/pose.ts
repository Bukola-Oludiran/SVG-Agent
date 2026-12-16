import { drape } from './ribbon'
import { solveTwoBone } from '../../motion/ik'
import {
  channel,
  clamp,
  smooth,
  add,
  lerp,
  mix,
  type XY,
  type Course,
} from './plan'
import { feet, type Foot, type Moment, world, choreograph } from './locomotion'

export type Leg = {
  root: XY
  hinge: XY
  ankle: XY
  pad: XY
  angle: number
  error: number
  front: boolean
  far: boolean
  support?: string
  wall?: boolean
}
export interface Pose extends Moment {
  head: XY
  angle: number
  face: string
  tailPoints: XY[]
  ribbon?: XY[]
  legs: Record<Foot, Leg>
}
const radians = Math.PI / 180
function solve(m: Moment, id: Foot): Leg {
  const front = id === 'fore' || id === 'farFore',
    far = id === 'farFore' || id === 'farRear'
  const root = front ? m.shoulder : m.hip,
    { point: p, support, wall } = m.feet[id]
  const dx = p[0] - root[0]
  // The hind metatarsal folds under the body. It points back along the
  // direction of thrust on extension. Keep that third segment explicit.
  const distance = Math.hypot(dx, p[1] - root[1])
  const ax = mix(
    clamp(-15 - 0.68 * dx, support ? -19 : -23.6, 24.8),
    clamp((-dx * 25) / Math.max(1, distance), -24.9, 24.9),
    smooth((distance - 60) / 24),
  )
  const offset: XY = wall
    ? [-21, -10]
    : front
      ? [clamp(-5 - 0.085 * dx, -10, 7), -8]
      : [ax, -Math.sqrt(25 ** 2 - ax ** 2)]
  const a = front ? 26 : 29,
    b = front ? 29 : 31
  const goal = add(p, offset)
  if (!support && front)
    goal[1] = Math.max(
      goal[1],
      root[1] + Math.min(clamp(16 - 0.32 * dx, 2, 23), -root[1] - 14),
    )
  const leg = solveTwoBone(
    {
      root,
      joint: add(root, [a, 0]),
      tip: add(root, [a + b, 0]),
      bend: front ? -1 : 1,
    },
    goal,
  )
  const pad: XY = [leg.tip[0] - offset[0], leg.tip[1] - offset[1]]
  const dangling = front
    ? clamp(18 - 0.18 * dx, 5, 36)
    : mix(clamp(-dx * 0.9, -8, 56), 145, smooth((-dx - 35) / 38))
  return {
    root,
    hinge: leg.joint,
    ankle: leg.tip,
    pad,
    angle: wall ? -90 : support ? 0 : dangling * clamp(Math.abs(p[1]) / 14),
    error: Math.hypot(pad[0] - p[0], pad[1] - p[1]),
    front,
    far,
    support,
    wall,
  }
}

function tail(plan: Course, rows: Moment[], m: Moment) {
  const start = add(m.hip, [-12, -7]),
    out = [start]
  const f = m.frame,
    lift = channel(plan.tailLift, f)
  for (let i = 1; i <= 10; i++) {
    const u = (i - 0.5) / 10
    const lag = rows[Math.max(0, f - Math.round(u * 6))]!
    const idle = smooth(
      [0, 1, 2, 3, 4, 5].filter(
        (d) => rows[Math.max(0, lag.frame - d)]!.phase === 'hold',
      ).length / 6,
    )
    const curl = channel(plan.curl, lag.frame) + mix(12, 96, idle)
    const wave = Math.sin(0.17 * lag.frame - 4 * u) * 15 * u
    // Delay the bend towards the tip. Position is integrated from the current
    // pelvis so a retime or a reverse seek cannot tear off the tail.
    const angle =
      (mix(m.tail, lag.tail, u) + lift + wave + (u * u - 0.26) * curl) * radians
    const r = 10.5 * plan.body.tail
    const next = add(out[i - 1]!, [-r * Math.cos(angle), -r * Math.sin(angle)])
    const [x] = world(plan, m.origin, next)
    const surface = plan.surfaces.find((s) => x >= s.left && x <= s.right)
    if (surface)
      next[1] = Math.min(
        next[1],
        (surface.y - m.origin[1]) / plan.body.scale - 8,
      )
    out.push(next)
  }
  return out
}

// Corrections ride the selected event through retimes. Refuse to override a
// pin, even for a single frame at the edge of a correction's falloff.
function accents(plan: Course, rows: Moment[]) {
  const heads = rows.map((): XY => [0, 0])
  for (const k of plan.accents) {
    const beat = plan.beats.find((b) => b.id === k.beat)
    if (
      !beat ||
      (k.at !== 'until' && !(beat.kind === 'climb' || beat.kind === 'leap'))
    )
      throw Error('Unknown event ' + k.beat + '.' + k.at)
    const mid =
      (k.at === 'until' ? beat.until : 'land' in beat ? beat[k.at] : 0) +
      k.offset
    if (!rows[mid]) throw Error('Correction outside course: ' + k.beat)
    for (
      let f = Math.max(0, mid - k.radius + 1);
      f <= Math.min(rows.length - 1, mid + k.radius - 1);
      f++
    ) {
      const row = rows[f]!,
        w = smooth(1 - Math.abs(f - mid) / k.radius)
      const apply = (v: XY, d: XY) => add(v, [d[0] * w, d[1] * w])
      row.pitch += (k.pitch ?? 0) * w
      row.arch += (k.arch ?? 0) * w
      if (k.hip) row.hip = apply(row.hip, k.hip)
      if (k.shoulder) row.shoulder = apply(row.shoulder, k.shoulder)
      if (k.head) heads[f] = apply(heads[f]!, k.head)
      for (const id of feet)
        if (k.roll?.[id] !== undefined) {
          const target = row.feet[id]
          if (target.support)
            throw Error('Cannot rotate planted ' + id + ' at frame ' + f)
          target.roll = [k.roll[id]!, w]
        }
      for (const id of feet)
        if (k[id]) {
          const target = row.feet[id]
          if (target.support)
            throw Error('Cannot offset planted ' + id + ' at frame ' + f)
          target.point = apply(target.point, k[id]!)
        }
    }
  }
  return heads
}

export function poseCourse(plan: Course): Pose[] {
  const rows = choreograph(plan),
    offsets = accents(plan, rows)
  let face = 'head',
    slot = 0
  const poses = rows.map((m) => {
    const f = m.frame
    if (plan.faces[slot]?.frame === f) face = plan.faces[slot++]!.head
    const fore = solve(m, 'fore'),
      farFore = solve(m, 'farFore'),
      rear = solve(m, 'rear'),
      farRear = solve(m, 'farRear')
    const head = add(add(m.shoulder, offsets[f]!), [
      25 + (20 - m.neck) * 0.18,
      -m.neck - 5,
    ])
    const angle = m.pitch + channel(plan.gaze, f)
    return {
      ...m,
      head,
      angle,
      face,
      legs: { fore, farFore, rear, farRear },
      tailPoints: tail(plan, rows, m),
    }
  })
  for (const [i, row] of poses.entries())
    for (const id of feet) {
      const leg = row.legs[id]
      if (leg.support) continue
      const distance = [1, 2].find(
        (d) => poses[i - d]?.legs[id].wall || poses[i + d]?.legs[id].wall,
      )
      if (distance) leg.angle = mix(leg.angle, -90, 1 - distance / 3)
      const roll = row.feet[id].roll
      if (roll) leg.angle = mix(leg.angle, ...roll)
    }
  drape(plan, poses)
  return poses
}
export function focus(p: Pose): XY {
  return lerp(p.hip, p.shoulder, 0.62)
}
export function landmarks(row: Pose) {
  return [row.head, row.hip, row.shoulder, ...feet.map((k) => row.legs[k].pad)]
}
