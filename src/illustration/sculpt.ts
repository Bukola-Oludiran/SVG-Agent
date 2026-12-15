import { z } from 'zod'
import type { PathCmd, Vec2 } from '../ir/types'
import { add, sub, scale, lerp, dist, dot, normalize } from '../geometry/vec'
import { flattenToRings } from '../compile/flatten'
import { segIntersect } from '../geometry/intersect'
import { finite, pair, unit } from './art'

const index = finite.int().nonnegative()
const pins = z.array(index).max(256).default([])
const tolerance = finite.positive()
export const operations = [
  z.object({ op: z.literal('trim'), index, t: unit.gt(0).lt(1), keep: z.enum(['before', 'after']) }).strict(),
  z.object({ op: z.literal('extend'), index, distance: finite.positive() }).strict(),
  z.object({ op: z.literal('join'), index, maxGap: finite.nonnegative() }).strict(),
  z.object({ op: z.literal('smooth'), index, strength: unit.default(1) }).strict(),
  z
    .object({ op: z.literal('simplify'), index, tolerance, pins, corner: finite.min(0).max(180).default(28) })
    .strict(),
  z
    .object({
      op: z.literal('sculpt'),
      index,
      center: pair,
      delta: pair,
      radius: finite.positive(),
      falloff: z.enum(['smooth', 'linear']).default('smooth'),
      tolerance,
      pins,
    })
    .strict(),
] as const
const extended = z.discriminatedUnion('op', operations)
type Change = z.output<typeof extended>
type Cubic = Extract<PathCmd, { op: 'C' }>
type Curve = Extract<PathCmd, { op: 'C' | 'Q' | 'L' }>
export function anchor(c?: PathCmd) {
  if (!c || c.op === 'Z') throw Error('Expected a contour anchor')
  return c.to
}
const line = (to: Vec2): PathCmd => ({ op: 'L', to })
function cubic(p: Vec2, c: PathCmd): Cubic {
  if (c.op === 'C') return c
  if (c.op === 'M' || c.op === 'Z') throw Error('Expected a drawable segment')
  const q = c.to
  return c.op === 'Q'
    ? { op: 'C', c1: lerp(p, c.c, 2 / 3), c2: lerp(q, c.c, 2 / 3), to: q }
    : { op: 'C', c1: lerp(p, q, 1 / 3), c2: lerp(p, q, 2 / 3), to: q }
}
export function rangeAt(cmds: PathCmd[], i: number) {
  let start = i,
    end = i
  while (start > 0 && cmds[start]?.op !== 'M') start--
  while (end + 1 < cmds.length && cmds[end + 1]!.op !== 'M') end++
  if (cmds[start]?.op !== 'M') throw Error('Contour must start with M')
  const closed = cmds[end]?.op === 'Z',
    last = closed ? end - 1 : end
  if (last <= start) throw Error('Contour needs a drawable segment')
  return { start, last, end, closed, seam: closed && dist(anchor(cmds[start]), anchor(cmds[last])) < 1e-10 }
}

