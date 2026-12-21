import { z } from 'zod'
import {
  type P,
  type Camera,
  X,
  Y,
  Z,
  xy,
  vec,
  placement,
  sub,
  add,
  mix,
  dist,
  dot,
  distance2,
  camera,
  rad,
  clamp,
} from './space'
import { matchUnderlay, type Line } from './draft'
import type { ConstructionPlan } from './index'

const line = z.tuple([xy, xy])
const family = z.tuple([line, line])
export const matchItem = z
  .object({
    type: z.literal('underlay'),
    id: placement.id,
    familyX: family,
    familyZ: family,
    principal: xy.default([0, 0]),
    reference: z.object({ image: line, from: vec, to: vec }).strict().optional(),
    verify: z
      .array(z.object({ axis: z.enum(['x', 'y', 'z']), line }).strict())
      .max(32)
      .default([]),
  })
  .strict()
export type Underlay = z.input<typeof matchItem>
type Known = NonNullable<Underlay['reference']>
const axes = { x: X, y: Y, z: Z }
function acute([u, v]: P, [x, y]: P) {
  const d = Math.hypot(u, v) * Math.hypot(x, y)
  if (d < 1e-12) throw Error('Choose separate points for each direction')
  return Math.asin(clamp(Math.abs(u * y - v * x) / d)) / rad
}
const diff = ([[a, b], [x, y]]: Line): P => [x - a, y - b]
function testLine(c: Camera, { axis, line }: NonNullable<Underlay['verify']>[number]) {
  const vp = c.vp(axes[axis])
  if (vp.kind === 'end-on') throw Error('Choose an axis that projects to an observable line')
  const [[x, y], [u, v]] = line
  const dir: P = vp.kind === 'finite' ? [vp.point[0] - (x + u) / 2, vp.point[1] - (y + v) / 2] : vp.direction
  const degrees = acute(diff(line), dir)
  return { axis, degrees, endpointDrift: distance2(...line) * Math.sin(degrees * rad) }
}

/** The two image rays yield sight depths s and t with
 *   (P1-P0) = t * ray1 - s * ray0.
 * A noisy drawing can give two slightly different eye positions. Report
 * the least-squares miss and the error after reprojecting both endpoints. */
function place(view: ReturnType<typeof matchUnderlay>['view'], g: Known) {
  const cam = camera(view)
  const ray = (p: P) => sub(cam.atDepth(p, 1), cam.eye)
  const a = ray(g.image[0]),
    b = ray(g.image[1]),
    d = sub(g.to, g.from)
  const aa = dot(a, a),
    bb = dot(b, b),
    ab = dot(a, b),
    det = aa * bb - ab * ab
  if (det < 1e-11 * aa * bb || dist(g.from, g.to) < 1e-8)
    throw Error('The reference edge needs a visible length in the picture and world')
  const ad = dot(a, d),
    bd = dot(b, d)
  const s = (ab * bd - bb * ad) / det,
    t = (aa * bd - ab * ad) / det
  if (Math.min(s, t) < 0.0001) return
  const x = add(g.from, a, -s),
    y = add(g.to, b, -t),
    eye = mix(x, y)
  const distance = Math.max(0.1, (s + t) / 2)
  const actual = camera({ ...view, distance, target: add(eye, cam.toward, -distance) })
  if (Math.min(actual.depth(g.from), actual.depth(g.to)) <= actual.lens.near) return
  const errors = [distance2(actual.plot(g.from), g.image[0]), distance2(actual.plot(g.to), g.image[1])]
  return { eye, worldMiss: dist(x, y), reprojection: Math.max(...errors), errors, view: actual.view }
}

/** Work exclusively from drawn lines. The underlying photograph is never
 * part of the source, the report or the compiled SVG. Verification edges do
 * not participate in fitting. */
export function registerUnderlay(input: Underlay) {
  const s = matchItem.parse(input)
  const m = matchUnderlay(s.familyX, s.familyZ, s.principal)
  const separation = [s.familyX, s.familyZ].map(([a, b]) => acute(diff(a), diff(b)))
  const known = s.reference
  const solutions = known
    ? [m.azimuth, m.alternateAzimuth]
        .flatMap((azimuth) => {
          const result = place({ ...m.view, azimuth }, known)
          return result ? [result] : []
        })
        .sort((a, b) => a.reprojection - b.reprojection)
    : []
  if (known && !solutions.length)
    throw Error('The reference puts the scene behind the camera. Check the edge direction and endpoints.')
  const ambiguous =
    !known ||
    (solutions.length > 1 && Math.abs(solutions[0]!.reprojection - solutions[1]!.reprojection) < 1e-7)
  const best = solutions[0]
  const view = best?.view ?? m.view
  const verification = s.verify.length ? s.verify.map((edge) => testLine(camera(view), edge)) : []
  return { ...m, separation, position: best, ambiguous, verification, view }
}

export function matchConstruction(plan: ConstructionPlan, id?: string): ConstructionPlan {
  if (plan.sheet) throw Error('Apply reference perspective in a single view')
  const candidates = plan.items.filter((i): i is Underlay => i.type === 'underlay' && (!id || i.id === id))
  if (candidates.length !== 1) throw Error('Choose one underlay with two perpendicular line families.')
  const solution = registerUnderlay(candidates[0]!)
  const view = { ...plan.camera, ...solution.view, projection: 'perspective' as const }
  camera(view)
  return { ...plan, camera: view }
}
