import { z } from 'zod'
import type { Shape, PathShape, Vec2, PathCmd, Group } from '../ir/types'
import { bboxOfRings, sampleArc, type ArcTable } from '../geometry/path'
import { lowerToRings, multiPolygonToRings } from '../compile/booleans'
import { hashId, mulberry32 } from '../compile/prng'

export const detailRecipe = z
  .object({
    type: z.literal('detail'),
    preset: z.enum([
      'blush-hatching',
      'freckles',
      'eyelashes',
      'stitching',
      'hair-strands',
      'metal-glints',
      'glitter',
      'embroidery',
      'beads',
    ]),
    region: z.string().min(1).optional(),
    size: z.number().finite().positive(),
    count: z.number().int().min(1).max(256).optional(),
    density: z.number().finite().positive().max(1).optional(),
    variation: z.number().finite().min(0).max(1).optional(),
    angle: z.number().finite().optional(),
    seed: z.number().int().min(0).max(4294967295).optional(),
  })
  .strict()
type Detail = z.infer<typeof detailRecipe>
type Placement = Vec2 & { angle: number }

function along(tab: ArcTable, count: number): Placement[] {
  // Half a spacing at each end. Tangents use a short centered arc-length window.
  const step = tab.total / count,
    h = step * 0.03
  return Array.from({ length: count }, (_, i) => {
    const s = (i + 0.5) * step
    const a = sampleArc(tab, s - h)!,
      b = sampleArc(tab, s + h)!
    return { ...sampleArc(tab, s)!, angle: (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI }
  })
}
function inside(ring: number[][], x: number, y: number) {
  let hit = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[i]!,
      b = ring[j]!
    if (a[1]! > y !== b[1]! > y && x < ((b[0]! - a[0]!) * (y - a[1]!)) / (b[1]! - a[1]!) + a[0]!) hit = !hit
  }
  return hit
}

function scatter(shape: Shape, count: number, seed: number, size: number): Placement[] {
  if (
    !['circle', 'ellipse', 'rect', 'polygon', 'path'].includes(shape.kind) ||
    (shape.kind === 'path' && shape.brush)
  )
    throw Error('Use a simple closed shape in the detail clip')
  const rings = multiPolygonToRings(lowerToRings(shape, size / 32))
  const box = bboxOfRings(rings)
  if (!box || !box.width || !box.height || rings.length !== 1 || rings[0]!.length > 2048)
    throw Error('Detail clipping requires a nonempty single contour of at most 2048 vertices')
  const rand = mulberry32(seed),
    points: Placement[] = []
  // Bounded, deterministic rejection sampling. Final SVG clipping also trims the edges.
  for (let i = 0; i < count * 32 && points.length < count; i++) {
    const x = box.minX + box.width * rand(),
      y = box.minY + box.height * rand()
    if (inside(rings[0]!, x, y)) points.push({ x, y, angle: 0 })
  }
  if (points.length !== count)
    throw Error('Detail region too narrow to sample. Split it into smaller regions.')
  return points
}

function mark(preset: Detail['preset']): Shape {
  const M = (x: number, y: number): PathCmd => ({ op: 'M', to: { x, y } })
  const Q = (cx: number, cy: number, x: number, y: number): PathCmd => ({
    op: 'Q',
    c: { x: cx, y: cy },
    to: { x, y },
  })
  const path = (...commands: PathCmd[]): PathShape => ({ kind: 'path', commands: [...commands, { op: 'Z' }] })
  switch (preset) {
    case 'freckles':
      return { kind: 'ellipse', center: { x: 0, y: 0 }, rx: 0.5, ry: 0.4 }
    case 'beads':
      return { kind: 'circle', center: { x: 0, y: 0 }, r: 0.5 }
    case 'stitching':
      return { kind: 'rect', center: { x: 0, y: 0 }, width: 1, height: 0.19, rx: 0.095 }
    case 'blush-hatching':
      return path(M(0, -0.5), Q(0.14, 0, 0, 0.5), Q(-0.14, 0, 0, -0.5))
    case 'eyelashes':
      return path(M(-0.16, -0.03), Q(-0.06, 0.56, -0.53, 1), Q(0.11, 0.63, 0.13, -0.02))
    case 'hair-strands':
      return path(M(-0.5, 0), Q(0.03, 0.24, 0.5, -0.08), Q(0.05, 0.15, -0.5, 0))
    case 'metal-glints':
      return path(M(-0.5, 0), Q(0, 0.14, 0.5, 0), Q(0, -0.14, -0.5, 0))
    case 'glitter':
      return path(
        M(0, 0.5),
        Q(0.03, 0.04, 0.38, 0),
        Q(0.03, -0.04, 0, -0.5),
        Q(-0.03, -0.04, -0.38, 0),
        Q(-0.03, 0.04, 0, 0.5),
      )
    case 'embroidery':
      return path(
        M(-0.5, 0),
        Q(-0.15, 0.38, 0, 0),
        Q(0.15, -0.38, 0.5, 0),
        Q(0.15, -0.05, 0, 0),
        Q(-0.15, 0.05, -0.5, 0),
      )
  }
}

export function details(
  source: PathShape,
  r: Detail,
  guide: ArcTable | undefined,
  region: Shape | undefined,
): Group {
  const { commands: _commands, brush: _brush, kind: _kind, ...base } = source
  if (!base.id) throw Error('DetailBrush requires an id for editable marks')
  if (r.region && (!region || guide || base.clip))
    throw Error('Use one valid ClipPath region without an additional spine or clip')
  if (!guide && !region) throw Error('DetailBrush needs a region or a spine')
  const seed = r.seed ?? hashId(base.id)
  const count = Math.max(1, Math.round((r.count ?? 24) * (r.density ?? 1)))
  const positions = region ? scatter(region, count, seed, r.size) : along(guide!, count)
  const variation = r.variation ?? 0.25
  const children = positions.map(({ x, y, angle }, i): Shape => {
    const id = base.id + '-mark-' + (i + 1)
    const random = mulberry32(seed ^ hashId('mark-' + i))
    const rotate = angle + (r.angle ?? 0) + (random() - 0.5) * variation * 40
    const scale = r.size * (1 + variation * (random() - 0.5) * 1.6)
    return {
      ...mark(r.preset),
      id,
      transform: { translate: { x, y }, rotate, scale },
      paint: { stroke: { kind: 'none' }, fill: base.paint?.fill ?? { kind: 'hex', value: '#171638' } },
    }
  })
  return { kind: 'group', ...base, clip: r.region ?? base.clip, children }
}
