import { gridMesh } from './surface-mesh'
import { z } from 'zod'
import { finite, hex, unit, M, L, Z, path, group, type Point, type Drawing } from './art'
import type { Shape, PathCmd } from '../ir/types'
import type { Landmark } from './mannequin'

const coord = finite.min(-10).max(10)
const joint = z.string().regex(/^[a-zA-Z][\w-]{0,54}$/)
export const surface = z
  .object({
    type: z.literal('Surface'),
    axis: z.tuple([coord, coord, coord, coord]).optional(),
    anchor: joint.optional(),
    startJoint: joint.optional(),
    endJoint: joint.optional(),
    radii: z.array(finite.min(0.001).max(5)).min(2).max(16),
    offsets: z.array(coord).min(2).max(16).default([0, 0]),
    relief: finite.min(0.1).max(3).default(1),
    keySpace: z.enum(['material', 'light']).optional(),
    key: z.tuple([coord, coord, coord]).default([-0.74, 0.62, 0.68]),
    cutoff: finite.min(-1).max(0.9).default(0.18),
    sheen: unit.default(0.36),
    base: hex.default('#ffc396'),
    shade: hex.default('#ec6961'),
    gloss: hex.default('#fff6da'),
    ink: hex.default('#251b43'),
    lineWidth: finite.min(0).max(0.25).default(0.009),
  })
  .strict()
export type Surface = z.infer<typeof surface>
type Frame = { start: Point; end: Point; fromScale: number; toScale: number }
export function frame(r: Surface, joints?: Record<string, Landmark>): Frame {
  if (r.anchor || r.startJoint || r.endJoint) {
    const a = joints?.[r.startJoint ?? ''],
      b = joints?.[r.endJoint ?? '']
    if (!r.anchor || !a?.point || !b?.point || r.axis)
      throw Error('Use two valid joints on an earlier Anatomy sibling instead of axis')
    return { start: a.point, end: b.point, fromScale: a.scale, toScale: b.scale }
  }
  const [x, y, u, v] = r.axis ?? [0, 0.75, 0, -0.75]
  return { start: [x, y], end: [u, v], fromScale: 1, toScale: 1 }
}

// Monotone Hermite interpolation keeps a narrow profile above zero.
function at(values: number[], t: number) {
  const f = t * (values.length - 1),
    i = Math.min(values.length - 2, Math.floor(f)),
    u = f - i
  const slope = (j: number) => {
    const l = values[j]! - values[Math.max(0, j - 1)]!,
      h = values[Math.min(values.length - 1, j + 1)]! - values[j]!
    return l * h <= 0 ? 0 : (2 * l * h) / (l + h)
  }
  return (
    values[i]! +
    (values[i + 1]! - values[i]!) * u * u * (3 - 2 * u) +
    u * (1 - u) * ((1 - u) * slope(i) - u * slope(i + 1))
  )
}

export function surfaceMap(r: Surface, f: Frame) {
  const [x, y] = f.start,
    dx = f.end[0] - x,
    dy = f.end[1] - y,
    length = Math.hypot(dx, dy)
  if (length < 0.001) throw Error('Surface needs a visible projected axis')
  const ax = dx / length,
    ay = dy / length
  const scale = (t: number) => f.fromScale + (f.toScale - f.fromScale) * t
  const radius = (t: number) => at(r.radii, t) * scale(t)
  const center = (t: number) => at(r.offsets, t) * scale(t)
  const point = (t: number, u: number): Point => {
    const d = center(t) + u * radius(t)
    return [x + t * dx - ay * d, y + t * dy + ax * d]
  }
  const [kx, ky, kz] = r.key,
    n = Math.hypot(kx, ky, kz)
  if (n < 1e-6) throw Error('Surface needs a nonzero key direction')
  const cross = (ax * ky - ay * kx) / n,
    along = (kx * ax + ky * ay) / n
  // The front half of each cross section is elliptical. Differentiate
  // along the profile so bends, taper and perspective change the normal.
  function light(t: number, u: number) {
    const a = Math.max(0, t - 0.001),
      b = Math.min(1, t + 0.001)
    const lean = -(radius(b) - radius(a) + u * (center(b) - center(a))) / ((b - a) * length)
    const z = Math.sqrt(Math.max(0, 1 - u * u)) / r.relief
    return (u * cross + lean * along + (z * kz) / n) / Math.hypot(u, lean, z)
  }
  return { point, light, scale }
}

