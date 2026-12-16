import { z } from 'zod'
import { fingerprint } from '../film/continuity/schema'
import { contourSpan } from './drawing-interval'
import { turnAt } from './turn'
import { validatePoseTiming } from './expressive'

const frame = z.number().int().min(0).max(4095)
const name = z.string().regex(/^[A-Za-z][\w-]{0,48}$/)
const coord = z.number().finite().min(-4096).max(4096)
const point = z.tuple([coord, coord])
export const intervalDecision = z
  .object({
    start: frame,
    end: frame,
    mode: z.enum([
      'held',
      'articulated',
      'interpolated',
      'replacement',
      'free',
    ]),
    views: z.array(name).min(1).max(128),
  })
  .strict()
const drawing = z
  .object({
    frame,
    view: name,
    ink: z.array(z.array(point).min(2).max(1024)).max(64),
  })
  .strict()
export const replacement = drawing.extend({ approval: z.string() })
export function approveDrawing(raw: unknown) {
  const parsed = drawing.parse(raw)
  return { ...parsed, approval: fingerprint(parsed) }
}
export type DrawnView = {
  yaw: number
  topology: string
  nodes: {
    id: string
    role: string
    p: [number, number]
    i?: [number, number]
    o?: [number, number]
  }[]
}
export type Decisions = z.infer<typeof intervalDecision>[]
export type Replacement = z.infer<typeof replacement>
export function resolveDrawings(
  views: Record<string, DrawnView>,
  spans: Decisions,
  overrides: Replacement[],
  length: number,
  locked: number[],
  step: 1 | 2,
) {
  const intervals = z.array(intervalDecision).min(1).parse(spans)
  const edits = new Map<number, Replacement>()
  for (const edit of z.array(replacement).parse(overrides)) {
    const { approval, ...rest } = edit
    if (approval !== fingerprint(rest))
      throw Error('Unapproved drawing at ' + edit.frame)
    if (
      edit.frame >= length ||
      locked.includes(edit.frame) ||
      edits.has(edit.frame)
    )
      throw Error('Protected or duplicate frame ' + edit.frame)
    edits.set(edit.frame, edit)
  }
  const lookup = (key: string) => {
    if (!Object.hasOwn(views, key)) throw Error('Missing drawing ' + key)
    return views[key]!
  }
  let cursor = 0
  const rows = intervals.flatMap(({ start, end, mode, views: ids }) => {
    if (start !== cursor || end <= start || end > length)
      throw Error('Invalid drawing boundary at ' + start)
    cursor = end
    const count = end - start
    const poses = ids.map(lookup)
    if (
      mode === 'free'
        ? count !== ids.length
        : mode === 'articulated'
          ? count < 2 || poses.length < 2
          : mode === 'interpolated'
            ? count < 2 || poses.length !== 2
            : poses.length !== 1
    )
      throw Error('Check drawing count at ' + start)
    const axis = {
      id: 'yaw',
      keys: [
        { frame: start, yaw: poses[0]!.yaw, ease: 'sine.inOut' as const },
        { frame: end - 1, yaw: poses.at(-1)!.yaw, ease: 'hold' as const },
      ],
      views: poses.map((p, i) => ({ target: ids[i]!, yaw: p.yaw, stack: [] })),
    }
    const blend =
      mode === 'interpolated'
        ? contourSpan({
            id: 'jaw',
            kind: 'closed',
            keys: poses.map((p, i) => ({
              frame: i * (count - 1),
              view: p.topology,
              nodes: p.nodes,
            })),
          })
        : undefined
    let sample = start
    return Array.from({ length: count }, (_, offset) => {
      const f = start + offset,
        edit = edits.get(f)
      if (
        step === 1 ||
        f >= sample + step ||
        locked.includes(f) ||
        edits.has(f - 1) ||
        edit ||
        mode === 'free' ||
        f === end - 1
      )
        sample = f
      const index = sample - start
      const view =
        edit?.view ??
        (mode === 'free'
          ? ids[index]!
          : mode === 'articulated'
            ? turnAt(axis, sample).view.target
            : mode === 'interpolated' && index === count - 1
              ? ids[1]!
              : ids[0]!)
      lookup(view)
      return {
        frame: f,
        sample,
        view,
        mode: edit ? ('replacement' as const) : mode,
        outline: edit ? undefined : blend?.[index],
        ink: edit?.ink ?? [],
        approval: edit?.approval,
      }
    })
  })
  if (cursor !== length) throw Error('Incomplete exposure sheet')
  return rows
}

export function protectedTiming(frames: number[], length: number) {
  if (frames[0] !== 0 || frames.at(-1) !== length - 1)
    throw Error('Missing extreme')
  validatePoseTiming(
    frames.map((frame) => ({
      id: 'key-' + frame,
      frame,
      source: frame,
      hold: 0,
    })),
  )
}

// Check the whole paint stack. A pairwise sleeve swap can pull unrelated
// layers across the waist even when the two requested ranks look correct.
export function checkStack(
  order: string[],
  target: string,
  behind: string[],
  ahead: string[],
) {
  const rank = order.indexOf(target)
  if (rank < 0 || new Set(order).size !== order.length)
    throw Error('Missing or duplicate layer')
  for (const id of behind)
    if (order.indexOf(id) < 0 || order.indexOf(id) >= rank)
      throw Error(target + ' hidden by ' + id)
  for (const id of ahead)
    if (order.indexOf(id) <= rank) throw Error(target + ' covers ' + id)
}
