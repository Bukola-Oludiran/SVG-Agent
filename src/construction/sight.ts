import { z } from 'zod'
import { type V, type P, vec, placement, positive, viewSchema, camera, close, add, mul, mix } from './space'
import type { Part } from './board'

/** A second camera inside the drawing demonstrates how the station, field
 * and picture plane determine the relationship between object and image. */
export const sightItem = z
  .object({
    ...placement,
    type: z.literal('sight'),
    view: viewSchema.default({ azimuth: 0, elevation: 0, distance: 5, fov: 46 }),
    plane: positive.default(2.65),
    points: z
      .array(vec)
      .min(1)
      .max(40)
      .default([
        [-1.4, -0.84, 0.4],
        [1.32, -0.84, 0.4],
        [1.32, 0.94, 0.4],
        [-1.4, 0.94, 0.4],
      ]),
    closed: z.boolean().default(true),
  })
  .strict()
export function drawSight(p: Part, s: z.infer<typeof sightItem>) {
  const v = camera(s.view)
  if (v.curved || v.ortho) throw Error('The sight pyramid needs an internal pinhole camera')
  const plane = (q: P) => v.atDepth(q, s.plane)
  const bounds: V[] = [plane([-1, -1]), plane([1, -1]), plane([1, 1]), plane([-1, 1])]
  const center = plane(v.view.shift)
  p.line('picture-plane', close(bounds), { pen: 'rim' })
  p.line('axis', [v.eye, v.view.target], { pen: 'axis' })
  p.dot('station', p.plot(v.eye), 'ink', 'accent', 0.013)
  p.dot('principal', p.plot(center), 'ink', 'bone')
  p.pin('station', v.eye)
  p.pin('principal', center)
  for (const pt of bounds) p.guide('cone', [v.eye, pt], 'forms', 'under')
  p.guide('horizontal', [plane([-1, v.view.shift[1]]), plane([1, v.view.shift[1]])], 'landmarks', 'bone')
  p.guide('vertical', [plane([v.view.shift[0], -1]), plane([v.view.shift[0], 1])], 'landmarks', 'bone')
  const hits = s.points.map((pt, i) => {
    const obs = v.project(pt),
      point = plane(obs.p)
    p.guide('sight-line', [v.eye, pt], 'forms', 'bone')
    p.dot('object', p.plot(pt), 'landmarks', 'bone')
    p.dot('hit', p.plot(point), 'landmarks', 'accent', 0.009)
    const check = mix(v.eye, pt, s.plane / obs.depth)
    p.measure('sample-' + i, {
      object: p.world(pt),
      onPlane: p.world(point),
      rayPoint: p.world(check),
      image: obs.p,
      depth: obs.depth,
    })
    return point
  })
  const path = (pts: V[]) => (s.closed && pts.length > 2 ? close(pts) : pts)
  p.line('subject', path(s.points), { pen: 'line', weight: 1.7 })
  p.line('image', path(hits), { pen: 'accent', weight: 1.75 })
  const xp = add(v.eye, mul(v.right, 0.11)),
    xm = add(v.eye, mul(v.right, -0.11))
  p.line('station-bar', [xp, xm], { pen: 'dark' })
  p.measure('setup', { internal: v.view, depth: s.plane, fieldWidth: (2 * s.plane) / v.lens.focal })
}
