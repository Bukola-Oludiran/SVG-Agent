import { z } from 'zod'
import { solveTwoBone } from '../motion/ik'
import type { Point } from '../motion/spaces'
import { bodyKey, step, reach, release } from './body-actions'
import type { BodyFrame } from './body'

const range = (min: number, max: number) =>
  z.number().finite().min(min).max(max)
const direction = z
  .object({
    brace: range(0, 40),
    drop: range(0, 24),
    delay: range(0, 9).int(),
    lift: range(14, 33).int(),
    settle: range(0, 15),
    lean: range(-12, 8),
  })
  .strict()
export const weightPlan = z
  .object({
    version: z.literal(1),
    load: z.tuple([range(-72, 72), range(-61, 61)]),
    receiverScale: range(0.8, 0.92),
    meet: range(97, 104).int(),
    pass: range(105, 113).int(),
    letGo: range(114, 120).int(),
    takes: z.tuple([direction, direction]),
  })
  .strict()
export type WeightPlan = z.infer<typeof weightPlan>
export type Support = 'planted' | 'rolling' | 'airborne' | 'released'
export const fps = 24,
  frames = 144,
  liftOff = 56,
  floor = 461
const mix = (a: number, b: number, t: number) => a + (b - a) * t
export const smooth = (f: number, a: number, b: number) =>
  0.5 - 0.5 * Math.cos(Math.PI * Math.min(1, Math.max(0, (f - a) / (b - a))))
const p = (x: number, y: number): Point => [x, y]
const move = (a: Point, b: Point, t: number) =>
  p(mix(a[0], b[0], t), mix(a[1], b[1], t))
