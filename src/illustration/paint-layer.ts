import { apply, mul, IDENT, invert, type Mat } from '../coords/mat'
import type { Document, Group, PathCmd, Shape, Vec2 } from '../ir/types'
import { matrix, projectPath, silhouette } from './cast'
import { expandBrushes } from './brush'
import { path } from './art'
import {
  bindSurface,
  resolveSurface,
  surfacePaint,
  type SurfaceBinding,
  type SurfaceMesh,
} from './surface-mesh'

// A bounded cache shares rest samples between independent timeline seeks.
// The key includes the source outline in material space and the complete rest topology.
const bindings = new Map<string, SurfaceBinding>()

function warpSurface(shape: Group, mesh: SurfaceMesh, toMesh: Mat, tick: number, warnings: string[]) {
  const { target, mode, front, hidden } = shape.paintLayer!
  const pose = resolveSurface(mesh, tick, { front, hidden: hidden?.trim().split(/\s+/) })
  const problems = pose.issues.filter((x) => ['collapsed', 'ambiguous', 'inverted'].includes(x.kind))
  for (const issue of problems.slice(0, 16))
    warnings.push(
      target +
        ' tick ' +
        tick +
        ' patch ' +
        issue.patch +
        ' ' +
        issue.kind +
        (issue.other ? ' with ' + issue.other : ''),
    )
  let samples = 0
  function warp(item: Shape, parent: Mat): Shape {
    const local = mul(parent, matrix(item.transform))
    if (item.kind === 'group') return { ...item, children: item.children.map((c) => warp(c, local)) }
    if (item.kind !== 'path' || (item.paint?.stroke && item.paint.stroke.kind !== 'none'))
      throw Error('Use filled paths or expanded brush outlines for surface paint')
    const outline = projectPath(item.commands, local)
    const key = pose.restKey + JSON.stringify(outline)
    let binding = bindings.get(key)
    if (!binding) {
      binding = bindSurface(mesh, outline)
      if (bindings.size >= 64) bindings.delete(bindings.keys().next().value!)
      if (key.length < 64000 && binding.fragments.length < 512) bindings.set(key, binding)
    }
    for (const fragment of binding.fragments) samples += fragment.weights.length
    if (samples > 200000) throw Error('Surface paint sample limit exceeded')
    const commands = surfacePaint(pose, binding)
    if (!commands.length) return { kind: 'group', id: item.id, children: [] }
    return { ...item, commands: projectPath(commands, invert(local)) }
  }
  shape.children = shape.children.map((s) => warp(s, toMesh))
  delete shape.paintLayer
  return { target, mode, samples, restKey: pose.restKey, issues: pose.issues }
}

// Correspondence is by segment and curve parameter, independent of arc length.
// This keeps vertices paired as the contour bends and stretches.
function perimeter(commands: PathCmd[]) {
  if (commands[0]?.op !== 'M' || commands.at(-1)?.op !== 'Z') throw Error('A paint boundary must be closed')
  const pts = [commands[0].to]
  for (let i = 1; i < commands.length - 1; i++) {
    const c = commands[i]!,
      p = pts.at(-1)!
    if (c.op === 'M' || c.op === 'Z') throw Error('Follow needs one closed contour')
    if (c.op === 'L') pts.push(c.to)
    else
      for (let j = 1; j <= 16; j++) {
        const t = j / 16,
          s = 1 - t
        const axis = (a: 'x' | 'y') =>
          c.op === 'Q'
            ? p[a] * s * s + 2 * t * s * c.c[a] + t * t * c.to[a]
            : p[a] * s * s * s + 3 * t * s * s * c.c1[a] + 3 * t * t * s * c.c2[a] + t * t * t * c.to[a]
        pts.push({ x: axis('x'), y: axis('y') })
      }
    if (pts.length > 512) throw Error('Use at most 512 boundary samples')
  }
  return pts
}

// Mean value coordinates for a planar cage. Use the limiting values on
// vertices and edges, where the half-angle formula is singular.
export function bindContour(rest: PathCmd[], current: PathCmd[]) {
  if (rest.length !== current.length || rest.some((c, i) => c.op !== current[i]!.op))
    throw Error('Paint boundary topology changed')
  const a = perimeter(rest),
    b = perimeter(current)
  const n = a.length
  const area = a.reduce((sum, p, i) => {
    const q = a[(i + 1) % n]!
    return sum + p.x * q.y - p.y * q.x
  }, 0)
  if (n < 3 || Math.abs(area) < 1e-14)
    throw Error('A paint boundary needs at least three points enclosing an area')
  const stationary = a.every((v, i) => v.x === b[i]!.x && v.y === b[i]!.y)
  const radii = new Float64Array(n),
    tan = new Float64Array(n)
  function map(p: Vec2): Vec2 {
    if (stationary) return p
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n,
        u = a[i]!,
        v = a[j]!
      const dx = u.x - p.x,
        dy = u.y - p.y,
        ex = v.x - p.x,
        ey = v.y - p.y
      const r = (radii[i] = Math.hypot(dx, dy)),
        s = Math.hypot(ex, ey)
      if (r < 1e-9) return b[i]!
      if (s < 1e-9) return b[j]!
      const dot = dx * ex + dy * ey,
        cross = dx * ey - dy * ex
      if (Math.abs(cross) < 1e-10 * r * s && dot < 0) {
        return { x: (s * b[i]!.x + r * b[j]!.x) / (r + s), y: (s * b[i]!.y + r * b[j]!.y) / (r + s) }
      }
      tan[i] = dot < 0 ? (r * s - dot) / cross : cross / (r * s + dot)
    }
    let x = 0,
      y = 0,
      sum = 0
    for (let i = 0; i < n; i++) {
      const w = (tan[(i + n - 1) % n]! + tan[i]!) / radii[i]!
      sum += w
      x += w * b[i]!.x
      y += w * b[i]!.y
    }
    if (!Number.isFinite(sum) || Math.abs(sum) < 1e-10) throw Error('Ill-conditioned paint boundary')
    return { x: x / sum, y: y / sum }
  }
  return { map, samples: n }
}

