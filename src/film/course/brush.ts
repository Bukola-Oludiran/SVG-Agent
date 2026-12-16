import type { Element } from '@xmldom/xmldom'
import { add, clamp, lerp, type XY } from './plan'

// Bend an author's drawing along a sampled centreline. Path X is distance
// as a percentage. Y is a signed offset along the local normal in body units.
export type Brush = (spine: XY[]) => string
export type Brushes = Partial<Record<'tail' | 'ribbon', Brush>>
type Command = { verb: string; points: XY[] }
function commands(d: string) {
  const parts =
    d
      .match(/[MLQCZ]|[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?|[\s,]+|./g)
      ?.filter((s) => !/^[\s,]+$/.test(s)) ?? []
  const arity: Record<string, number> = { M: 1, L: 1, Q: 2, C: 3, Z: 0 }
  if (parts[0] !== 'M' || parts.length > 8192)
    throw Error('Begin each brush path with M. Keep below 8192 tokens.')
  const out: Command[] = []
  let verb = ''
  for (let i = 0; i < parts.length;) {
    if (Object.hasOwn(arity, parts[i]!)) verb = parts[i++]!
    else if (!verb) throw Error('Use absolute M L Q C Z in a brush')
    const points: XY[] = []
    for (let j = 0; j < arity[verb]!; j++) {
      const x = Number(parts[i++]),
        y = Number(parts[i++])
      if (!(x >= -10 && x <= 110 && y >= -60 && y <= 60))
        throw Error(
          'Brush points use x from −10 to 110 and y from −60 to 60. Use absolute M L Q C Z.',
        )
      points.push([x, y])
    }
    out.push({ verb, points })
    if (verb === 'M') verb = 'L'
    if (verb === 'Z') verb = ''
  }
  return out
}
function stamp(t: XY[], [x, y]: XY) {
  const a = (x * (t.length - 1)) / 100,
    i = clamp(Math.floor(a), 0, t.length - 2)
  const m = lerp(t[i]!, t[i + 1]!, a - i)
  const tangent = (j: number): XY => {
    const [u, v] = t[Math.max(0, j - 1)]!,
      [s, w] = t[Math.min(j + 1, t.length - 1)]!
    return [s - u, w - v]
  }
  const [dx, dy] = lerp(tangent(i), tangent(i + 1), clamp(a - i))
  const length = Math.hypot(dx, dy)
  if (length < 1e-5) throw Error('Collapsed brush guide')
  return add(m, [(-dy * y) / length, (dx * y) / length])
    .map((v) => Number(v.toFixed(3)))
    .join(' ')
}
export function brush(group: Element): Brush {
  if (
    Array.from(group.attributes).some((a) => !['id', 'xmlns'].includes(a.name))
  )
    throw Error('Use a plain group with only an id in a brush')
  const shapes = Array.from(group.childNodes).filter(
    (n): n is Element => n.nodeType === 1,
  )
  if (!shapes.length || shapes.length > 48)
    throw Error('Supply 1..48 brush paths')
  const list = shapes.map((el) => {
    if (
      el.localName !== 'path' ||
      Array.from(el.attributes).some(
        (a) => !['id', 'd', 'fill'].includes(a.name),
      )
    )
      throw Error('Use flat paths with only d, fill and optional id in a brush')
    const paint = el.getAttribute('fill') ?? ''
    if (!/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(paint))
      throw Error('Give each brush path a solid hex fill')
    const ops = commands(el.getAttribute('d') ?? '')
    return (t: XY[]) =>
      `<path fill="${paint}" d="${ops.map((a) => a.verb + a.points.map((p) => stamp(t, p)).join(' ')).join('')}"/>`
  })
  return (t) => list.map((fn) => fn(t)).join('')
}