const distance = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1])
type Key = [number, number, number, number?, number?]
function pose(f: number, rows: Key[]) {
  const keys = rows.map(([i, x, y, a, h]) => bodyKey(i, [x, y], a, h))
  const j = keys.findIndex((k) => k.frame > f)
  if (j === -1) return keys.at(-1)!
  const a = keys[j - 1]!,
    b = keys[j]!,
    t = smooth(f, a.frame, b.frame)
  return bodyKey(
    f,
    move(a.point, b.point, t),
    mix(a.angle, b.angle, t),
    mix(a.head, b.head, t),
  )
}
function bone(
  root: Point,
  target: Point,
  bend: 1 | -1,
  a: number,
  b: number,
  depth: number,
) {
  const joint = p(root[0] + a * depth, root[1]),
    tip = p(joint[0] + b * depth, root[1])
  const solved = solveTwoBone({ root, joint, tip, bend }, target)
  return {
    root,
    hinge: solved.joint,
    end: solved.tip,
    target,
    lengths: [a, b] as Point,
    depth,
  }
}
function foot(f: number, from: number, steps: ReturnType<typeof step>[]) {
  let x = from,
    y = 0,
    angle = 0,
    pivot = 0,
    state: Support = 'planted'
  for (const s of steps) {
    if (f <= s.start) break
    if (f >= s.end) {
      x = s.to[0]
      continue
    }
    const t = smooth(f, s.start + 2, s.end - 2)
    x = mix(x, s.to[0], t)
    y = -s.lift * Math.sin(t * Math.PI)
    angle =
      s.toe * Math.sin(((Math.PI * (f - s.start)) / (s.end - s.start)) * 2)
    state = t === 0 || t === 1 ? 'rolling' : 'airborne'
    pivot = t === 0 ? 33 : t === 1 ? -16 : 0
    break
  }
  const r = (angle * Math.PI) / 180
  const at = (u: number, v: number) =>
    p(
      x + pivot + (u - pivot) * Math.cos(r) - v * Math.sin(r),
      y + (u - pivot) * Math.sin(r) + v * Math.cos(r),
    )
  return {
    state,
    angle,
    sole: at(0, 0),
    ankle: at(0, -21),
    heel: at(-16, 0),
    toe: at(33, 0),
    pivot: at(pivot, 0),
  }
}
// All joints live in each actor's drawing plane. Mirror and scale only at the stage boundary.
export function liftFrame(
  plan: WeightPlan,
  take: 0 | 1,
  f: number,
  reverse = false,
) {
  if (!Number.isInteger(f) || f < 0 || f >= frames) throw Error('Outside shot')
  const { brace, drop, delay, lift, settle, lean } = plan.takes[take]
  const up = 55 + lift
  const box = pose(f, [
    [0, 410, 400],
    [55, 410, 400],
    [up, 379, 287],
    [up + 7, 391, 287 + settle],
    [98, 446, 310],
    [plan.pass, 446, 310],
    [plan.pass + 7, 446, 310 + settle],
    [135, 477, 305],
  ])
  // The smaller courier can lead a second blocking pass. Keep the parcel full size.
  if (reverse)
    box.point = p(
      430 - (box.point[0] - 410) * plan.receiverScale,
      400 - (400 - box.point[1]) * plan.receiverScale,
    )
  const [bx, by] = box.point
  const parcel = {
    center: box.point,
    width: 144,
    height: 122,
    load: p(bx + plan.load[0], by + plan.load[1]),
  }
  const owners: BodyFrame['owners'] =
    f < liftOff
      ? []
      : [
          {
            target: 'parcel',
            actor: f < plan.pass ? 'sender' : 'receiver',
            socket: 'near',
          },
        ]
  function actor(second: boolean) {
    const id = second ? 'receiver' : 'sender',
      scale = second !== reverse ? plan.receiverScale : 1,
      dir = second !== reverse ? -1 : 1,
      base = reverse ? (second ? 209 : 502 + 123 * scale) : second ? 620 : 215
    const world = ([x, y]: Point) =>
      p(base + x * scale * dir, floor + y * scale)
    const grip = second
      ? reach('parcel', 'right', plan.meet, 20, frames)
      : release(reach('parcel', 'left', 36, 24, plan.letGo), plan.letGo, 18)
    const approach = smooth(f, grip.start - grip.reach, grip.start),
      leave = second ? 0 : smooth(f, grip.end, grip.end + grip.release)
    const hold = approach - leave,
      wrap =
        smooth(f, grip.start - 7, grip.start) -
        (second ? 0 : smooth(f, grip.end - 1, grip.end + 5))
    const contact: Support =
      f < grip.start ? 'airborne' : f < grip.end ? 'planted' : 'released'
    const body = second
      ? pose(f, [
          [0, 0, -161, 0, 10],
          [37, -4, -158, -2, 14],
          [69, 0, -161, 0, 4],
          [plan.meet, 10, -151, 14, 12],
          [plan.pass, 10, -151, 14, 12],
          [plan.pass + 7, 6, -151 + settle, 16, 22],
          [135, -8, -162, 3, 5],
        ])
      : pose(f, [
          [0, 0, -162, 1, 14],
          [12, 4, -158, 8, 21],
          [36, -6, -113, 38, 24],
          [43, -6, -113, 38, 24],
          [55, -6 - drop * 0.34, -113 + drop, 38, 19],
          [up, 5, -155, lean, 6],
          [up + 7, 12, -155 + settle, lean + 5, 10],
          [98, 43, -145, 17, 9],
          [plan.letGo, 43, -145, 17, 9],
          [136, 24, -161, 0, 2],
        ])
    const hip = body.point
    const lag = second ? 0 : delay * (smooth(f, 53, 60) - smooth(f, 60, up))
    const tilt = body.angle + lag * 1.6,
      r = (tilt * Math.PI) / 180
    const shoulder = p(
      hip[0] + 95 * Math.sin(r),
      hip[1] - 95 * Math.cos(r) + lag * 1.2,
    )
    const feet = [
      foot(
        f,
        -30,
        second
          ? []
          : [
              ...(brace ? [step(8, 23, [-30 - brace, 0], 15)] : []),
              step(91, 103, [1, 0], 16),
            ],
      ),
      foot(f, 43, second ? [] : [step(78, 91, [77, 0], 18)]),
    ]
    const legs = feet.map((ft, i) =>
      bone(
        p(hip[0] + (i ? 12 : -12), hip[1]),
        ft.ankle,
        1,
        77,
        78,
        i ? 0.985 : 1,
      ),
    )
    const arms = [0, 1].map((i) => {
      const root = p(shoulder[0] + (i ? 17 : -6), shoulder[1] + (i ? -3 : 2))
      const free = p(root[0] + (i ? 48 : 14), root[1] + (i ? 124 : 142))
      const goal = p(
        ((bx - dir * 72 - base) * dir) / scale - 20 + i * 30,
        (by - floor) / scale - 3 - i * 18,
      )
      return bone(root, move(free, goal, hold), -1, 78, 79, i ? 0.96 : 1)
    })
    const hand = arms[0]!.end,
      turn = 77 * (1 - hold),
      t = (turn * Math.PI) / 180
    const mass = world(move(hip, shoulder, 0.48))
    const span = feet.flatMap((ft) =>
      ft.state === 'planted'
        ? [world(ft.heel)[0], world(ft.toe)[0]]
        : ft.state === 'rolling'
          ? [world(ft.pivot)[0]]
          : [],
    )
    return {
      id,
      dir,
      scale,
      base,
      hip,
      waist: hip.slice() as Point,
      shoulder,
      head: body.head,
      feet,
      legs,
      arms,
      mass,
      span: span.length ? [Math.min(...span), Math.max(...span)] : null,
      hand: {
        contact,
        wrap,
        turn,
        wrist: 23,
        span: 39,
        spacing: [10, 10, 9],
        shadow: wrap * 0.46,
        anchor: world(
          p(
            hand[0] + 20 * Math.cos(t) - 3 * Math.sin(t),
            hand[1] + 20 * Math.sin(t) + 3 * Math.cos(t),
          ),
        ),
      },
      effort: second
        ? ((smooth(f, plan.pass - 5, plan.pass + 6) -
            smooth(f, plan.pass + 6, 140)) *
            settle) /
          12
        : ((smooth(f, 37, 52) - smooth(f, up, plan.letGo)) * drop) / 20,
    }
  }
  return { frame: f, parcel, owners, actors: [actor(false), actor(true)] }
}
export type LiftFrame = ReturnType<typeof liftFrame>
export type LiftActor = LiftFrame['actors'][number]

