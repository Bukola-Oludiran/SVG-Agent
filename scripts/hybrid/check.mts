import { inspectProjection } from '../../src/spatial/blender'
import { project } from '../../src/film/projection'
import type { production } from './demo.mts'

// Match the actual solid corners, not the target points stored in the cache.
export function check(scene: ReturnType<typeof production>, raw: unknown) {
  const { cache } = inspectProjection(raw)
  const { projection, plan } = scene
  const { meta } = cache
  if (
    meta.width !== 960 ||
    meta.height !== 540 ||
    meta.start !== 1 ||
    meta.frames !== plan.frames ||
    meta.fps !== plan.fps
  )
    throw Error('Expected the courier shot clock and viewport')
  const corners = new Map(
    projection.set.layers
      .filter((l) => ['gate', 'worktop', 'desk'].includes(l.id))
      .flatMap((l) =>
        l.hull!.map((point, i) => [l.id + '-' + i, point] as const),
      ),
  )
  if (corners.size !== cache.points.length || !corners.size)
    throw Error('Incomplete set probe list')
  let maxError = 0
  for (const [i, row] of cache.rows.entries()) {
    for (const p of row.samples) {
      const point = corners.get(p.id)
      if (!point) throw Error('Unexpected corner ' + p.id)
      const q = project(projection.lenses[i]!, point)
      const error = Math.hypot(q.point[0] - p.point[0], q.point[1] - p.point[1])
      if (error > 0.01 || Math.abs(p.depth - q.depth) > 0.01)
        throw Error('Stale corner ' + p.id + ' at frame ' + i)
      maxError = Math.max(maxError, error)
    }
  }
  return {
    frames: meta.frames,
    blender: cache.blender,
    corners: corners.size,
    samples: meta.frames * corners.size,
    maxError,
  }
}
