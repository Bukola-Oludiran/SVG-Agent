import { z } from 'zod'
import { surface, surfaceMap, frame } from '../illustration/surface'
import { gridMesh, resolveSurface, restKey } from '../illustration/surface-mesh'
import type { Point } from '../illustration/art'
import { contourMetrics } from './path-rig'
import {
  approveDrawing,
  replacement,
  protectedTiming,
} from '../characters/breakdowns'

const n = z.number().finite(),
  unit = n.min(0).max(1),
  span = n.min(1).max(1000)
const deg = n.min(-150).max(150)
const offsets = z
  .array(n.min(-40).max(40))
  .length(5)
  .refine((v) => !v[0] && !v[4], 'Keep attachments fixed')
export const binding = z
  .object({
    id: z.string().regex(/^[a-zA-Z][\w-]{0,32}$/),
    pivot: z.tuple([n, n]),
    mirror: z.boolean(),
    influence: span,
    cuff: span,
    radii: z.array(span).min(3).max(16),
    perspective: n.min(0.5).max(1.5),
    compression: unit,
    stretch: unit,
    falloff: unit,
    guide: n.min(0.01).max(0.5),
    foldAbove: z.boolean(),
    correction: z
      .object({ from: deg, at: deg, to: deg, offsets })
      .strict()
      .optional(),
  })
  .strict()
  .superRefine((b, ctx) => {
    const c = b.correction
    if (
      b.cuff < b.influence ||
      (c && (!(c.from < c.at && c.at < c.to) || c.from * c.to <= 0))
    )
      ctx.addIssue({
        code: 'custom',
        message: 'Check rigid boundary and signed correction range',
      })
  })
export type Binding = z.infer<typeof binding>
const rows = 24
const rad = Math.PI / 180
const smooth = (v: number) => v * v * (3 - 2 * v)
function band(c: Binding['correction'], angle: number) {
  if (!c || angle <= c.from || angle >= c.to) return 0
  return smooth(
    angle < c.at
      ? (angle - c.from) / (c.at - c.from)
      : (c.to - angle) / (c.to - c.at),
  )
}
export function rotate([x, y]: Point, degrees: number): Point {
  const a = degrees * rad
  return [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)]
}
function contour(ring: Point[]) {
  const m = contourMetrics(
    ring.map(([x, y]) => {
      const p = { x, y }
      return { p, i: p, o: p }
    }),
    true,
  )
  if (m.crossed || m.signedArea <= 0) throw Error('Crossed or reversed outline')
}
// Rest x runs from the upper attachment through the pivot to the cuff.
// Mirror the entire parent after deformation, including its rigid child.
export function bindBend(raw: unknown) {
  const b = binding.parse(raw),
    L = b.influence
  const profile = surface.parse({
    type: 'Surface',
    axis: [-1, 0, 1, 0],
    radii: b.radii.map((v) => v / L),
  })
  const map = surfaceMap(profile, frame(profile))
  const mesh = gridMesh(
    (t, u) => {
      const [x, y] = map.point(t, u)
      return [x * L, y * L]
    },
    rows,
    4,
  )
  return { b, mesh, stripe: { key: restKey(mesh), columns: [2, 3] as const } }
}

