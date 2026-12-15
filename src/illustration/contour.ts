import { z } from 'zod'
import type { PathCmd, Vec2, Document, Shape } from '../ir/types'
import { finite, pair, unit } from './art'

const index = finite.int().min(0)
const edit = z.discriminatedUnion('op', [
  z.object({ op: z.literal('split'), index, t: unit.gt(0).lt(1) }).strict(),
  z.object({ op: z.literal('move'), index, to: pair }).strict(),
  z
    .object({
      op: z.literal('handle'),
      index,
      handle: z.enum(['c', 'c1', 'c2']),
      to: pair,
      link: z.enum(['free', 'aligned', 'mirror']).default('free'),
    })
    .strict(),
])
export type ContourEdit = z.input<typeof edit>
const mix = (a: Vec2, b: Vec2, t: number): Vec2 => ({
  x: a.x * (1 - t) + b.x * t,
  y: a.y * (1 - t) + b.y * t,
})

function split(start: Vec2, c: PathCmd, t: number): PathCmd[] {
  if (c.op === 'L') return [{ op: 'L', to: mix(start, c.to, t) }, c]
  if (c.op === 'Q') {
    const a = mix(start, c.c, t),
      b = mix(c.c, c.to, t)
    return [
      { op: 'Q', c: a, to: mix(a, b, t) },
      { op: 'Q', c: b, to: c.to },
    ]
  }
  if (c.op !== 'C') throw Error('Split an L, Q or C segment')
  const a = mix(start, c.c1, t),
    b = mix(c.c1, c.c2, t),
    d = mix(c.c2, c.to, t)
  const u = mix(a, b, t),
    v = mix(b, d, t)
  return [
    { op: 'C', c1: a, c2: u, to: mix(u, v, t) },
    { op: 'C', c1: v, c2: d, to: c.to },
  ]
}

export function editContour(input: PathCmd[], edits: ContourEdit[]): PathCmd[] {
  const out = structuredClone(input)
  for (const change of z.array(edit).min(1).max(256).parse(edits)) {
    const i = change.index,
      c = out[i],
      prev = out[i - 1],
      next = out[i + 1]
    if (!c || c.op === 'Z') throw Error('Missing contour anchor ' + i)
    if (change.op === 'split') {
      if (!prev || prev.op === 'Z') throw Error('Missing segment start')
      out.splice(i, 1, ...split(prev.to, c, change.t))
      continue
    }
    const [x, y] = change.to
    if (change.op === 'move') {
      const dx = x - c.to.x,
        dy = y - c.to.y
      const shift = (v: Vec2) => ({ x: v.x + dx, y: v.y + dy })
      if (c.op === 'C') c.c2 = shift(c.c2)
      if (c.op === 'Q') c.c = shift(c.c)
      if (next?.op === 'C') next.c1 = shift(next.c1)
      if (next?.op === 'Q') next.c = shift(next.c)
      c.to = { x, y }
      continue
    }
    const key = change.handle
    if (key === 'c' && c.op === 'Q' && change.link === 'free') {
      c.c = { x, y }
      continue
    }
    if (c.op !== 'C' || key === 'c')
      throw Error('Choose a matching handle. Linked handles require two cubics.')
    c[key] = { x, y }
    if (change.link === 'free') continue
    const incoming = key === 'c2'
    const other = incoming ? next : prev
    if (other?.op !== 'C') throw Error('Linked handles require adjacent cubics')
    const anchor = incoming ? c.to : other.to
    const opposite = incoming ? 'c1' : 'c2'
    const dx = anchor.x - x,
      dy = anchor.y - y,
      length = Math.hypot(dx, dy)
    if (length < 1e-9) throw Error('A linked handle needs a direction')
    const gain =
      change.link === 'mirror'
        ? 1
        : Math.hypot(other[opposite].x - anchor.x, other[opposite].y - anchor.y) / length
    other[opposite] = { x: anchor.x + dx * gain, y: anchor.y + dy * gain }
  }
  return out
}

export function editPath(doc: Document, target: string, edits: ContourEdit[]): Document {
  const result = structuredClone(doc)
  let count = 0
  let endpoint: string | undefined
  const references = new Map<string, number>()
  function visit(s: Shape) {
    if (s.kind === 'path' && s.morphTo) references.set(s.morphTo, (references.get(s.morphTo) ?? 0) + 1)
    if (s.kind === 'path' && s.id === target) {
      endpoint = s.morphTo
      s.commands = editContour(s.commands, edits)
      count++
    }
    if ('children' in s) s.children.forEach(visit)
    if ('child' in s) visit(s.child)
  }
  visit(result.root)
  for (const def of result.defs ?? []) if ('shape' in def) visit(def.shape)
  if (count !== 1) throw Error('Choose a unique authored path or stroke ID')
  // A split introduces an anchor at the same curve parameter in both
  // poses. Only the requested pose receives position and tangent edits.
  const splits = edits.filter((e) => e.op === 'split')
  if (endpoint && splits.length) {
    if (references.get(endpoint) !== 1) throw Error('Give this path a separate morphTo pose before splitting')
    const def = result.defs?.find((d) => d.id === endpoint)
    if (def?.kind !== 'clipPath' || def.shape.kind !== 'path') throw Error('Missing morphTo path')
    def.shape.commands = editContour(def.shape.commands, splits)
  }
  return result
}

export function interpolateContour(a: PathCmd[], b: PathCmd[], t: number): PathCmd[] {
  unit.parse(t)
  if (a.length !== b.length || a.some((c, i) => c.op !== b[i]!.op))
    throw Error('Contour commands must match in type and order')
  return a.map((c, i): PathCmd => {
    const d = b[i]!
    if (c.op === 'Z' || d.op === 'Z') return c
    const to = mix(c.to, d.to, t)
    if (c.op === 'C' && d.op === 'C') return { op: 'C', c1: mix(c.c1, d.c1, t), c2: mix(c.c2, d.c2, t), to }
    if (c.op === 'Q' && d.op === 'Q') return { op: 'Q', c: mix(c.c, d.c, t), to }
    return { ...c, to }
  })
}
