import { z } from 'zod'
import { fingerprint } from '../film/continuity/schema'
import { point3Schema } from '../film/projection'
import { actionSchema, bakeReach, type ReachAction } from '../motion/ik'
import { parseProject } from '../motion/core'
import { inspectSvg } from '../project/artwork'

const n = z.number().finite()
const name = z.string().min(1).max(128)
const id = z.string().regex(/^[A-Za-z_][A-Za-z_0-9.-]{0,95}$/)
const pixel = z.tuple([n, n])
const limit = n.int().min(2).max(2048)
const points = z
  .array(
    z
      .object({
        id,
        object: name,
        local: point3Schema,
        occluders: z.array(name).max(32).default([]),
      })
      .strict(),
  )
  .min(1)
  .max(64)
  .superRefine((list, ctx) => {
    const seen = new Set<string>()
    for (const p of list) {
      if (seen.has(p.id))
        ctx.addIssue({ code: 'custom', message: 'Duplicate point ' + p.id })
      seen.add(p.id)
      if (
        new Set(p.occluders).size !== p.occluders.length ||
        p.occluders.includes(p.object)
      )
        ctx.addIssue({
          code: 'custom',
          message: 'Invalid occluders for ' + p.id,
        })
    }
  })
export const projectionRequest = z
  .object({ version: z.literal(1), start: n.int(), end: n.int(), points })
  .strict()
  .refine(
    (r) => limit.safeParse(r.end - r.start + 1).success,
    'Supply 2 to 2048 consecutive Blender frames',
  )
const dimension = n.int().positive().max(16384)
const metadata = z
  .object({
    width: dimension,
    height: dimension,
    fps: n.int().min(1).max(120),
    start: n.int(),
    frames: limit,
    units: z
      .object({
        system: z.enum(['NONE', 'METRIC', 'IMPERIAL']),
        metersPerUnit: n.positive(),
      })
      .strict(),
    camera: name,
  })
  .strict()
const row = z.tuple([n, n, n, n])
const optics = z
  .object({
    mm: n.positive(),
    sensor: z.tuple([n.positive(), n.positive()]),
    fit: z.enum(['AUTO', 'HORIZONTAL', 'VERTICAL']),
    shift: pixel,
    near: n.positive(),
    far: n.positive(),
    matrix: z.tuple([row, row, row, row]),
  })
  .strict()
const sample = z
  .object({
    id,
    world: point3Schema,
    point: pixel,
    depth: n,
    hit: z.object({ object: name, depth: n }).strict().nullable(),
  })
  .strict()
const cacheSchema = z
  .object({
    version: z.literal(1),
    blender: name,
    meta: metadata,
    points,
    rows: z
      .array(
        z
          .object({
            frame: n.int(),
            lens: optics,
            samples: z.array(sample).min(1).max(64),
          })
          .strict(),
      )
      .min(2)
      .max(2048),
  })
  .strict()
const digest = z.string().regex(/^[a-f0-9]{64}$/)
const expected = metadata.extend({ cameraHash: digest })
const bindingSchema = z
  .object({ point: id, expected, action: actionSchema.omit({ keys: true }) })
  .strict()
export type BlenderCache = z.infer<typeof cacheSchema>
export type ProjectionBinding = z.input<typeof bindingSchema>
type Optics = z.infer<typeof optics>
type Format = z.infer<typeof metadata>