type Vertex = { index: number; p: Point; value: number }
// Trace only the external edges of thresholded triangles. Adjacent triangles
// share a crossing ID, so a band exports as closed paths without tile seams.
function contour(grid: Vertex[][], threshold: number, side: number): PathCmd[] {
  const links = new Map<number, { p: Point; next: number }>()
  const width = grid[0]!.length,
    count = width * grid.length
  function on(a: Vertex) {
    return side * (a.value - threshold) >= 0
  }
  function cut(a: Vertex, b: Vertex) {
    const t = (threshold - a.value) / (b.value - a.value)
    const p: Point = [a.p[0] + t * (b.p[0] - a.p[0]), a.p[1] + t * (b.p[1] - a.p[1])]
    return { p, index: count + Math.min(a.index, b.index) * count + Math.max(a.index, b.index) }
  }
  type Node = Pick<Vertex, 'p' | 'index'>
  const connect = (a: Node, b: Node) => links.set(a.index, { p: a.p, next: b.index })
  function triangle(a: Vertex, b: Vertex, c: Vertex) {
    if (on(a) === on(b) && on(a) === on(c)) return
    if (on(a) === on(b)) return crossing(c, a, b)
    if (on(b) === on(c)) return crossing(a, b, c)
    crossing(b, c, a)
  }
  function crossing(a: Vertex, b: Vertex, c: Vertex) {
    const ab = cut(a, b),
      ca = cut(c, a)
    if (on(a)) connect(ab, ca)
    else connect(ca, ab)
  }
  function border(a: Vertex, b: Vertex) {
    if (on(a) && on(b)) connect(a, b)
    else if (on(a)) connect(a, cut(a, b))
    else if (on(b)) connect(cut(a, b), b)
  }
  for (let i = 1; i < grid.length; i++)
    for (let j = 1; j < width; j++) {
      const a = grid[i - 1]![j - 1]!,
        b = grid[i - 1]![j]!,
        c = grid[i]![j]!,
        d = grid[i]![j - 1]!
      triangle(a, b, c)
      triangle(c, d, a)
      if (i === 1) border(a, b)
      if (i === grid.length - 1) border(c, d)
      if (j === 1) border(d, a)
      if (j === width - 1) border(b, c)
    }
  const commands: PathCmd[] = []
  for (const start of links.keys()) {
    let current = start
    const loop: Point[] = []
    do {
      const edge = links.get(current)
      if (!edge) throw Error('Open surface contour')
      links.delete(current)
      const last = loop.at(-1)
      if (!last || Math.hypot(edge.p[0] - last[0], edge.p[1] - last[1]) > 1e-7) loop.push(edge.p)
      current = edge.next
    } while (current !== start)
    if (loop.length >= 3) commands.push(M(...loop[0]!), ...loop.slice(1).map((p) => L(...p)), Z)
  }
  return commands
}

export function drawSurface(
  id: string,
  r: Surface,
  f = frame(r),
  detail: Shape[] = [],
  mapping = surfaceMap(r, f),
): Drawing {
  const { point, light } = mapping
  const rows = 60,
    cols = 32
  const grid = Array.from({ length: rows + 1 }, (_, i) =>
    Array.from({ length: cols + 1 }, (_, j) => {
      const t = i / rows,
        u = Math.sin(Math.PI * (j / cols - 0.5))
      return { index: i * (cols + 1) + j, p: point(t, u), value: light(t, u) }
    }),
  )
  const edge = [
    ...grid.map((row) => row[0]!.p),
    ...grid
      .slice()
      .reverse()
      .map((row) => row[cols]!.p),
  ]
  const outline = [M(...edge[0]!), ...edge.slice(1).map((p) => L(...p)), Z]
  const layers: Shape[] = []
  const shadow = contour(grid, r.cutoff, -1)
  if (shadow.length) layers.push(path('shadow-' + id, shadow, r.shade))
  if (r.sheen) {
    const shine = contour(grid, Math.max(r.cutoff, 0.998 - 0.23 * r.sheen), 1)
    if (shine.length) layers.push(path('shine-' + id, shine, r.gloss))
  }
  const clip = id + '-boundary'
  const parts: Shape[] = [
    path(id + '-base', outline, r.base),
    group(id + '-paint', [...layers, ...detail], clip),
  ]
  if (r.lineWidth)
    parts.push(path(id + '-outline', outline, 'none', r.ink, (r.lineWidth * (f.fromScale + f.toScale)) / 2))
  return {
    parts,
    defs: [{ kind: 'clipPath', id: clip, shape: path(clip + '-edge', outline, '#ffffff') }],
    controls: { ...f, key: r.key, bands: layers.map((s) => s.id), mesh: gridMesh(point) },
  }
}
