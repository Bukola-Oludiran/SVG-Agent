import { sha256 } from '@noble/hashes/sha256'
import { bytesToHex } from '@noble/hashes/utils'
import { flattenToRings } from '../compile/flatten'
import type { PathCmd } from '../ir/types'
import { L, M, Z, type Point } from './art'

type Triangle = [number, number, number]
type Patch = { id: string; vertices: Triangle }
export type SurfaceMesh = {
  rest: Point[]
  positions: Point[]
  uv: Point[]
  faces: Patch[]
}
export type Visibility = {
  front?: 'start' | 'end'
  // Later entries cover earlier entries. All other faces share the bottom rank.
  order?: string[]
  hidden?: string[]
}
export type SurfaceIssue = {
  frame: number
  patch: string
  kind: 'collapsed' | 'inverted' | 'ambiguous' | 'covered' | 'partial' | 'hidden'
  other?: string
}
export type SurfaceBinding = {
  restKey: string
  fragments: { patch: string; weights: Triangle[] }[]
}
type Face = Patch & { polygon: Point[]; visible: Point[][]; ratio: number }
type Resolved = {
  frame: number
  mesh: SurfaceMesh
  restKey: string
  faces: Map<string, Face>
  issues: SurfaceIssue[]
}
const eps = 1e-11
const cross = (a: Point, b: Point, c: Point) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
function area(p: Point[]) {
  let sum = 0
  for (let i = 2; i < p.length; i++) sum += cross(p[0]!, p[i - 1]!, p[i]!)
  return sum / 2
}
const triangle = (points: Point[], f: Patch) => f.vertices.map((i) => points[i]!) as [Point, Point, Point]
const rounded = (x: number) => Math.round(x * 1e10) / 1e10
const same = (a: Point, b: Point) => Math.abs(a[0] - b[0]) < eps && Math.abs(a[1] - b[1]) < eps

export function gridMesh(point: (t: number, u: number) => Point, rows = 12, cols = 4): SurfaceMesh {
  if (!Number.isInteger(rows) || !Number.isInteger(cols) || rows < 1 || cols < 1 || rows * cols > 512)
    throw Error('Invalid surface resolution')
  const uv: Point[] = [],
    rest: Point[] = [],
    faces: Patch[] = []
  for (let i = 0; i <= rows; i++)
    for (let j = 0; j <= cols; j++) {
      const t = i / rows,
        u = (2 * j) / cols - 1
      uv.push([t, u])
      rest.push(point(t, u))
      if (i < rows && j < cols) {
        const a = i * (cols + 1) + j,
          b = a + 1,
          c = a + cols + 1,
          d = c + 1
        faces.push(
          { id: 'r' + i + 'c' + j + 'a', vertices: [a, c, d] },
          { id: 'r' + i + 'c' + j + 'b', vertices: [a, d, b] },
        )
      }
    }
  return { uv, rest, positions: rest.map(([x, y]) => [x, y]), faces }
}

function validPoints(p: Point[]) {
  return p.every((v) => v.length === 2 && v.every((n) => Number.isFinite(n) && Math.abs(n) < 1e6))
}
export function restKey(mesh: SurfaceMesh) {
  const { rest, uv, faces } = mesh
  if (
    !faces.length ||
    faces.length > 1024 ||
    rest.length > 4096 ||
    uv.length !== rest.length ||
    !validPoints(rest) ||
    !validPoints(uv)
  )
    throw Error('Invalid surface vertices')
  const ids = new Set<string>()
  for (const face of faces) {
    if (
      !face.id ||
      ids.has(face.id) ||
      face.vertices.length !== 3 ||
      face.vertices.some((i) => !Number.isInteger(i) || !rest[i])
    )
      throw Error('Invalid surface patch ' + face.id)
    ids.add(face.id)
    if (Math.abs(area(triangle(rest, face))) < eps || Math.abs(area(triangle(uv, face))) < eps)
      throw Error('Collapsed rest patch ' + face.id)
  }
  const bytes = new TextEncoder().encode(JSON.stringify([rest, uv, faces.map((f) => [f.id, f.vertices])]))
  return bytesToHex(sha256(bytes))
}