// Blender camera-local -Z is the viewing direction. The pixel origin
// changes once, at export. Shift is relative to the fitted sensor axis.
export function intrinsics({ width, height }: Format, l: Optics) {
  const vertical = l.fit === 'VERTICAL' || (l.fit === 'AUTO' && height > width)
  const extent = vertical ? height : width
  const focal = (extent * l.mm) / l.sensor[l.fit === 'VERTICAL' ? 1 : 0]
  return {
    focal,
    cx: width / 2 - l.shift[0] * extent,
    cy: height / 2 + l.shift[1] * extent,
  }
}
function checkCamera(l: Optics, frame: number) {
  const [x, y, z, last] = l.matrix
  const fail = () => {
    throw Error(
      'Invalid camera transform or clipping at Blender frame ' + frame,
    )
  }
  if (last.some((v, i) => v !== Number(i === 3)) || l.near >= l.far) fail()
  const axes = [x, y, z]
  for (const [i, a] of axes.entries())
    for (const [j, b] of axes.entries()) {
      if (
        Math.abs(a[0] * b[0] + a[1] * b[1] + a[2] * b[2] - Number(i === j)) >
        1e-5
      )
        fail()
    }
  const determinant =
    x[0] * (y[1] * z[2] - y[2] * z[1]) -
    x[1] * (y[0] * z[2] - y[2] * z[0]) +
    x[2] * (y[0] * z[1] - y[1] * z[0])
  if (determinant < 0) fail()
}
export function inspectProjection(raw: unknown, contract?: unknown) {
  const cache = cacheSchema.parse(raw)
  const { meta, rows, points } = cache
  if (rows.length !== meta.frames)
    throw Error('Projection frame count mismatch')
  const cameraHash = fingerprint([meta, rows.map((r) => r.lens)])
  const lock = { ...meta, cameraHash }
  if (contract !== undefined) {
    const target = expected.parse(contract)
    for (const k of Object.keys(lock) as (keyof typeof lock)[]) {
      if (fingerprint(target[k]) !== fingerprint(lock[k]))
        throw Error(
          'Camera mismatch: ' +
            k +
            '. Re-export the projection or update the shot binding.',
        )
    }
  }
  let maxPixelError = 0,
    maxDepthError = 0
  const stats = points.map((p) => ({
    id: p.id,
    offscreen: [] as number[],
    occluded: [] as number[],
  }))
  for (const [i, { frame, lens, samples }] of rows.entries()) {
    if (frame !== meta.start + i || samples.length !== points.length)
      throw Error(
        'Incomplete or unordered projection at Blender frame ' +
          (meta.start + i),
      )
    checkCamera(lens, frame)
    const { cx, cy, focal } = intrinsics(meta, lens)
    const [a, b, c] = lens.matrix
    for (const [j, s] of samples.entries()) {
      const p = points[j]!,
        stat = stats[j]!
      const label = p.id + ' at Blender frame ' + frame
      if (s.id !== p.id) throw Error('Expected point ' + label)
      if (s.depth <= lens.near || s.depth >= lens.far)
        throw Error('Invalid depth for ' + label)
      if (s.hit) {
        if (
          !p.occluders.includes(s.hit.object) ||
          s.hit.depth <= lens.near ||
          s.hit.depth >= s.depth
        )
          throw Error('Invalid occlusion for ' + label)
        stat.occluded.push(i)
      }
      // Reproject from the stored camera-to-world matrix independently of Blender.
      const local = (k: 0 | 1 | 2) =>
        (s.world[0] - a[3]) * a[k] +
        (s.world[1] - b[3]) * b[k] +
        (s.world[2] - c[3]) * c[k]
      const depth = -local(2),
        [x, y] = s.point
      const dz = Math.abs(depth - s.depth)
      const error = Math.hypot(
        cx + (local(0) * focal) / depth - x,
        cy - (local(1) * focal) / depth - y,
      )
      if (!(
        depth > lens.near &&
        depth < lens.far &&
        Number.isFinite(error) &&
        dz <= 1e-5 * Math.max(1, depth) &&
        error <= 0.01
      ))
        throw Error('Camera projection mismatch for ' + label)
      maxPixelError = Math.max(maxPixelError, error)
      maxDepthError = Math.max(maxDepthError, dz)
      if (x < 0 || x >= meta.width || y < 0 || y >= meta.height)
        stat.offscreen.push(i)
    }
  }
  return {
    cache,
    expected: lock,
    report: {
      revision: fingerprint(cache),
      cameraHash,
      frames: meta.frames,
      samples: rows.length * points.length,
      maxPixelError,
      maxDepthError,
      points: stats,
    },
  }
}
export type Projection = ReturnType<typeof inspectProjection>
export function projectedKeys({ cache }: Projection, point: string) {
  const j = cache.points.findIndex((p) => p.id === point)
  if (j < 0) throw Error('Unknown Blender point ' + point)
  return cache.rows.map((r, frame) => ({
    frame,
    point: r.samples[j]!.point,
    ease: 'linear' as const,
  }))
}
export function bakeProjectedReach(
  base: unknown,
  raw: unknown,
  binding: unknown,
) {
  const project = parseProject(base)
  const options = bindingSchema.parse(binding)
  const projection = inspectProjection(raw, options.expected)
  const { width, height, fps } = projection.cache.meta
  if (options.action.fps !== fps) throw Error('Reach fps does not match camera')
  if (project.asset.kind !== 'svg')
    throw Error('Use an SVG project for projected reaches')
  const { root } = inspectSvg(project.asset.source)
  const view = root
    .getAttribute('viewBox')
    ?.trim()
    .split(/[\s,]+/)
    .map(Number)
  if (
    !view ||
    view.length !== 4 ||
    view.some((x, i) => x !== [0, 0, width, height][i])
  )
    throw Error('SVG viewBox does not match the projection resolution')
  const action: ReachAction = {
    ...options.action,
    keys: projectedKeys(projection, options.point),
  }
  const result = bakeReach(project, action)
  return { ...result, action, projection: projection.report }
}
