import { z } from 'zod'
import { mix, operations, reshape, split, topology, rangeAt } from './sculpt'
import { matrix } from './cast'
import { IDENT, mul, type Mat } from '../coords/mat'
import type { PathCmd, Vec2, Document, PathShape, Shape } from '../ir/types'
import { finite, pair, unit } from './art'

const index = finite.int().min(0)
const edit = z.discriminatedUnion('op', [
  ...operations,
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

type Step = z.output<typeof edit>
function step(out: PathCmd[], change: Step, mate?: PathCmd[]) {
  const i = change.index,
    c = out[i],
    prev = out[i - 1],
    next = out[i + 1]
  if (!c || c.op === 'Z') throw Error('Missing contour anchor ' + i)
  const { start, last, seam } = rangeAt(out, i)
  if (mate && rangeAt(mate, i).seam !== seam) throw Error('Ambiguous closed seam. Use a replacement drawing')
  const orig = out.map((_, j) => [j])
  if (change.op === 'split') {
    if (!prev || prev.op === 'Z') throw Error('Missing segment start')
    for (const p of mate ? [out, mate] : [out]) {
      const a = p[i - 1]!
      if (a.op === 'Z') throw Error('Missing segment start')
      p.splice(i, 1, ...split(a.to, p[i]!, change.t))
    }
    orig.splice(i, 1, [i], [i])
    return { orig, deviation: 0 }
  }
  if (change.op !== 'move' && change.op !== 'handle') return reshape(out, change, mate)

  const [x, y] = change.to
  if (change.op === 'move') {
    const dx = x - c.to.x,
      dy = y - c.to.y
    const shift = (v: Vec2) => ({ x: v.x + dx, y: v.y + dy })
    if (c.op === 'C') c.c2 = shift(c.c2)
    if (c.op === 'Q') c.c = shift(c.c)
    if (next?.op === 'C') next.c1 = shift(next.c1)
    if (next?.op === 'Q') next.c = shift(next.c)
    if (seam && (i === start || i === last)) {
      const first = out[start + 1]!,
        end = out[last]!
      if (i === last && first.op === 'C') first.c1 = shift(first.c1)
      if (i === start && end.op === 'C') end.c2 = shift(end.c2)
      if (i === last && first.op === 'Q') first.c = shift(first.c)
      if (i === start && end.op === 'Q') end.c = shift(end.c)
      const twin = out[i === start ? last : start]!
      if (twin.op !== 'Z') twin.to = { x, y }
    }
    c.to = { x, y }
    return { orig, deviation: 0 }
  }
  const key = change.handle
  if (key === 'c' && c.op === 'Q' && change.link === 'free') {
    c.c = { x, y }
    return { orig, deviation: 0 }
  }
  if (c.op !== 'C' || key === 'c') throw Error('Choose a matching handle. Linked handles require two cubics.')
  c[key] = { x, y }
  if (change.link === 'free') return { orig, deviation: 0 }
  const incoming = key === 'c2'
  const other = incoming
    ? seam && i === last
      ? out[start + 1]
      : next
    : seam && i === start + 1
      ? out[last]
      : prev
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

  return { orig, deviation: 0 }
}

function checked(out: PathCmd[], change: Step, mate?: PathCmd[]) {
  const paths = mate ? [out, mate] : [out]
  if (mate) interpolateContour(out, mate, 0)
  const check = change.op !== 'split'
  const before = check ? paths.map(topology) : []
  const result = step(out, change, mate)
  for (const [i, path] of paths.entries()) {
    if (path.length > 4096) throw Error('Edited path exceeds 4096 commands')
    if (check && before[i] !== topology(path))
      throw Error('Winding or hole containment changed. Use a replacement drawing')
  }
  if (mate) interpolateContour(out, mate, 0)
  return result
}

export function editContour(input: PathCmd[], edits: ContourEdit[]) {
  const out = structuredClone(input)
  for (const change of z.array(edit).min(1).max(256).parse(edits)) checked(out, change)
  return out
}

function idsOf(s: PathShape) {
  const ids = s.segments ?? s.commands.map((_, i) => 's' + i)
  if (ids.length !== s.commands.length || new Set(ids).size !== ids.length)
    throw Error('Invalid segment IDs on ' + s.id)
  return ids
}

function remap(s: PathShape, old: string[], orig: number[][]) {
  const mapping: Record<string, string[]> = Object.create(null)
  const used = new Set(old)
  const last = new Map<number, number>()
  old.forEach((name, i) => {
    mapping[name] = []
    last.set(i, -1)
  })
  orig.forEach((sources, k) => sources.forEach((i) => last.set(i, k)))
  let serial = 1
  s.segments = orig.map((sources, k) => {
    const owner = sources.at(-1)
    let id: string
    if (owner != null && last.get(owner) === k) id = old[owner]!
    else {
      while (used.has('n' + serial)) serial++
      id = 'n' + serial++
      used.add(id)
    }
    for (const i of sources) mapping[old[i]!]!.push(id)
    return id
  })
  return mapping
}

function indexDrawing(doc: Document) {
  const paths = new Map<string, { path: PathShape; transform: Mat }>()
  const refs = new Map<string, number>()
  const ends = new Set<PathShape>()
  function visit(s: Shape, parent: Mat) {
    const transform = mul(parent, matrix(s.transform))
    if (s.kind === 'path') {
      if (s.morphTo) refs.set(s.morphTo, (refs.get(s.morphTo) ?? 0) + 1)
      if (s.id) {
        if (paths.has(s.id)) throw Error('Choose a unique authored path or stroke ID')
        paths.set(s.id, { path: s, transform })
      }
    }
    if ('children' in s) s.children.forEach((c) => visit(c, transform))
    if ('child' in s) visit(s.child, transform)
  }
  visit(doc.root, IDENT)
  for (const def of doc.defs ?? [])
    if ('shape' in def) {
      visit(def.shape, IDENT)
      if (def.kind === 'clipPath' && refs.has(def.id) && def.shape.kind === 'path') ends.add(def.shape)
    }
  return { paths, refs, ends }
}

export function contourIndex(doc: Document) {
  return Array.from(indexDrawing(doc).paths, ([target, { path }]) => {
    const ids = idsOf(path)
    return { target, segments: path.commands.map((c, i) => ({ id: ids[i], index: i, ...c })) }
  })
}

type Address<T> = T extends { index: number }
  ? Omit<T, 'index' | 'pins'> &
      ({ segment: string } | { index: number }) &
      (T extends { op: 'sculpt' | 'simplify' } ? { pins?: (string | number)[] } : {})
  : never
export type DrawingEdit = { target: string; edit: Address<ContourEdit> }

export function editDrawing(doc: Document, changes: DrawingEdit[]) {
  if (!Array.isArray(changes) || !changes.length || changes.length > 256)
    throw Error('Use 1–256 contour edits')
  const result = structuredClone(doc)
  const { paths, refs, ends } = indexDrawing(result)
  const reports = changes.map((item) => {
    const { target, edit: input } = z
      .object({ target: z.string().min(1), edit: z.record(z.unknown()) })
      .strict()
      .parse(item)
    const entry = paths.get(target)
    if (!entry) throw Error('Choose a unique authored path or stroke ID')
    const { path, transform } = entry
    const ids = idsOf(path)
    const locate = (v: unknown) => {
      if (typeof v !== 'string') return v
      const k = ids.indexOf(v)
      if (k < 0) throw Error('Missing segment ' + v + ' on ' + target)
      return k
    }
    if ('segment' in input) {
      if ('index' in input || typeof input.segment !== 'string') throw Error('Use one segment ID or index')
      input.index = locate(input.segment)
      delete input.segment
    }
    if (Array.isArray(input.pins)) input.pins = input.pins.map(locate)
    const op = edit.parse(input)
    // Largest singular value bounds the world-space error after reflection,
    // nonuniform scaling, or a chain of rotated groups.
    const [a, b, c, d] = transform
    const stretch = (Math.hypot(a + d, b - c) + Math.hypot(a - d, b + c)) / 2
    if (!Number.isFinite(stretch) || Math.abs(a * d - b * c) < 1e-12)
      throw Error('Singular contour transform')
    if ('tolerance' in op) op.tolerance /= stretch
    const structural = op.op !== 'move' && op.op !== 'handle'
    if (structural && ends.has(path))
      throw Error('Change topology on the source path or use a replacement drawing')
    let mate: PathShape | undefined
    if (structural && path.morphTo) {
      if (refs.get(path.morphTo) !== 1)
        throw Error('Shared end pose. Give this path a separate morphTo pose before editing')
      const def = result.defs?.find((d) => d.id === path.morphTo)
      if (def?.kind !== 'clipPath' || def.shape.kind !== 'path') throw Error('Missing morphTo path')
      mate = def.shape
    }
    const mateIds = mate && idsOf(mate)
    const { orig, deviation } = checked(path.commands, op, mate?.commands)
    const mapping = remap(path, ids, orig)
    if (mate && mateIds) remap(mate, mateIds, orig)
    return {
      target,
      op: op.op,
      segment: ids[op.index]!,
      mapping,
      segments: path.segments!,
      deviation: deviation * stretch,
      paired: mate ? path.morphTo : undefined,
    }
  })
  return { doc: result, reports }
}
export function editPath(doc: Document, target: string, edits: ContourEdit[]): Document {
  return editDrawing(
    doc,
    edits.map((edit) => ({ target, edit })),
  ).doc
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