// The support span is a visual guide. A lean past it is a directing choice.
export function inspectLift(plan: WeightPlan, poses: LiftFrame[]) {
  const issues: { frame: number; code: string; actor?: string }[] = []
  if (poses.length !== frames) throw Error('Expected a complete take')
  poses.forEach(({ frame, parcel, owners, actors }, index) => {
    const fail = (code: string, actor?: string) =>
      issues.push({ frame, code, actor })
    if (frame !== index) throw Error('Out of order pose')
    const [x, y] = parcel.center
    if (parcel.width !== 144 || parcel.height !== 122) fail('rigid-box')
    const bottom = y + parcel.height / 2
    if (bottom > floor + 0.001 || (frame < liftOff && bottom !== floor))
      fail('floor')
    const hands = actors.filter((a) => a.hand.contact === 'planted')
    if (bottom < floor - 0.001 && !hands.length) fail('unsupported-load')
    const expected =
      frame < liftOff ? [] : [frame < plan.pass ? 'sender' : 'receiver']
    if (frame >= liftOff && bottom >= floor - 0.001) fail('stalled-load')
    if (
      owners.length !== expected.length ||
      owners.some(
        (o) =>
          o.target !== 'parcel' ||
          o.socket !== 'near' ||
          o.actor !== expected[0] ||
          !hands.some((a) => a.id === o.actor),
      )
    )
      fail('owner')
    if (
      actors.length !== 2 ||
      actors[0]?.id !== 'sender' ||
      actors[1]?.id !== 'receiver'
    )
      fail('cast')
    actors.forEach((a, i) => {
      const { id, feet, legs, arms, hand, hip, waist } = a
      const contact = i ? frame >= plan.meet : frame >= 36 && frame < plan.letGo
      if ((hand.contact === 'planted') !== contact) fail('contact-window', id)
      const wrist = arms[0]!.end
      const actual = p(
        a.base + a.dir * (wrist[0] + 20) * a.scale,
        floor + (wrist[1] + 3) * a.scale,
      )
      if (
        contact &&
        (distance(hand.anchor, actual) > 0.01 ||
          distance(actual, [x - (a.dir * parcel.width) / 2, y]) > 0.01 ||
          hand.wrap !== 1 ||
          hand.shadow < 0.4)
      )
        fail('grip', id)
      // Calibrated to this courier design, in local units, before mirroring.
      if (hand.wrist / hand.span > 0.66 || hand.wrist / hand.span < 0.52)
        fail('wrist', id)
      if (
        Math.abs(hand.span - 39) > 1 ||
        hand.spacing.length !== 3 ||
        hand.spacing.some((d) => d < 8 || d > 11)
      )
        fail('knuckles', id)
      if (
        distance(hip, waist) > 1 ||
        legs.some(
          (leg, j) =>
            distance(leg.root, p(waist[0] + (j ? 12 : -12), waist[1])) > 1,
        )
      )
        fail('waist', id)
      if (!feet.some((ft) => ft.state === 'planted' || ft.state === 'rolling'))
        fail('unsupported-body', id)
      feet.forEach((ft, j) => {
        const previous = poses[index - 1]?.actors[i]?.feet[j]
        if (
          ft.state === 'planted' &&
          previous?.state === 'planted' &&
          distance(ft.sole, previous.sole) > 0.01
        )
          fail('slide', id)
        if (ft.state === 'rolling' && previous) {
          const edge = ft.angle > 0 ? 'toe' : 'heel'
          if (
            Math.abs(ft[edge][1]) > 0.01 ||
            (previous.state !== 'airborne' &&
              distance(ft[edge], previous[edge]) > 0.01)
          )
            fail('roll', id)
        }
        if (ft.state === 'planted' && Math.abs(ft.sole[1]) > 0.01)
          fail('sole', id)
        if (distance(legs[j]!.end, ft.ankle) > 0.01) fail('ankle', id)
      })
      for (const [j, b] of [...legs, ...arms].entries()) {
        const { root, hinge, end, lengths, depth, target } = b
        if (
          Math.abs(distance(root, hinge) - lengths[0] * depth) > 0.01 ||
          Math.abs(distance(hinge, end) - lengths[1] * depth) > 0.01
        )
          fail('projection', id)
        if (distance(end, target) > 0.01) fail('reach', id)
        const turn =
          (hinge[0] - root[0]) * (end[1] - root[1]) -
          (hinge[1] - root[1]) * (end[0] - root[0])
        if (turn * (j < 2 ? 1 : -1) < -0.01)
          fail(j < 2 ? 'knee-flip' : 'elbow-flip', id)
      }
    })
  })
  return {
    passed: !issues.length,
    issues,
    shared: [plan.meet, plan.letGo],
    transfer: plan.pass,
    contours: [52, 67, plan.letGo + 4].map((f) => {
      const { parcel, actors } = poses[f]!
      return {
        frame: f,
        rigid: [parcel.width, parcel.height],
        actors: actors.map((a) => ({
          flexible: {
            shoulderToCuff: distance(a.arms[0]!.root, a.arms[0]!.end),
            centerline: [a.arms[0]!.root, a.arms[0]!.hinge, a.arms[0]!.end],
            strokeWidth: 34,
          },
          projected: a.arms.map((arm) => arm.depth),
          stagePalmSpan: a.hand.span * a.scale,
          wristRatio: a.hand.wrist / a.hand.span,
          knuckles: a.hand.spacing,
          contactShadow: a.hand.shadow,
          span: a.span,
          mass: a.mass,
        })),
      }
    }),
  }
}
export function runLift(plan: WeightPlan, take: 0 | 1, reverse = false) {
  const poses = Array.from({ length: frames }, (_, i) =>
    liftFrame(plan, take, i, reverse),
  )
  return { poses, report: inspectLift(plan, poses) }
}
