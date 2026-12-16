import { constructGrip, type Construction } from './grip-study'
import type { V3 } from '../film/projection'

// Open the four near fingers in sequence while the thumb stays behind the dial.
// Rotate the authored chains about the knuckles, preserving all segment lengths.
export function compassPose(base: Construction, frame: number) {
  if (!Number.isInteger(frame) || frame < 0 || frame >= 96)
    throw Error('Expected a frame in [0,96)')
  const out = structuredClone(base)
  const ramp = (from: number, to: number) =>
    0.5 -
    0.5 *
      Math.cos(Math.PI * Math.min(1, Math.max(0, (frame - from) / (to - from))))
  const turns = out.fingers.map((finger, i) => {
    const angle =
      ([13, 9, 6, 4, 0][i] ?? 0) *
      (ramp(8 + 3 * i, 31 + 3 * i) - ramp(50 + 3 * i, 73 + 3 * i))
    const [x, y] = finger.points[0]!,
      c = Math.cos((angle * Math.PI) / 180),
      s = Math.sin((angle * Math.PI) / 180)
    finger.points = finger.points.map(([u, v, z]): V3 => [
      x + c * (u - x) - s * (v - y),
      y + s * (u - x) + c * (v - y),
      z,
    ])
    if (angle > 0) finger.pad = null
    const [px, py] = base.study.digits[i]!.joints[0]
    return { id: finger.part, angle, px, py }
  })
  return { guide: out, turns }
}

export function compassStudy(input: unknown) {
  const base = constructGrip(input)
  if (
    base.study.prop !== 'compass' ||
    base.fingers.map((f) => f.part).join() !==
      'index,middle,ring,little,thumb' ||
    base.notes.length
  )
    throw Error('Expected the Meridian compass guide')
  return (frame: number) => compassPose(base, frame)
}