type Entry = { shape: Shape; m: Mat }
function index(doc: Document) {
  const entries = new Map<string, Entry>(),
    layers: { shape: Group; m: Mat }[] = []
  const ids = new Set((doc.defs ?? []).map((d) => d.id))
  function walk(shape: Shape, parent: Mat, inside: boolean) {
    const m = mul(parent, matrix(shape.transform))
    if (shape.id) {
      if (ids.has(shape.id)) throw Error('Duplicate paint ID ' + shape.id)
      ids.add(shape.id)
      if (!inside) entries.set(shape.id, { shape, m })
    }
    if (shape.kind === 'group' && shape.paintLayer) {
      if (
        !shape.id ||
        !/^[A-Za-z][\w-]{0,54}$/.test(shape.id) ||
        inside ||
        shape.clip ||
        shape.design ||
        shape.scenery
      )
        throw Error('Use a named PaintLayer outside other paint layers, with no additional clip')
      layers.push({ shape, m })
      inside = true
    }
    if ('children' in shape) shape.children.forEach((c) => walk(c, m, inside))
    if ('child' in shape) walk(shape.child, m, inside)
  }
  walk(doc.root, IDENT, false)
  return { entries, layers, ids }
}

export function paintLayers(
  doc: Document,
  rest: Document | undefined,
  controls: Record<string, unknown>,
  warnings: string[] = [],
) {
  // Expand pressure and texture once in the rest frame. Warp the resulting
  // filled outlines together, including both sides of each nib impression.
  const next = expandBrushes(doc),
    { entries, layers, ids } = index(next)
  const original = rest ? index(rest).entries : undefined
  const defs = [...(next.defs ?? [])]
  let budget = 12000000
  for (const { shape, m } of layers) {
    const { target, mode } = shape.paintLayer!,
      id = shape.id!
    if (mode === 'surface') {
      const entry = entries.get(target)
      const data = controls[target] as { mesh?: SurfaceMesh; cloth?: { tick: number } } | undefined
      if (!entry || !data?.mesh?.faces) throw Error('Expected a Surface or Garment target ' + target)
      controls[id] = warpSurface(shape, data.mesh, mul(invert(entry.m), m), data.cloth?.tick ?? 0, warnings)
      continue
    }
    if (shape.paintLayer!.front || shape.paintLayer!.hidden)
      throw Error('Patch visibility needs surface mode')
    const clip = id + '-boundary'
    if (ids.has(clip) || ids.has(clip + '-edge')) throw Error('Duplicate paint boundary ' + clip)
    const outline = (item?: Entry) => {
      if (!item) throw Error('Missing paint target ' + target)
      if (item.shape.kind === 'path' && item.shape.brushOutline)
        throw Error('Paint onto an authored or generated silhouette, not a brush outline')
      return projectPath(silhouette(item.shape), mul(invert(m), item.m))
    }
    const current = outline(entries.get(target))
    defs.push({ kind: 'clipPath', id: clip, shape: path(clip + '-edge', current, '#ffffff') })
    const binding = mode === 'follow' ? bindContour(outline(original?.get(target)), current) : undefined
    if (binding) {
      function warp(item: Shape, parent: Mat): Shape {
        const local = mul(parent, matrix(item.transform))
        if (item.kind === 'group') return { ...item, children: item.children.map((c) => warp(c, local)) }
        if (item.kind !== 'path') throw Error('Follow supports groups of ink strokes and paths')
        const inv = invert(local)
        const point = (p: Vec2) => {
          budget -= binding!.samples
          if (budget < 0) throw Error('Paint deformation budget exceeded')
          return apply(inv, binding!.map(apply(local, p)))
        }
        const commands = item.commands.map((c): PathCmd => {
          if (c.op === 'Z') return c
          const to = point(c.to)
          if (c.op === 'C') return { ...c, to, c1: point(c.c1), c2: point(c.c2) }
          if (c.op === 'Q') return { ...c, to, c: point(c.c) }
          return { ...c, to }
        })
        return { ...item, commands }
      }
      shape.children = shape.children.map((s) => warp(s, IDENT))
    }
    shape.clip = clip
    delete shape.paintLayer
    controls[id] = { target, mode, clip, samples: binding?.samples }
  }
  return { ...next, defs }
}
