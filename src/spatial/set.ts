import { z } from 'zod'
import {
  lensSchema,
  point3Schema,
  project,
  type Lens,
  type V3,
} from '../film/projection'
import type { Point } from '../motion/spaces'

const id = z.string().regex(/^[A-Za-z_][A-Za-z0-9_-]{0,80}$/)
const color = z.string().regex(/^#[0-9a-fA-F]{6}$/)
const vertices = z.array(point3Schema).min(3).max(256)
const surface = z
  .object({
    id,
    points: vertices,
    fill: color,
    ink: color.optional(),
    weight: z.number().finite().positive().max(50).optional(),
    opacity: z.number().min(0).max(1).optional(),
    // For solids, order vertices clockwise as seen from outside.
    cull: z.boolean().optional(),
    effect: z.boolean().optional(),
  })
  .strict()
const layer = z
  .object({
    id,
    hull: vertices.optional(),
    surfaces: z.array(surface).min(1).max(1024),
  })
  .strict()
export const setSchema = z
  .object({
    version: z.literal(1),
    id,
    layers: z.array(layer).min(1).max(64),
  })
  .strict()
  .superRefine((s, ctx) => {
    const ids = [
      s.id,
      ...s.layers.flatMap((l) => [
        l.id,
        ...(l.hull ? [l.id + '-clip', l.id + '-mask', l.id + '-rim'] : []),
        ...l.surfaces.map((p) => p.id),
      ]),
    ]
    if (new Set(ids).size !== ids.length)
      ctx.addIssue({ code: 'custom', message: 'Duplicate set ID' })
  })
export type StageSet = z.infer<typeof setSchema>
export const projectionSchema = z
  .object({ set: setSchema, lenses: z.array(lensSchema).min(1).max(14400) })
  .strict()
export type Projection = z.infer<typeof projectionSchema>

function cross(a: Point, b: Point, c: Point) {
  return (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
}
// Convex solids only. Rebuild both contours as the camera passes a corner.
function outline(points: Point[]) {
  const sorted = points.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1])
  function half(list: Point[]) {
    const chain: Point[] = []
    for (const p of list) {
      while (chain.length > 1 && cross(chain.at(-2)!, chain.at(-1)!, p) <= 0)
        chain.pop()
      chain.push(p)
    }
    return chain.slice(0, -1)
  }
  const hull = half(sorted).concat(half(sorted.reverse()))
  if (hull.length < 3) throw Error('Degenerate foreground mask')
  return hull
}
export function projectSet(set: StageSet, lens: Lens) {
  const output = new Map<string, string>()
  const screen = (p: V3) => project(lens, p).point
  const coordinates = (p: Point[]) =>
    p.map(([x, y]) => x.toFixed(4) + ',' + y.toFixed(4)).join(' ')
  for (const l of set.layers) {
    if (l.hull) {
      const mask = coordinates(outline(l.hull.map(screen)))
      output.set(l.id + '-mask', mask)
      output.set(l.id + '-rim', mask)
    }
    for (const face of l.surfaces) {
      const p = face.points.map(screen)
      output.set(
        face.id,
        face.cull && cross(p[0]!, p[1]!, p[2]!) <= 0 ? '' : coordinates(p),
      )
    }
  }
  return output
}
export function setMarkup({ set, lenses }: Projection) {
  const points = projectSet(set, lenses[0]!)
  const polygon = (id: string, style: string) =>
    `<polygon id="${id}" points="${points.get(id)}" ${style}/>`
  const layers = set.layers
    .map((l) => {
      const clip = l.id + '-clip'
      const defs = l.hull
        ? `<defs><clipPath id="${clip}" clipPathUnits="userSpaceOnUse">${polygon(l.id + '-mask', '')}</clipPath></defs>`
        : ''
      const rim = l.hull
        ? polygon(
            l.id + '-rim',
            'fill="none" stroke="#201c39" stroke-width="4" stroke-linejoin="round"',
          )
        : ''
      const faces = l.surfaces
        .map((p) =>
          polygon(
            p.id,
            `fill="${p.fill}" opacity="${p.opacity ?? 1}" stroke="${p.ink ?? 'none'}" stroke-width="${p.weight ?? 1}" stroke-linejoin="round"${p.effect ? ' data-set-effect="true"' : ''}`,
          ),
        )
        .join('')
      return `<g id="${l.id}">${defs}<g${l.hull ? ' clip-path="url(#' + clip + ')"' : ''}>${faces}</g>${rim}</g>`
    })
    .join('')
  return `<g id="${set.id}">${layers}</g>`
}
export function bindSet(
  rig: Projection,
  byId: Map<string, SVGGraphicsElement>,
) {
  // Film scopes IDs inside defs per shot. Find each matte within its own layer.
  const nodes = new Map(byId)
  for (const l of rig.set.layers)
    if (l.hull) {
      const mask = byId
        .get(l.id)
        ?.querySelector<SVGPolygonElement>('clipPath > polygon')
      if (!mask) throw Error('Missing matte on ' + l.id)
      nodes.set(l.id + '-mask', mask)
    }
  const original = new Map<string, string>()
  for (const name of projectSet(rig.set, rig.lenses[0]!).keys()) {
    const el = nodes.get(name)
    if (el?.localName !== 'polygon') throw Error('Missing set polygon ' + name)
    original.set(name, el.getAttribute('points') ?? '')
  }
  const apply = (row: Map<string, string>) => {
    for (const [id, points] of row)
      nodes.get(id)!.setAttribute('points', points)
  }
  let last: number | undefined
  return (frame?: number) => {
    if (frame === last) return
    if (frame === undefined) apply(original)
    else {
      const lens = rig.lenses[frame]
      if (!lens) throw Error('Missing projection frame ' + frame)
      apply(projectSet(rig.set, lens))
    }
    last = frame
  }
}
