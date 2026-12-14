import { z } from 'zod'
import type { Element } from '@xmldom/xmldom'
import { sampleKeys, type Keyframe } from '../motion/core'
import { closureKeys, type blinkPlan, type EyeTimeline } from './eyelids'

const id = z.string().trim().min(1).max(100)
const fraction = z.number().finite().min(0).max(1)
const drawing = z
  .object({
    target: id,
    closure: fraction,
    interior: id.optional(),
    pupil: id.optional(),
  })
  .strict()

export const eyeDrawings = z
  .object({
    upperWeight: fraction.default(0.84),
    closeAt: fraction.default(0.875),
    poses: z.array(drawing).min(3).max(32),
  })
  .strict()
  .superRefine(({ poses, closeAt, upperWeight }, ctx) => {
    const fail = (message: string) => ctx.addIssue({ code: 'custom', message })
    if (!closeAt || !upperWeight || upperWeight === 1)
      fail(
        'Both lids must contribute and the closure threshold must be positive',
      )
    if (poses[0]?.closure !== 0 || poses.at(-1)?.closure !== 1)
      fail('Expected open and closed drawings')
    const ids = new Set<string>()
    for (const [i, p] of poses.entries()) {
      if (i && p.closure <= poses[i - 1]!.closure)
        fail('Eye drawings must be ordered by increasing closure')
      if (
        i === poses.length - 1 ? p.pupil || p.interior : !p.pupil || !p.interior
      )
        fail('Only the closed drawing must omit the pupil and interior')
      for (const name of [p.target, p.interior, p.pupil])
        if (name) {
          if (ids.has(name)) fail('Duplicate eye target ' + name)
          ids.add(name)
        }
    }
  })
export type EyeDrawings = z.infer<typeof eyeDrawings>
export const drawingTargets = (e: EyeDrawings) =>
  e.poses.flatMap((p) =>
    p.pupil ? [p.target, p.interior!, p.pupil] : [p.target],
  )

function children(node: Element) {
  return Array.from(node.childNodes).filter(
    (n): n is Element => n.nodeType === 1,
  )
}

// A stationary outline beside the stack would still show through at full closure.
export function validateEyeDrawings(
  byId: Map<string, Element>,
  socket: string,
  eye: EyeDrawings,
) {
  for (const name of [socket, ...drawingTargets(eye)]) {
    if (!byId.has(name)) throw Error('Missing eye artwork ' + name)
  }
  const holder = byId.get(socket)!
  const poses = new Set(eye.poses.map((p) => p.target))
  if (
    holder.localName !== 'g' ||
    children(holder).some(
      (child) =>
        child.localName !== 'defs' &&
        !poses.has(child.getAttribute('id') ?? ''),
    )
  )
    throw Error('Unexpected fixed artwork inside ' + socket)
  for (const p of eye.poses) {
    const group = byId.get(p.target)!
    if (group.localName !== 'g' || group.parentNode !== holder)
      throw Error('Detached eye drawing ' + p.target)
    const ink = children(group).filter(
      (n) => n.localName !== 'defs' && n.getAttribute('id') !== p.interior,
    )
    if (
      !ink.length ||
      ink.some((n) => n.localName !== 'path' || !n.getAttribute('d')?.trim())
    )
      throw Error(
        'Only lid paths may sit outside the clipped eye interior in ' +
          p.target,
      )
    if (!p.interior) continue
    const interior = byId.get(p.interior)!
    const pupil = byId.get(p.pupil!)!
    const clip = interior
      .getAttribute('clip-path')
      ?.match(/^url\(#([^)]+)\)$/)?.[1]
    if (
      interior.parentNode !== group ||
      interior.localName !== 'g' ||
      pupil.parentNode !== interior ||
      pupil.localName !== 'g' ||
      !clip ||
      byId.get(clip)?.localName !== 'clipPath'
    )
      throw Error(
        'Expected a clipped interior with its own pupil in ' + p.target,
      )
  }
}

// Advance once through the keys. Splitting every interval into a separate
// sampled track for every drawing is expensive for long takes.
function sampler(keys: Keyframe[]) {
  let index = 0
  return (time: number) => {
    while (keys[index + 1] && keys[index + 1]!.time <= time) index++
    const key = keys[index]!,
      next = keys[index + 1]
    return next ? sampleKeys([key, next], time) : key.value
  }
}
// Both acting compilers use the same closure threshold and tie-breaking.
export function eyePoseIndex({ poses, closeAt }: EyeDrawings, value: number) {
  if (value >= closeAt) return poses.length - 1
  for (let i = 1; i < poses.length; i++) {
    if (value <= (poses[i - 1]!.closure + poses[i]!.closure) / 2) return i - 1
  }
  return poses.length - 1
}

export function drawingKeys(
  sheet: EyeTimeline,
  events: ReturnType<typeof blinkPlan>['active'],
  side: 0 | 1,
  length: number,
  rig: EyeDrawings,
) {
  if (
    !Number.isInteger(length) ||
    length < 1 ||
    length > 14400 ||
    sheet.beats[0]?.frame !== 0
  )
    throw Error('Expected a bounded eye timeline starting at frame zero')
  const upper = sampler(closureKeys(sheet, events, side, 'upper'))
  const lower = sampler(closureKeys(sheet, events, side, 'lower'))
  const { poses, upperWeight } = rig
  const channels = poses.map((p) => ({
    target: p.target,
    keys: [] as Keyframe[],
  }))
  const changes: { frame: number; target: string }[] = []
  let last = -1
  for (let frame = 0; frame < length; frame++) {
    const value = upper(frame) * upperWeight + lower(frame) * (1 - upperWeight)
    const pick = eyePoseIndex(rig, value)
    if (last !== pick) changes.push({ frame, target: poses[pick]!.target })
    for (let i = 0; i < channels.length; i++) {
      if (
        !frame ||
        frame === length - 1 ||
        (last !== pick && (i === last || i === pick))
      )
        channels[i]!.keys.push({
          time: frame,
          value: Number(i === pick),
          ease: 'hold',
        })
    }
    last = pick
  }
  return { channels, changes }
}