export function poseBend(
  { b, mesh, stripe }: ReturnType<typeof bindBend>,
  degrees: number,
  f = 0,
) {
  const angle = deg.parse(degrees),
    a = angle * rad,
    side = Math.sign(a),
    strength = Math.abs(a) / Math.PI
  const L = b.influence,
    d = Math.min(
      L,
      L * (0.1 + 0.12 * b.falloff + 0.29 * Math.abs(Math.tan(a / 2))),
    ),
    gain = band(b.correction, angle)
  const R = a ? d / Math.tan(a / 2) : 0
  const positions = mesh.rest.map(([x, r], i): Point => {
    const inner = side * mesh.uv[i]![1] > 0
    const index = 4 * mesh.uv[i]![0],
      k = Math.floor(index),
      delta = b.correction?.offsets
    const edit =
      gain && !inner && delta && k < 4
        ? gain * (delta[k]! + smooth(index - k) * (delta[k + 1]! - delta[k]!))
        : 0
    const y = (r + mesh.uv[i]![1] * edit) * b.perspective
    if (!a || x <= -d) return [x, y]
    if (x >= d) return rotate([x, y], angle)
    // A circular fillet meets both bones tangentially. Restore its inward
    // displacement at the crown along the rotating section normal.
    const t = (x + d) / (2 * d),
      turn = a * t,
      w = Math.sin(Math.PI * t) ** 2
    const offset =
      y +
      r * b.perspective * w * strength * (inner ? -b.compression : b.stretch) -
      0.5 * w ** 0.8 * d * Math.tan(a / 4)
    return [
      -d + (R - offset) * Math.sin(turn),
      2 * R * Math.sin(turn / 2) ** 2 + offset * Math.cos(turn),
    ]
  })
  const posed = resolveSurface({ ...mesh, positions }, f)
  if (posed.restKey !== stripe.key)
    throw Error('Rebind stripe on changed rest mesh')
  if (posed.issues.length)
    throw Error(
      'Frame ' +
        f +
        ': ' +
        posed.issues[0]!.kind +
        ' patch ' +
        posed.issues[0]!.patch,
    )
  const edge = (col: number) => positions.filter((_, i) => i % 5 === col)
  const ribbon = (i: number, j: number) => [...edge(i), ...edge(j).reverse()]
  const outline = ribbon(0, 4),
    paint = ribbon(...stripe.columns)
  contour(outline)
  contour(paint)
  const sections = edge(0).map(([x, y], i) => {
    const [u, v] = positions[5 * i + 4]!,
      reference = 2 * mesh.rest[5 * i + 4]![1] * b.perspective
    const width = Math.hypot(x - u, y - v)
    return { width, reference, error: width / reference - 1 }
  })
  const loss = Math.max(...sections.map((s) => Math.abs(s.error)))
  if (loss > b.guide) throw Error('Width outside projected guide at frame ' + f)
  const point = (row: number, col: number) => positions[row * 5 + col]!
  const col = side > 0 ? 4 : 0,
    root = point(12, col)
  const depth = smooth(Math.min(1, Math.abs(angle) / 105))
  const tip = point(12, side > 0 ? 2 : 3)
  const fold: Point[] =
    Math.abs(angle) < 5
      ? []
      : [
          point(11, col),
          root,
          point(13, col),
          [
            root[0] + depth * (tip[0] - root[0]),
            root[1] + depth * (tip[1] - root[1]),
          ],
        ]
  return {
    angle,
    outline,
    paint,
    fold,
    sections,
    loss,
    positions,
    gain,
    point,
    ribbon,
    cuff: rotate([b.cuff, 0], angle),
  }
}

// An already bent, split drawing has coincident cut edges at rest.
// Extend the exposed rim only. Its compressed edge stays behind the forearm.
export function bendRim(
  pivot: Point,
  edge: Point,
  angle: number,
  stretch: number,
) {
  deg.parse(angle)
  unit.parse(stretch)
  const ray: Point = [edge[0] - pivot[0], edge[1] - pivot[1]]
  if (!Math.hypot(...ray)) throw Error('Missing outside radius')
  return Array.from({ length: rows + 1 }, (_, i): Point => {
    const t = i / rows,
      [x, y] = rotate(ray, angle * t),
      scale = 1 + (Math.sin(Math.PI * t) ** 2 * stretch * Math.abs(angle)) / 180
    return [pivot[0] + x * scale, pivot[1] + y * scale]
  })
}

const index = n.int().min(0).max(4095)
const sheet = z
  .object({
    keys: z
      .array(z.tuple([index, deg]))
      .min(2)
      .max(128),
    overrides: z.array(replacement).max(128),
  })
  .strict()
export function bendSheet(input: unknown) {
  const { keys, overrides } = sheet.parse(input),
    length = keys.at(-1)![0] + 1
  protectedTiming(
    keys.map((k) => k[0]),
    length,
  )
  const edits = new Map(overrides.map((edit) => [edit.frame, edit]))
  for (const { approval, ...rest } of overrides)
    if (
      edits.size !== overrides.length ||
      rest.frame >= length ||
      approveDrawing(rest).approval !== approval
    )
      throw Error('Stale, duplicate or stranded frame override')
  return Array.from({ length }, (_, f) => {
    const i = keys.findIndex(([at]) => at >= f),
      [to, b] = keys[i]!,
      [from, a] = keys[Math.max(0, i - 1)]!
    return {
      frame: f,
      angle: f === to ? b : a + (b - a) * smooth((f - from) / (to - from)),
      override: edits.get(f),
    }
  })
}
