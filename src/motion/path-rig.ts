import { z } from 'zod'
import { compileMotion } from './core'
import { worldBones } from './rig'
import { flattenBezier } from '../compile/flatten'
import type { PathCmd, Vec2 } from '../ir/types'
import { add, sub, scale, len, dist, dot, normalize } from '../geometry/vec'
import type { Diagnostic, Sample } from './types'

const scalar = z.number().finite().min(-1e5).max(1e5)
const point = z.tuple([scalar, scalar])
const name = z.string().regex(/^[a-zA-Z][\w-]{0,63}$/)
const weights = z.array(z.number().min(0).max(1)).min(1).max(16)
const knot = z
  .object({
    p: point,
    i: point,
    o: point,
    weights,
    inWeights: weights.optional(),
    outWeights: weights.optional(),
    smooth: z.boolean().default(false),
  })
  .strict()
const color = z.string().regex(/^#[0-9a-f]{6}$/i)
const index = z.number().int().nonnegative()
const edge = z.object({ path: name, edge: index }).strict()
export const pathRigSchema = z
  .object({
    version: z.literal(1),
    width: scalar.positive(),
    height: scalar.positive(),
    bones: z
      .array(
        z
          .object({
            id: name,
            parent: name.optional(),
            pivot: point,
            tip: point,
          })
          .strict(),
      )
      .min(1)
      .max(16),
    seams: z
      .array(z.object({ id: name, a: edge, b: edge }).strict())
      .max(32)
      .optional(),
    attachments: z
      .array(z.object({ id: name, bone: name }).strict())
      .max(64)
      .optional(),
    paths: z
      .array(
        z
          .object({
            id: name,
            closed: z.boolean(),
            fill: color.optional(),
            stroke: color.optional(),
            strokeWidth: scalar.positive().optional(),
            contours: z.array(z.array(knot).min(2).max(96)).min(1).max(8),
            sections: z
              .array(z.tuple([index, index]))
              .max(96)
              .default([]),
          })
          .strict(),
      )
      .min(1)
      .max(16),
  })
  .strict()
export type PathRig = z.infer<typeof pathRigSchema>
type Knot = z.infer<typeof knot>
type Point = z.infer<typeof point>
export type Vertex = { p: Vec2; i: Vec2; o: Vec2 }
const vec = ([x, y]: Point) => ({ x, y })
const cross = (a: Vec2, b: Vec2) => a.x * b.y - a.y * b.x
const eps = 1e-7

function commands(nodes: Vertex[], closed: boolean) {
  const cmds: PathCmd[] = [{ op: 'M', to: nodes[0]!.p }]
  for (let k = 1; k < nodes.length + Number(closed); k++) {
    const b = nodes[k % nodes.length]!
    cmds.push({ op: 'C', c1: nodes[k - 1]!.o, c2: b.i, to: b.p })
  }
  if (closed) cmds.push({ op: 'Z' })
  return cmds
}
const xy = (v: Vec2) => [v.x, v.y].map((n) => Number(n.toFixed(5))).join(' ')
export function pathData(contours: Vertex[][], closed: boolean) {
  return contours
    .map((nodes) =>
      commands(nodes, closed)
        .map((c) => {
          switch (c.op) {
            case 'M':
              return 'M' + xy(c.to)
            case 'C':
              return 'C' + [c.c1, c.c2, c.to].map(xy).join(' ')
            case 'Z':
              return 'Z'
            default:
              throw Error('Unsupported path command')
          }
        })
        .join(''),
    )
    .join('')
}
function flat(nodes: Vertex[], closed: boolean) {
  const points = flattenBezier(commands(nodes, closed), 0.12)
  if (points.length > 1500)
    throw Error('Contour exceeds intersection check budget')
  return points.map(([x, y]) => ({ x: x!, y: y! }))
}
function area(poly: Vec2[]) {
  let total = 0
  for (let i = 1; i < poly.length; i++) total += cross(poly[i - 1]!, poly[i]!)
  return total / 2
}
/** Measure the same flattened curve used by the rig's fold checks. */
export function contourMetrics(nodes: Vertex[], closed: boolean) {
  const poly = flat(nodes, closed)
  return { signedArea: closed ? area(poly) : 0, crossed: intersects(poly, poly, closed) }
}
function inside(p: Vec2, ring: Vec2[]) {
  let yes = false
  for (let i = 1; i < ring.length; i++) {
    const a = ring[i - 1]!,
      b = ring[i]!
    if (
      a.y > p.y !== b.y > p.y &&
      p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x
    )
      yes = !yes
  }
  return yes
}
// Include touching or overlapping non-neighbours. Adjacent edges share
// one endpoint by construction, including the seam of a closed contour.
function intersects(a: Vec2[], b: Vec2[], closed: boolean) {
  for (let i = 1; i < a.length; i++) {
    const u = a[i - 1]!,
      v = a[i]!
    for (let j = a === b ? i + 2 : 1; j < b.length; j++) {
      if (a === b && closed && i === 1 && j === a.length - 1) continue
      const p = b[j - 1]!,
        q = b[j]!
      if (
        Math.max(u.x, v.x) < Math.min(p.x, q.x) ||
        Math.max(p.x, q.x) < Math.min(u.x, v.x) ||
        Math.max(u.y, v.y) < Math.min(p.y, q.y) ||
        Math.max(p.y, q.y) < Math.min(u.y, v.y)
      )
        continue
      const uv = sub(v, u),
        pq = sub(q, p)
      if (
        cross(uv, sub(p, u)) * cross(uv, sub(q, u)) <= 0 &&
        cross(pq, sub(u, p)) * cross(pq, sub(v, p)) <= 0
      )
        return true
    }
  }
  return false
}

// Flatten only for diagnostics. Rendering always uses the original cubic topology.
function checkGeometry(
  path: PathRig['paths'][number],
  rest: Vertex[][],
  pose: Vertex[][],
  areas: number[],
) {
  const issues = new Map<string, Diagnostic>()
  const flag = (code: string, message: string) =>
    issues.set(code, { code, message, target: path.id })
  const rings = pose.map((nodes) => flat(nodes, path.closed))
  rings.forEach((ring, i) => {
    if (intersects(ring, ring, path.closed))
      flag('self-intersection', 'Contour crosses itself')
    if (path.closed) {
      const size = area(ring)
      if (Math.abs(size) < eps || size * areas[i]! <= 0)
        flag('foldover', 'Contour collapsed or reversed winding')
      if (
        i > 0 &&
        (!inside(ring[0]!, rings[0]!) ||
          Math.abs(size) < Math.abs(areas[i]!) * 0.05)
      )
        flag('lost-hole', 'Cutout collapsed or left the outline')
      for (let j = 0; j < i; j++) {
        const other = rings[j]!
        if (
          intersects(ring, other, true) ||
          (j > 0 && (inside(ring[0]!, other) || inside(other[0]!, ring)))
        )
          flag('lost-hole', 'Cutout overlaps another contour')
      }
    }
    for (let j = 1; j < ring.length; j++) {
      const segment = sub(ring[j]!, ring[j - 1]!)
      if (len(segment) < eps) flag('foldover', 'Segment collapsed')
      if (
        j > 1 &&
        dot(normalize(segment), normalize(sub(ring[j - 1]!, ring[j - 2]!))) <
          -0.95
      )
        flag('uneven-stroke', 'Stroke doubles back at a cusp')
    }
  })
  const before = rest[0]!,
    after = pose[0]!
  for (const [j, [a, b]] of path.sections.entries()) {
    const width = dist(after[a]!.p, after[b]!.p)
    if (Math.abs(width / dist(before[a]!.p, before[b]!.p) - 1) > 0.2)
      flag('uneven-stroke', 'Marked width changed by more than 20%')
    if (!j) continue
    const [c, d] = path.sections[j - 1]!
    for (const [u, v, w] of [
      [c, a, d],
      [a, b, d],
    ] as const) {
      const turn = (vertices: Vertex[]) =>
        cross(
          sub(vertices[v]!.p, vertices[u]!.p),
          sub(vertices[w]!.p, vertices[u]!.p),
        )
      if (turn(before) * turn(after) <= 0)
        flag('foldover', 'Marked limb section inverted')
    }
  }
  return [...issues.values()]
}

export function compilePathRig(input: unknown) {
  const rig = pathRigSchema.parse(input)
  const ids = new Set<string>()
  for (const item of [...rig.bones, ...rig.paths]) {
    if (ids.has(item.id)) throw Error('Duplicate target ' + item.id)
    ids.add(item.id)
  }
  const boneIds = new Set(rig.bones.map((b) => b.id))
  worldBones(rig.bones, Object.create(null))
  const prepared = rig.paths.map((path) => {
    if (
      !path.stroke !== !path.strokeWidth ||
      (!path.fill && !path.stroke) ||
      (!path.closed && (path.fill || path.contours.length !== 1))
    )
      throw Error('Invalid path paint or open contour')
    const rest = path.contours.map((nodes) => {
      if (path.closed && nodes.length < 3)
        throw Error('Closed contours need three anchors')
      return nodes.map((n, index) => {
        for (const w of [n.weights, n.inWeights, n.outWeights]) {
          if (
            w &&
            (w.length !== rig.bones.length ||
              Math.abs(w.reduce((a, b) => a + b, 0) - 1) > eps)
          )
            throw Error('Provide one weight per bone summing to one')
        }
        const p = vec(n.p),
          i = vec(n.i),
          o = vec(n.o)
        if (
          n.smooth &&
          (path.closed || (index !== 0 && index !== nodes.length - 1))
        ) {
          if (dot(normalize(sub(p, i)), normalize(sub(o, p))) < 1 - 1e-6)
            throw Error('Smooth rest handles must align')
        }
        return { p, i, o }
      })
    })
    for (const [a, b] of path.sections)
      if (
        !rest[0]![a] ||
        !rest[0]![b] ||
        dist(rest[0]![a]!.p, rest[0]![b]!.p) < eps
      )
        throw Error('Invalid width section')
    const areas = rest.map((nodes) => area(flat(nodes, path.closed)))
    const problems = checkGeometry(path, rest, rest, areas)
    if (problems.length)
      throw Error('Invalid rest path ' + path.id + ' ' + problems[0]!.code)
    return { path, rest, areas }
  })
  const joined = prepareSeams(rig)
  for (const { id, bone } of rig.attachments ?? []) {
    if (ids.has(id) || !boneIds.has(bone))
      throw Error('Invalid path attachment ' + id)
    ids.add(id)
  }
  function sample(samples: Sample[]) {
    const angles: Record<string, number> = Object.create(null)
    for (const s of samples) {
      if (
        s.property !== 'angle' ||
        !boneIds.has(s.target) ||
        !Number.isFinite(s.value)
      )
        throw Error('Expected a finite bone angle for ' + s.target)
      // Path coordinates are SVG pixels. The mesh rig rotates in y-up space.
      angles[s.target] = -s.value
    }
    const matrices = worldBones(rig.bones, angles)
    const transform = ([x, y]: Point, w: number[]): Vec2 => {
      let px = 0,
        py = 0
      for (const [index, m] of matrices.entries()) {
        px += w[index]! * (m[0] * x + m[2] * y + m[4])
        py += w[index]! * (m[1] * x + m[3] * y + m[5])
      }
      return { x: px, y: py }
    }
    const diagnostics: Diagnostic[] = []
    const paths = prepared.map(({ path }) => {
      const deform = (n: Knot, index: number, nodes: Knot[]) => {
        const p = transform(n.p, n.weights)
        let i = transform(n.i, n.inWeights ?? n.weights),
          o = transform(n.o, n.outWeights ?? n.weights)
        if (
          n.smooth &&
          (path.closed || (index !== 0 && index !== nodes.length - 1))
        ) {
          const left = sub(p, i),
            right = sub(o, p)
          const direction = normalize(add(normalize(left), normalize(right)))
          if (len(direction) < eps || len(left) < eps || len(right) < eps)
            diagnostics.push({
              target: path.id,
              code: 'foldover',
              message: 'Smooth tangent collapsed',
            })
          else {
            i = sub(p, scale(direction, len(left)))
            o = add(p, scale(direction, len(right)))
          }
        }
        return { p, i, o }
      }
      const contours = path.contours.map((nodes) => nodes.map(deform))
      return { id: path.id, contours, d: '' }
    })
    const seams = joined.map(({ id, a, b }) => {
      const [u, v] = edgeVertices(paths[a.path]!.contours[0]!, a.edge)
      const [q, p] = edgeVertices(paths[b.path]!.contours[0]!, b.edge)
      // Reversed cubic control hull. Its maximum error also bounds all points
      // on the edge by the convex-hull property of Bernstein polynomials.
      const gap = Math.max(
        dist(u.p, p.p),
        dist(v.p, q.p),
        dist(u.o, p.i),
        dist(v.i, q.o),
      )
      const tangent = Math.max(
        joinTangent(u, p, diagnostics, id),
        joinTangent(q, v, diagnostics, id),
      )
      if (gap > eps)
        diagnostics.push({
          target: id,
          code: 'open-seam',
          message: 'Shared curve separated',
        })
      return { id, gap, tangent }
    })
    const widths: number[] = []
    prepared.forEach(({ path, rest, areas }, i) => {
      const pose = paths[i]!
      diagnostics.push(...checkGeometry(path, rest, pose.contours, areas))
      for (const [a, b] of path.sections) {
        widths.push(
          dist(pose.contours[0]![a]!.p, pose.contours[0]![b]!.p) /
            dist(rest[0]![a]!.p, rest[0]![b]!.p),
        )
      }
      pose.d = pathData(pose.contours, path.closed)
    })
    const attachments = (rig.attachments ?? []).map(({ id, bone }) => ({
      id,
      matrix: matrices[rig.bones.findIndex((b) => b.id === bone)]!,
    }))
    return { paths, diagnostics, seams, widths, attachments }
  }
  return { rig: structuredClone(rig), sample }
}

export function compilePathMotion(input: unknown, spec: unknown) {
  const model = compilePathRig(input),
    motion = compileMotion(spec)
  if (
    motion.spec.presets.length ||
    motion.spec.sequences.length ||
    motion.tracks.some(
      (t) =>
        t.property !== 'angle' ||
        !model.rig.bones.some((b) => b.id === t.target),
    )
  )
    throw Error('Path motion requires angle tracks on known bones')
  return { model, motion }
}

type Edge = z.infer<typeof edge>
function edgeVertices<T>(nodes: T[], index: number): [T, T] {
  if (!nodes[index]) throw Error('Missing shared edge ' + index)
  return [nodes[index]!, nodes[(index + 1) % nodes.length]!]
}
function seamNodes(rig: PathRig, edge: Edge) {
  const path = rig.paths.find((p) => p.id === edge.path)
  if (!path?.closed) throw Error('Missing closed seam path ' + edge.path)
  return edgeVertices(path.contours[0]!, edge.edge)
}
function prepareSeams(rig: PathRig) {
  const used = new Set<string>()
  const labels = new Set<string>()
  return (rig.seams ?? []).map(({ id, a, b }) => {
    if (labels.has(id) || a.path === b.path) throw Error('Invalid seam ' + id)
    labels.add(id)
    const bind = (edge: Edge) => {
      const path = rig.paths.findIndex((p) => p.id === edge.path)
      const nodes = seamNodes(rig, edge)
      for (const n of nodes) {
        const key = edge.path + ':' + rig.paths[path]!.contours[0]!.indexOf(n)
        if (used.has(key) || n.smooth)
          throw Error('Conflicting seam control ' + key)
        used.add(key)
      }
      return { path, edge: edge.edge, nodes }
    }
    const left = bind(a),
      right = bind(b)
    const [u, v] = left.nodes,
      [q, p] = right.nodes
    for (const [start, end] of [
      [u, p],
      [q, v],
    ] as const) {
      const same = (x: number[], y: number[]) =>
        x.length === y.length && x.every((n, i) => n === y[i])
      if (
        !same(start.p, end.p) ||
        !same(start.o, end.i) ||
        !same(start.weights, end.weights) ||
        !same(start.outWeights ?? start.weights, end.inWeights ?? end.weights)
      )
        throw Error(
          'Unequal rest curve or weights at ' +
            id +
            ' (' +
            a.path +
            ', ' +
            b.path +
            ')',
        )
      const incoming = normalize(sub(vec(start.p), vec(start.i))),
        outgoing = normalize(sub(vec(end.o), vec(end.p)))
      if (dot(incoming, outgoing) < 1 - 1e-6)
        throw Error('Discontinuous outline at ' + id)
    }
    return { id, a: left, b: right }
  })
}

function joinTangent(
  start: Vertex,
  end: Vertex,
  diagnostics: Diagnostic[],
  id: string,
) {
  const incoming = sub(start.p, start.i),
    outgoing = sub(end.o, end.p)
  const direction = normalize(add(normalize(incoming), normalize(outgoing)))
  if (Math.min(len(incoming), len(outgoing), len(direction)) < eps) {
    diagnostics.push({
      code: 'foldover',
      target: id,
      message: 'Seam tangent collapsed',
    })
    return 180
  }
  start.i = sub(start.p, scale(direction, len(incoming)))
  end.o = add(end.p, scale(direction, len(outgoing)))
  return (
    (Math.acos(
      Math.max(
        -1,
        Math.min(
          1,
          dot(normalize(sub(start.p, start.i)), normalize(sub(end.o, end.p))),
        ),
      ),
    ) *
      180) /
    Math.PI
  )
}

export function seamControls(rig: PathRig, id: string) {
  const seam = rig.seams?.find((s) => s.id === id)
  if (!seam) throw Error('Unknown seam ' + id)
  const [u, v] = seamNodes(rig, seam.a)
  return { first: [...u.o] as Point, second: [...v.i] as Point }
}

export function editSeam(
  input: PathRig,
  id: string,
  first: Point,
  second: Point,
) {
  const rig = structuredClone(input)
  const seam = rig.seams?.find((s) => s.id === id)
  if (!seam) throw Error('Unknown seam ' + id)
  const [u, v] = seamNodes(rig, seam.a),
    [q, p] = seamNodes(rig, seam.b)
  u.o = p.i = first
  v.i = q.o = second
  return compilePathRig(rig).rig
}