// Cut a ring by one directed half-plane. New cut edges run in opposite
// directions on either side. A compound path fills them without tile seams.
function cut(ring: Point[], a: Point, b: Point, side: number) {
  const out: Point[] = []
  const push = (p: Point) => {
    if (!out.length || !same(out.at(-1)!, p)) out.push(p)
  }
  let p = ring.at(-1)!
  for (const q of ring) {
    const s = side * cross(a, b, p),
      t = side * cross(a, b, q)
    if ((s > eps && t < -eps) || (s < -eps && t > eps)) {
      const f = s / (s - t)
      push([p[0] + f * (q[0] - p[0]), p[1] + f * (q[1] - p[1])])
    }
    if (t >= -eps) push(q)
    p = q
  }
  if (out.length > 1 && same(out[0]!, out.at(-1)!)) out.pop()
  return out
}
function clip(ring: Point[], polygon: Point[], outside?: Point[][]) {
  const sign = Math.sign(area(polygon))
  for (let i = 0; i < polygon.length && ring.length >= 3; i++) {
    const a = polygon[i]!,
      b = polygon[(i + 1) % polygon.length]!
    if (outside) {
      const piece = cut(ring, a, b, -sign)
      if (Math.abs(area(piece)) > eps) outside.push(piece)
    }
    ring = cut(ring, a, b, sign)
  }
  return Math.abs(area(ring)) > eps ? ring : []
}
function subtract(p: Point[], other: Point[]) {
  if (!clip(p, other).length) return [p]
  const pieces: Point[][] = []
  clip(p, other, pieces)
  return pieces
}
function bounds(p: Point[]) {
  let x0 = Infinity,
    x1 = -Infinity,
    y0 = Infinity,
    y1 = -Infinity
  for (const [x, y] of p) {
    x0 = Math.min(x, x0)
    x1 = Math.max(x, x1)
    y0 = Math.min(y, y0)
    y1 = Math.max(y, y1)
  }
  return { x0, x1, y0, y1 }
}
type Box = ReturnType<typeof bounds>
const intersects = (a: Box, b: Box) => a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0

// No previous pose participates. Unordered intersections are removed from
// both faces and reported. A local override can restore one or both faces.
export function resolveSurface(input: SurfaceMesh, frame: number, options: Visibility = {}): Resolved {
  const key = restKey(input)
  const { positions } = input
  if (
    !Number.isSafeInteger(frame) ||
    frame < 0 ||
    positions.length !== input.rest.length ||
    !validPoints(positions)
  )
    throw Error('Invalid surface pose at frame ' + frame)
  const mesh = structuredClone(input)
  const issues: SurfaceIssue[] = [],
    faces = new Map<string, Face>()
  const hidden = new Set(options.hidden),
    order = options.order ?? []
  const rank = new Map(order.map((id, i) => [id, i + 1]))
  if (rank.size !== order.length) throw Error('Duplicate surface priority')
  const candidates: { f: Face; box: Box; rank: number }[] = []
  for (const [i, patch] of mesh.faces.entries()) {
    const polygon = triangle(mesh.positions, patch)
    const ratio = area(polygon) / area(triangle(mesh.rest, patch))
    const id = patch.id
    const f: Face = { ...patch, polygon, visible: [], ratio }
    faces.set(id, f)
    if (Math.abs(ratio) < 1e-5 || Math.abs(area(polygon)) < eps) {
      issues.push({ frame, patch: id, kind: 'collapsed' })
      continue
    }
    if (ratio < 0) issues.push({ frame, patch: id, kind: 'inverted' })
    if (hidden.has(id)) {
      issues.push({ frame, patch: id, kind: 'hidden' })
      continue
    }
    f.visible = [polygon]
    candidates.push({
      f,
      box: bounds(polygon),
      rank:
        rank.get(id) ??
        (options.front === 'end' ? i - mesh.faces.length : options.front === 'start' ? -i : 0),
    })
  }
  for (const id of [...hidden, ...order]) if (!faces.has(id)) throw Error('Unknown surface patch ' + id)
  for (let i = 0; i < candidates.length; i++) {
    const a = candidates[i]!
    for (const b of candidates.slice(i + 1)) {
      if (!intersects(a.box, b.box) || !clip(a.f.polygon, b.f.polygon).length) continue
      if (a.rank === b.rank) issues.push({ frame, patch: a.f.id, other: b.f.id, kind: 'ambiguous' })
      if (a.rank <= b.rank) a.f.visible = a.f.visible.flatMap((p) => subtract(p, b.f.polygon))
      if (b.rank <= a.rank) b.f.visible = b.f.visible.flatMap((p) => subtract(p, a.f.polygon))
      if (a.f.visible.length > 2048 || b.f.visible.length > 2048 || issues.length > 16384)
        throw Error('Excessive overlap at frame ' + frame + ' patch ' + a.f.id)
    }
  }
  for (const { f } of candidates) {
    if (!f.visible.length) issues.push({ frame, patch: f.id, kind: 'covered' })
    else if (f.visible.length > 1 || f.visible[0] !== f.polygon)
      issues.push({ frame, patch: f.id, kind: 'partial' })
  }
  return { frame, mesh, restKey: key, faces, issues }
}