// Preserve the order, winding and containment of closed rings, including
// holes. Crossing a second ring or folding through a seam needs a redraw.
export function topology(cmds: PathCmd[]) {
  const signs: number[] = []
  const rings: Vec2[][] = []
  let total = 0
  for (let i = 0; i < cmds.length;) {
    const { start, end, closed } = rangeAt(cmds, i)
    i = end + 1
    if (!closed) continue
    const raw = flattenToRings(cmds.slice(start, end + 1), 0.00025)[0] ?? []
    const ring = raw.map(([x, y]) => ({ x: x!, y: y! })).filter((p, j, a) => !j || dist(p, a[j - 1]!) > 1e-10)
    if (ring.length && dist(ring[0]!, ring.at(-1)!) < 1e-10) ring.pop()
    total += ring.length
    if (total > 4096) throw Error('Closed contour review exceeds 4096 samples')
    const area = ring.reduce((sum, p, j) => {
      const q = ring[(j + 1) % ring.length]!
      return sum + p.x * q.y - p.y * q.x
    }, 0)
    if (!Number.isFinite(area) || Math.abs(area) < 1e-12) throw Error('Collapsed contour')
    signs.push(Math.sign(area))
    rings.push(ring)
  }
  const contains = (p: Vec2, ring: Vec2[]) => {
    let inside = false
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i]!,
        b = ring[(i + 1) % ring.length]!
      if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) inside = !inside
    }
    return inside
  }
  const edges: { a: Vec2; b: Vec2; ring: number; i: number }[] = []
  for (const [n, ring] of rings.entries()) {
    for (const [i, a] of ring.entries()) {
      const b = ring[(i + 1) % ring.length]!
      for (const e of edges) {
        if (e.ring === n && (e.i === i - 1 || (!e.i && i === ring.length - 1))) continue
        if (Math.max(a.x, b.x) < Math.min(e.a.x, e.b.x) || Math.min(a.x, b.x) > Math.max(e.a.x, e.b.x))
          continue
        if (segIntersect(a, b, e.a, e.b))
          throw Error('Contour crossing. Use a smaller edit or a replacement drawing')
      }
      edges.push({ a, b, ring: n, i })
    }
  }
  return JSON.stringify([signs, rings.map((r, i) => rings.map((q, j) => i !== j && contains(r[0]!, q)))])
}

function point(p: Vec2, c: Cubic, t: number) {
  const u = 1 - t
  return add(
    add(scale(p, u * u * u), scale(c.c1, 3 * t * u * u)),
    add(scale(c.c2, 3 * t * t * u), scale(c.to, t * t * t)),
  )
}
// Interpolate four samples of the displaced curve. This exactly reproduces
// a cubic when the displacement is zero (including a paired end pose).
function fit(sample: (t: number) => Vec2): Cubic {
  const a = sample(0),
    d = sample(1)
  const b = sub(scale(sample(1 / 3), 27), add(scale(a, 8), d))
  const c = sub(scale(sample(2 / 3), 27), add(a, scale(d, 8)))
  return { op: 'C', c1: scale(sub(scale(b, 2), c), 1 / 18), c2: scale(sub(scale(c, 2), b), 1 / 18), to: d }
}
type Sculpt = Extract<Change, { op: 'sculpt' }>
function displacement(e: Sculpt, anchors: Vec2[]) {
  const center = { x: e.center[0], y: e.center[1] },
    delta = { x: e.delta[0], y: e.delta[1] }
  return (p: Vec2) => {
    let u = Math.max(0, 1 - dist(center, p) / e.radius)
    if (!u) return p
    for (const pin of anchors) u *= Math.min(1, (dist(p, pin) * 3) / e.radius)
    if (e.falloff === 'smooth') u = u * u * (3 - 2 * u)
    return add(p, scale(delta, u))
  }
}

function chordDistance(p: Vec2, a: Vec2, b: Vec2) {
  const axis = sub(b, a),
    length = dot(axis, axis)
  return dist(p, lerp(a, b, length ? Math.min(1, Math.max(0, dot(sub(p, a), axis) / length)) : 0))
}
function controls(c: Curve) {
  return c.op === 'C' ? [c.c1, c.c2, c.to] : c.op === 'Q' ? [c.c, c.to] : [c.to]
}

