import { clothFields, simulateCloth } from './cloth'
import { z } from 'zod'
import { surface, drawSurface, frame, surfaceMap, type Surface } from './surface'
import { finite, signed, unit, hex, oval, path, M, L, Z, type Drawing, type Point } from './art'
import type { Shape } from '../ir/types'
import type { Landmark } from './mannequin'
import { mulberry32 } from '../compile/prng'

export const garment = surface.extend({
  type: z.literal('Garment'),
  ...clothFields,
  base: hex.default('#435fda'),
  shade: hex.default('#222369'),
  gloss: hex.default('#91ebff'),
  trim: hex.default('#ff8423'),
  hem: finite.min(0).max(0.35).default(0.13),
  seams: z.array(signed).min(1).max(6).default([-0.59, 0.59]),
  folds: finite.int().min(0).max(16).default(6),
  tension: unit.default(0.44),
  pull: signed.default(0.3),
  seed: finite.int().min(0).max(2147483647).default(0),
  bendJoint: surface.shape.startJoint,
  bendAt: z.enum(['start', 'end']).optional(),
})

// Use a third landmark before or after the panel to measure compression.
// Measure it in world space so orbiting the camera does not change the folds.
function compression(joints: Record<string, Landmark> | undefined, r: z.infer<typeof garment>) {
  if (!r.bendJoint) return { angle: 0, atEnd: false }
  const a = joints?.[r.startJoint ?? '']?.world,
    b = joints?.[r.endJoint ?? '']?.world,
    c = joints?.[r.bendJoint]?.world
  if (!c || !a || !b || a === c || b === c) throw Error('bendJoint needs a distinct third landmark')
  const distance = (p: number[], q: number[]) => Math.hypot(...p.map((v, i) => v - q[i]!))
  const atEnd = r.bendAt ? r.bendAt === 'end' : /(Elbow|Knee)$/.test(r.endJoint!)
  const origin = atEnd ? b : a
  if (!distance(origin, c)) throw Error('bendJoint coincides with the hinge')
  const vector = (p: number[]) => p.map((v, i) => (v - origin[i]!) / distance(origin, p))
  const u = vector(atEnd ? a : b),
    v = vector(c)
  const cos = u.reduce((acc, n, i) => acc + n * v[i]!, 0)
  return { angle: Math.acos(Math.max(-1, Math.min(1, -cos))) / Math.PI, atEnd }
}
export function drawGarment(
  id: string,
  r: z.infer<typeof garment>,
  joints?: Record<string, Landmark>,
): Drawing {
  const s: Surface = { ...r, type: 'Surface' },
    f = frame(s, joints)
  const base = surfaceMap(s, f)
  const simulation = r.cloth === 'off' ? undefined : simulateCloth(base, r)
  const map = simulation?.map ?? base
  const { point, scale } = map,
    random = mulberry32(r.seed)
  const { angle, atEnd } = compression(joints, r)
  const stress = r.tension + (1 - r.tension) * angle
  const detail: Shape[] = []
  const samples = (fn: (u: number) => Point, n = 24) => Array.from({ length: n + 1 }, (_, i) => fn(i / n))
  function panel(name: string, pts: Point[], fill: string, stroke = 'none', width = 0) {
    detail.push(
      path(
        id + '-' + name,
        [M(...pts[0]!), ...pts.slice(1).map((p) => L(...p)), ...(fill === 'none' ? [] : [Z])],
        fill,
        stroke,
        width,
      ),
    )
  }
  const width = (t: number) => Math.max(0.002, r.lineWidth) * scale(t)
  const folds: Point[][] = []
  for (let i = 0; i < r.folds; i++) {
    const sign = i % 2 ? -1 : 1
    const t = (i + 0.6 + random() * 0.26) / (r.folds + 1)
    const pos = t * (1 - angle * 0.52) + (atEnd ? angle * 0.52 : 0)
    const across = 0.43 + random() * 0.33 + stress * 0.47
    const fall = (0.05 + 0.18 * random()) * (pos > 0.5 ? -1 : 1)
    const edge = (h: number) =>
      samples((v) => {
        const u = sign * (1.05 - v * across)
        const y =
          pos + fall * v + r.pull * 0.09 * Math.sin(v * Math.PI) + h * (1 - v) * (0.014 + stress * 0.052)
        return point(Math.min(1, Math.max(0, y)), u)
      }, 12)
    const root = edge(0)
    folds.push([root[0]!, root.at(-1)!])
    panel('fold-' + i, [...root, ...edge(1).reverse()], r.shade)
    panel('ridge-' + i, [...root, ...edge(-0.24).reverse()], r.gloss)
  }
  r.seams.forEach((u, i) => {
    const seam = samples((t) => point(t, u + 0.09 * r.pull * Math.sin(Math.PI * t)), 48)
    panel('seam-' + i, seam, 'none', r.ink, width(0.5) * 1.5)
    panel('piping-' + i, seam, 'none', r.trim, width(0.5) * 0.7)
  })
  if (r.hem) {
    const cross = (at: number) =>
      samples((v) => point(1 - r.hem * (at + 0.22 * Math.pow(v * 2 - 1, 2)), v * 2 - 1))
    panel('hem', [...cross(1), ...samples((v) => point(1, 1 - 2 * v))], r.trim)
    panel('welt', cross(1), 'none', r.ink, width(1))
    panel('edge', cross(0.76), 'none', r.gloss, width(1) * 0.74)
    panel('binding', cross(0.14), 'none', r.ink, width(1) * 1.4)
  }
  const d = drawSurface(id, s, f, detail, map)
  if (r.bendJoint) {
    const t = atEnd ? 1 : 0,
      radius = r.radii[atEnd ? r.radii.length - 1 : 0]! * scale(t)
    d.parts.unshift(oval(id + '-gusset', ...point(t, 0), radius, radius, r.shade, r.ink, width(t)))
  }
  return {
    ...d,
    controls: {
      ...(d.controls as object),
      ...(simulation && { mesh: simulation.controls.mesh }),
      folds,
      stress,
      cloth: simulation?.controls,
      bendDegrees: angle * 180,
    },
  }
}
