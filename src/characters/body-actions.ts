import type { BodyPlan, BodyPose } from './body'
import type { Point } from '../motion/spaces'

type Blocking = {
  start: number
  end: number
  seat: Point
  standing: Point
  facing: 1 | -1
  scale: number
}
export function bodyKey(
  frame: number,
  point: Point,
  angle = 0,
  head = 0,
): BodyPose {
  return { frame, point, angle, head, ease: 'sine.inOut' }
}

// Establish weight over the feet before lifting off the seat. Head and
// shoulders lead the pelvis. Distances use local artwork units.
export function stand({ start, end, seat, standing, facing, scale }: Blocking) {
  if (end - start < 10) throw Error('Allow ten frames for a change of support')
  const key = (t: number, x: number, y: number, angle: number, head: number) =>
    bodyKey(
      start + Math.round((end - start) * t),
      [
        seat[0] + (standing[0] - seat[0]) * x,
        seat[1] + (standing[1] - seat[1]) * y,
      ],
      angle,
      head,
    )
  const [x, y] = standing
  return [
    key(0, 0, 0, -3, 1),
    key(0.14, -0.04, -0.04, -6, -4),
    key(0.36, 0.22, 0, 18, 7),
    key(0.55, 0.65, 0.35, 21, 5),
    key(0.78, 0.94, 0.88, 7, -2),
    bodyKey(
      start + Math.round((end - start) * 0.9),
      [x + facing * scale * 2, y - scale * 3],
      -2,
      -4,
    ),
    bodyKey(end, standing, 0, 0),
  ]
}
export function sit(options: Blocking) {
  return stand(options)
    .reverse()
    .map((k) => ({ ...k, frame: options.start + options.end - k.frame }))
}
export function step(
  start: number,
  end: number,
  to: Point,
  lift = 18,
  toe = 12,
) {
  return { start, end, to, lift, toe }
}
type Grip = BodyPlan['actors'][number]['hands'][number]['grips'][number]
export function reach(
  prop: string,
  handle: string,
  contact: number,
  approach: number,
  until: number,
): Grip {
  return {
    prop,
    handle,
    start: contact,
    end: until,
    reach: approach,
    release: 0,
  }
}
export function release(grip: Grip, at: number, recovery: number): Grip {
  return { ...grip, end: at, release: recovery }
}