// A Bézier curve lies in the hull of its control points. Bound the whole
// merged interval by its control hull, in both poses, before dropping anchors.
function simplify(paths: PathCmd[][], e: Extract<Change, { op: 'simplify' }>, start: number, last: number) {
  const retained = [start]
  let error = 0,
    checks = 0
  const pins = new Set(e.pins)
  for (let i = start + 1; i < last; i++) {
    for (const path of paths) {
      const p = anchor(path[i]),
        left = controls(path[i] as Curve).at(-2) ?? anchor(path[i - 1])
      const right = controls(path[i + 1] as Curve)[0]!
      if (dot(normalize(sub(p, left)), normalize(sub(right, p))) <= Math.cos((e.corner * Math.PI) / 180))
        pins.add(i)
    }
  }
  // Start at the longest allowable chord between protected anchors.
  // Subdivide at the worst offender. A short prefix can fail even when
  // the full extent fits, so stopping at the first failure wastes anchors.
  pins.add(start)
  pins.add(last)
  const keys = [...pins].sort((a, b) => a - b)
  const stack = keys
    .slice(1)
    .map((b, i) => [keys[i]!, b] as const)
    .reverse()
  while (stack.length) {
    const [a, b] = stack.pop()!
    if (b - a === 1) {
      retained.push(b)
      continue
    }
    let bound = 0,
      cut = a + 1
    for (const path of paths) {
      const p = anchor(path[a]),
        q = anchor(path[b])
      for (let j = a + 1; j <= b; j++) {
        if (++checks > 1000000) throw Error('Simplification budget exceeded')
        for (const v of controls(path[j] as Curve)) {
          const distance = chordDistance(v, p, q)
          if (distance > bound) {
            bound = distance
            cut = Math.min(j, b - 1)
          }
        }
      }
      if (dist(p, q) < 1e-12) bound = Infinity
    }
    if (bound > e.tolerance) stack.push([cut, b], [a, cut])
    else {
      retained.push(b)
      error = Math.max(error, bound)
    }
  }
  return { retained, error }
}

