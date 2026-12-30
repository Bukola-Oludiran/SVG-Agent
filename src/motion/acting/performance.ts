import { z } from 'zod'
import program from './lessons.json' with { type: 'json' }
import { exposureMap, type BeatSheet } from './timing'

/** Both operators read the same twelve frozen selections. */
export type Policy = {
  '01': import('./load').LoadRule
  '02': import('./anticipation').Preparation
  '03': import('./staging').Blocking
  '04': import('./drawing-order').Division
  '05': import('./drag').Overlap
  '06': import('./spacing').Spacing
  '07': import('./arcs').ArcChoice
  '08': import('./gesture').Emphasis
  '09': import('./timing').Timing
  '10': import('./emphasis').Push
  '11': import('./solid').SolidRule
  '12': import('./appeal').Design
}
export const learned = program.policy as Policy
export const lessons = program.lessons
export type Principle = keyof typeof learned
export function lesson(number: number) {
  const item = lessons[number - 1]
  if (!Number.isInteger(number) || !item || item.id !== number)
    throw Error('Select a lesson from 1 through 12')
  return { ...item, rule: learned[String(number).padStart(2, '0') as Principle] }
}

const point = z.number().int().min(0).max(14399)
const score = z.object({
  fps: z.number().int().min(1).max(120),
  frames: z.number().int().min(1).max(14400),
  keys: z.array(point).max(14400),
  fast: z.array(z.tuple([point, point])).max(14400),
  waits: z.array(point).max(14400),
}).strict()

/** Produce one common clock for a group of actors in contact. Apply each
 * index once, upstream of projection and before drawing-dependent offsets.
 * Background cycles and audio keep the original clock. */
export function performanceClock(input: BeatSheet) {
  const data = score.parse(input)
  const { frames, fps } = data
  const source = exposureMap(data, learned['09'])
  const keys = [...new Set([0, ...data.keys, frames - 1])].sort((a, b) => a - b)
  if (keys.some(i => source[i] !== i)) throw Error('An accent moved')
  for (const [first, last] of data.fast) {
    for (let i = first; i <= last; i++) {
      if (source[i] !== i) throw Error('A fast drawing moved')
    }
  }
  const holds: { first: number; last: number; drawing: number }[] = []
  for (let i = 0; i < source.length; ) {
    const first = i, drawing = source[i]!
    if (first !== drawing) throw Error('Out-of-order pose')
    while (i < frames && source[i] === drawing) i++
    if (i - first > 1) holds.push({ first, last: i - 1, drawing })
  }
  const rows = source.map(i => i + 1)
  return { version: 1 as const, frames, fps, source, rows, keys, holds }
}
