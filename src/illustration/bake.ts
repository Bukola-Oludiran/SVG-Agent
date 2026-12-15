import type { Document, Shape, Vec2, PathCmd } from '../ir/types'
import { project } from '../film/projection'
import { translate } from '../spatial/geometry'
import { IDENT, apply, mul, type Mat } from '../coords/mat'
import { matrix, silhouette } from './cast'
import { M, L, C, Z, xy } from './art'
import { drawingPoint, projectGuides, type Perspective } from './perspective'

// Project short arcs instead of projecting four long off-curve handles.
// Handles on a large quarter-circle would drift several pixels at an oblique angle.
function outline(s: Shape): PathCmd[] {
  if (s.kind === 'path') return s.commands
  if (s.kind === 'line') return [M(s.a.x, s.a.y), L(s.b.x, s.b.y)]
  if (s.kind !== 'circle' && s.kind !== 'ellipse') return silhouette(s)
  const { x, y } = s.center,
    rx = s.kind === 'circle' ? s.r : s.rx,
    ry = s.kind === 'circle' ? s.r : s.ry
  const d = Math.PI / 8,
    k = (4 / 3) * Math.tan(d / 4)
  const out = [M(x + rx, y)]
  for (let i = 0; i < 16; i++) {
    const a = i * d,
      b = (i + 1) * d
    out.push(
      C(
        x + rx * (Math.cos(a) - k * Math.sin(a)),
        y + ry * (Math.sin(a) + k * Math.cos(a)),
        x + rx * (Math.cos(b) + k * Math.sin(b)),
        y + ry * (Math.sin(b) - k * Math.cos(b)),
        x + rx * Math.cos(b),
        y + ry * Math.sin(b),
      ),
    )
  }
  return [...out, Z]
}

// The editable source keeps its camera, geometry and grips. A bake owns a new
// tree, so a rejected view can never alter the next camera or the source.
export function bakePerspective(source: Document, view?: string) {
  if (!source.perspective) throw Error('Expected Perspective in the drawing')
  if (source.fit || source.root.transform || source.constraints?.length)
    throw Error('Bake without auto-fit, root transforms or placement constraints')
  const doc = structuredClone(source),
    p = doc.perspective!
  delete doc.perspective
  const report = projectGuides(p, doc.size, view)
  const { lens, order, hide, height, width } = report
  const names = new Set<string>(),
    roots = new Map<string, Shape>()
  const points = new Map(report.points.map((q) => [q.id, q.drawing]))
  const planes = new Map(p.planes.map((q) => [q.target, q]))
  const used = new Set<string>()
  let count = 0
  type Plane = Perspective['planes'][number]
  function visit(s: Shape, parent: Mat, plane?: Plane): Shape {
    if (s.id) {
      if (names.has(s.id)) throw Error('Duplicate drawing ID ' + s.id)
      names.add(s.id)
    }
    if (!plane) return s
    if (s.clip || s.mask || s.animate?.length) throw Error('Bake static unclipped plane artwork')
    const m = mul(parent, matrix(s.transform))
    delete s.transform
    if (s.kind === 'group') {
      if (s.paintLayer || s.shade || s.mesh || s.scenery || s.design)
        throw Error('Use ordinary grouped paths on drawing planes')
      s.children = s.children.map((c) => visit(c, m, plane))
      return s
    }
    if (s.kind === 'path' && (s.brush || s.morphTo))
      throw Error('Expand brush strokes and poses before plane projection')
    const commands = outline(s)
    const map = (q: Vec2) => {
      if (++count > 200000) throw Error('Projection point budget exceeded')
      const a = apply(m, q)
      const world = translate(translate(plane.origin, plane.right, a.x), plane.up, a.y)
      const { point } = project(lens, world)
      return xy(...drawingPoint(point, width, height))
    }
    const out = commands.map((c): PathCmd => {
      if (c.op === 'Z') return c
      const to = map(c.to)
      if (c.op === 'C') return { ...c, c1: map(c.c1), c2: map(c.c2), to }
      if (c.op === 'Q') return { ...c, c: map(c.c), to }
      return { ...c, to }
    })
    if (s.paint?.strokeWidth) {
      const scale = (project(lens, plane.origin).scale * 2) / width
      s.paint.strokeWidth *=
        scale *
        Math.sqrt(Math.abs(m[0] * m[3] - m[1] * m[2]) * Math.hypot(...plane.right) * Math.hypot(...plane.up))
    }
    if (s.kind === 'path') return { ...s, commands: out }
    return { id: s.id, kind: 'path', commands: out, paint: s.paint }
  }
  const hidden = new Set(hide)
  const all = doc.root.children.map((s) => {
    if (s.id) roots.set(s.id, s)
    if (s.id && hidden.has(s.id)) {
      if (names.has(s.id)) throw Error('Duplicate layer')
      names.add(s.id)
      return s
    }
    return visit(s, IDENT, s.id ? planes.get(s.id) : undefined)
  })
  for (const key of [...hide, ...planes.keys()]) if (!roots.has(key)) throw Error('Missing root layer ' + key)
  const visible = all.filter((s) => !s.id || !hidden.has(s.id))
  if (order) {
    const selected = new Map(visible.map((s) => [s.id, s]))
    if (
      order.length !== visible.length ||
      new Set(order).size !== order.length ||
      order.some((id) => !selected.has(id))
    )
      throw Error('List every visible root layer once in view order')
    doc.root.children = order.map((id) => selected.get(id)!)
  } else doc.root.children = visible

  function bind(s: Shape, inside = false) {
    const pins = p.pins.filter((b) => b.target === s.id)
    if (pins.length) {
      if (s.kind !== 'path' || s.morphTo || s.brush || inside || s.transform || used.has(s.id!))
        throw Error('Use a unique path in drawing coordinates for pins')
      used.add(s.id!)
      for (const pin of pins) {
        const cmd = s.commands[pin.index],
          next = s.commands[pin.index + 1],
          to = points.get(pin.point)
        if (!cmd || cmd.op === 'Z' || !to)
          throw Error('Missing anchor or near-plane crossing at ' + pin.point)
        const shift = (q: Vec2) => xy(q.x + to[0] - cmd.to.x, q.y + to[1] - cmd.to.y)
        if (cmd.op === 'C') cmd.c2 = shift(cmd.c2)
        if (next?.op === 'C') next.c1 = shift(next.c1)
        cmd.to = xy(...to)
      }
    }
    if (s.kind === 'group') s.children.forEach((c) => bind(c, inside || !!s.transform))
  }
  doc.root.children.forEach((s) => bind(s))
  for (const b of p.pins) if (!used.has(b.target)) throw Error('Missing visible pin target ' + b.target)
  return { doc, report }
}