export function reshape(path: PathCmd[], e: Change, mate?: PathCmd[]) {
  const i = e.index,
    { start, last, end, closed, seam } = rangeAt(path, i)
  if ('pins' in e && e.pins.some((k) => k < start || k > last))
    throw Error('Pin must be an anchor in the selected contour')
  const paths = mate ? [path, mate] : [path]
  const orig = path.map((_, j) => [j])
  let deviation = 0
  const splice = (
    a: number,
    count: number,
    owners: number[][],
    make: (path: PathCmd[], pose: number) => PathCmd[],
  ) => {
    const changes = paths.map(make)
    orig.splice(a, count, ...owners)
    paths.forEach((p, k) => p.splice(a, count, ...changes[k]!))
  }
  if (e.op === 'simplify') {
    const { retained, error } = simplify(paths, e, start, last)
    deviation = error
    const ids = retained
      .slice(1)
      .map((k, j) => Array.from({ length: k - retained[j]! }, (_, n) => retained[j]! + n + 1))
    splice(start + 1, last - start, ids, (p) =>
      retained.slice(1).map((k, j) => (k === retained[j]! + 1 ? p[k]! : line(anchor(p[k])))),
    )
  } else if (e.op === 'sculpt') {
    if (e.pins.length > 64) throw Error('Use at most 64 sculpt pins')
    const { radius, tolerance } = e
    const move = displacement(
      e,
      e.pins.map((k) => anchor(path[k])),
    )
    const result: PathCmd[][] = paths.map((p, n) => [
      { op: 'M', to: n ? anchor(p[start]) : move(anchor(p[start])) },
    ])
    const owners = [[start]]
    const center = { x: e.center[0], y: e.center[1] }
    let work = 0
    for (let k = start + 1; k <= (closed && !seam ? end : last); k++) {
      const curves = paths.map((p) => {
        const a = anchor(p[k - 1])
        return { a, c: cubic(a, k === end && closed ? line(anchor(p[start])) : p[k]!) }
      })
      const { a, c } = curves[0]!
      function refine(lo: number, hi: number, depth: number) {
        if (++work > 8192) throw Error('Sculpt budget exceeded. Reduce the area or relax tolerance')
        const at = (t: number) => point(a, c, lo + (hi - lo) * t)
        const source = fit(at),
          hull = [at(0), ...controls(source)]
        const axis = (key: 'x' | 'y') =>
          Math.max(
            0,
            Math.min(...hull.map((v) => v[key])) - center[key],
            center[key] - Math.max(...hull.map((v) => v[key])),
          )
        const outside = Math.hypot(axis('x'), axis('y')) >= radius
        if (outside && !depth) {
          if (k !== end || !closed) {
            owners.push([k])
            paths.forEach((p, n) => result[n]!.push(p[k]!))
          }
          return
        }
        const displaced = (t: number) => move(at(t))
        const startPoint = displaced(0),
          candidate = fit(displaced)
        let error = 0
        for (let m = 1; m < 16; m++)
          error = Math.max(error, dist(point(startPoint, candidate, m / 16), displaced(m / 16)))
        const span = Math.max(...hull.map((p) => dist(hull[0]!, p)))
        if (error > tolerance || (!outside && span > radius * 0.45)) {
          if (depth >= 13) throw Error('Sculpt tolerance unreachable')
          const mid = (lo + hi) / 2
          refine(lo, mid, depth + 1)
          refine(mid, hi, depth + 1)
          return
        }
        deviation = Math.max(deviation, error)
        owners.push([k])
        result[0]!.push(candidate)
        if (mate) {
          const q = curves[1]!
          result[1]!.push(fit((t) => point(q.a, q.c, lo + (hi - lo) * t)))
        }
      }
      refine(0, 1, 0)
    }
    splice(start, last - start + 1, owners, (_, n) => result[n]!)
  } else if (e.op === 'smooth') {
    let left = i,
      right = i + 1
    if (closed && (i === start || i === last)) {
      if (!seam) {
        splice(end, 0, [[end]], (p) => [line(anchor(p[start]))])
      }
      if (i === start || seam) {
        left = seam ? last : end
        right = start + 1
      }
    }
    if (left === start || !path[right] || path[right]!.op === 'M' || path[right]!.op === 'Z')
      throw Error('Smooth an interior or closed anchor')
    for (const [n, p] of paths.entries()) {
      const before = anchor(p[left - 1]),
        a = cubic(before, p[left]!),
        b = cubic(a.to, p[right]!)
      p[left] = a
      p[right] = b
      if (n) continue
      const tangent = normalize(sub(b.to, before))
      if (!dot(tangent, tangent)) throw Error('Cannot smooth a reversal')
      a.c2 = lerp(a.c2, sub(a.to, scale(tangent, dist(a.to, a.c2))), e.strength)
      b.c1 = lerp(b.c1, add(a.to, scale(tangent, dist(a.to, b.c1))), e.strength)
    }
  } else {
    if (closed) throw Error('Trim, join and extend require open contours')
    if (e.op === 'extend') {
      if (i !== start && i !== last) throw Error('Extend an open endpoint')
      const first = i === start
      splice(first ? start : last + 1, 0, [[]], (p) => {
        const a = anchor(p[i]),
          c = first ? cubic(a, p[i + 1]!) : cubic(anchor(p[i - 1]), p[i]!)
        const candidates = first ? [c.c1, c.c2, c.to] : [c.c2, c.c1, anchor(p[i - 1])]
        const v = candidates.find((q) => dist(a, q) > 1e-12)
        if (!v) throw Error('Degenerate extension')
        const to = add(a, scale(normalize(sub(a, v)), e.distance))
        if (first) p[start] = line(a)
        return [first ? { op: 'M', to } : line(to)]
      })
    } else if (e.op === 'join') {
      if (i !== last || path[i + 1]?.op !== 'M' || rangeAt(path, i + 1).closed)
        throw Error('Join the end of an open contour to the following open contour')
      const gaps = paths.map((p) => dist(anchor(p[i]), anchor(p[i + 1])))
      if (gaps.some((g) => g > e.maxGap)) throw Error('Join exceeds maxGap')
      if (gaps.every((g) => g < 1e-12)) {
        splice(i, 2, [[i, i + 1]], (p) => [p[i]!])
      } else splice(i + 1, 1, [[i + 1]], (p) => [line(anchor(p[i + 1]))])
    } else {
      if (i === start) throw Error('Select a segment to trim')
      if (e.keep === 'before') {
        splice(i, last - i + 1, [[i]], (p) => [split(anchor(p[i - 1]), p[i]!, e.t)[0]!])
      } else {
        splice(start, i - start + 1, [[start], [i]], (p) => {
          const [a, b] = split(anchor(p[i - 1]), p[i]!, e.t)
          return [{ op: 'M', to: anchor(a) }, b!]
        })
      }
    }
  }
  return { orig, deviation }
}

export const mix = (a: Vec2, b: Vec2, t: number): Vec2 => ({
  x: a.x * (1 - t) + b.x * t,
  y: a.y * (1 - t) + b.y * t,
})

export function split(start: Vec2, c: PathCmd, t: number): PathCmd[] {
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