function weights(p: Point, [a, b, c]: [Point, Point, Point]): Triangle {
  const det = cross(a, b, c)
  const values = [cross(p, b, c) / det, cross(p, c, a) / det, cross(p, a, b) / det]
  if (values.some((v) => !Number.isFinite(v) || v < -1e-6 || v > 1.000001))
    throw Error('Invalid surface intersection')
  const positive = values.map((v) => Math.max(0, v))
  const total = positive.reduce((a, b) => a + b, 0)
  return positive.map((v) => v / total) as Triangle
}
function interpolate(points: Point[], w: Triangle): Point {
  if (
    w.length !== 3 ||
    w.some((x) => !Number.isFinite(x) || x < 0) ||
    Math.abs(w[0] + w[1] + w[2] - 1) > 1e-7
  )
    throw Error('Invalid surface weights')
  return [0, 1].map((k) => rounded(points.reduce((s, v, i) => s + v[k]! * w[i]!, 0))) as Point
}

export function bindSurface(
  mesh: SurfaceMesh,
  commands: PathCmd[],
  space: 'rest' | 'uv' = 'rest',
  tolerance = 0.0003,
): SurfaceBinding {
  const key = restKey(mesh)
  if (!(tolerance > 0 && Number.isFinite(tolerance)) || !commands.length || commands.length > 16384)
    throw Error('Invalid paint outline')
  const rings = flattenToRings(commands, tolerance) as Point[][]
  if (!rings.length || rings.reduce((n, p) => n + p.length, 0) > 32768 || rings.some((p) => !validPoints(p)))
    throw Error('Invalid surface paint samples')
  const fragments: SurfaceBinding['fragments'] = []
  const indexed = rings.map((r) => ({ r, box: bounds(r) }))
  let budget = 4000000
  for (const f of mesh.faces) {
    const tri = triangle(mesh[space], f),
      box = bounds(tri)
    for (const { r, box: rb } of indexed) {
      if (!intersects(box, rb)) continue
      budget -= r.length
      if (budget < 0) throw Error('Surface binding budget exceeded')
      const piece = clip(r, tri)
      if (piece.length) fragments.push({ patch: f.id, weights: piece.map((p) => weights(p, tri)) })
    }
  }
  return { restKey: key, fragments }
}

export function surfacePoint(pose: Resolved, patch: string, w: Triangle) {
  const f = pose.faces.get(patch)
  if (!f) throw Error('Unknown patch ' + patch)
  const point = interpolate(f.polygon, w)
  const visible = f.visible.some((poly) => {
    const side = Math.sign(area(poly))
    return poly.every((a, i) => {
      const b = poly[(i + 1) % poly.length]!
      return side * cross(a, b, point) >= -1e-9 * Math.max(1, Math.hypot(b[0] - a[0], b[1] - a[1]))
    })
  })
  return { point, visible }
}
export function surfacePaint(pose: Resolved, paint: SurfaceBinding) {
  if (pose.restKey !== paint.restKey) throw Error('Rest mesh changed. Rebind surface paint.')
  const commands: PathCmd[] = []
  for (const { patch, weights } of paint.fragments) {
    const f = pose.faces.get(patch)
    if (!f) throw Error('Missing bound patch ' + patch)
    if (!f.visible.length) continue
    const moved = weights.map((w) => interpolate(f.polygon, w))
    for (const region of f.visible) {
      const points = region === f.polygon ? moved : clip(moved, region)
      if (!points.length) continue
      if (f.ratio < 0) points.reverse()
      commands.push(M(...points[0]!), ...points.slice(1).map((p) => L(...p)), Z)
    }
  }
  return commands
}
