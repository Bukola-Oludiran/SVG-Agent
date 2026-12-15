import { projectionSchema, projectSet } from '../spatial/set'
import { compileMotion } from './core'
import { compilePathRig, pathRigSchema } from './path-rig'
import { z } from 'zod'
import { inspectSvg } from '../project/artwork'
import type { MotionSpec, StudioProject, MeshAsset } from './types'
const n = z.number().finite()
const id = z.string().min(1)
export const pivotSchema = z.discriminatedUnion('kind', [
  z
    .object({ kind: z.literal('box'), x: n, y: n, target: id.optional() })
    .strict(),
  z.object({ kind: z.literal('joint'), target: id }).strict(),
  z.object({ kind: z.literal('root') }).strict(),
  z
    .object({
      kind: z.literal('point'),
      x: n,
      y: n,
      space: z.enum(['document', 'normalized']),
    })
    .strict(),
])
const property = z.enum([
  'x',
  'y',
  'rotation',
  'scaleX',
  'scaleY',
  'opacity',
  'angle',
  'visible',
  'paintOrder',
  'projectionFrame',
])
export const easingNames = [
  'linear',
  'power1.in',
  'power1.out',
  'sine.inOut',
  'sine.in',
  'sine.out',
  'power2.in',
  'power2.out',
  'power2.inOut',
  'power3.in',
  'power3.out',
  'back.out(2)',
  'hold',
] as const
const ease = z.enum(easingNames)
const keys = z
  .array(
    z
      .object({ time: n.nonnegative(), value: n, ease: ease.optional() })
      .strict(),
  )
  .min(1)
  .superRefine((ks, ctx) => {
    if (ks.some((k, i) => i > 0 && k.time <= ks[i - 1]!.time))
      ctx.addIssue({
        code: 'custom',
        message: 'Keyframe times must be strictly increasing',
      })
  })
export const motionSchema = z
  .object({
    version: z.literal(1),
    seed: n.int().default(1),
    previewDuration: n.positive().max(3600).default(6),
    steps: n.nonnegative().max(120).optional(),
    presets: z
      .array(
        z
          .object({
            id,
            target: id,
            verb: z.enum([
              'bob',
              'swing',
              'limb',
              'breathe',
              'blink',
              'wag',
              'fade',
              'float',
              'squash',
              'follow',
              'jitter',
            ]),
            amount: n.optional(),
            period: n.positive(),
            delay: n.optional(),
            pivot: pivotSchema.optional(),
            anchor: id.optional(),
            gap: z
              .tuple([n.positive(), n.positive()])
              .refine((g) => g[1] >= g[0], 'Gap range is reversed')
              .optional(),
            closed: n.min(0).max(1).optional(),
            from: n.optional(),
            to: n.optional(),
            ease: ease.optional(),
            property: property.optional(),
            source: z
              .array(z.object({ target: id, property }).strict())
              .min(1)
              .optional(),
            frequency: n.positive().max(30).optional(),
            damping: n.nonnegative().max(4).optional(),
            gain: n.optional(),
            mode: z.enum(['drag', 'lag']).optional(),
            rate: n.positive().max(60).optional(),
          })
          .strict()
          .superRefine((p, ctx) => {
            if (p.verb === 'follow' && !p.source)
              ctx.addIssue({
                code: 'custom',
                message: `Follow preset ${p.id} needs a source channel`,
              })
            if (p.property === 'projectionFrame' || p.source?.some((s) => s.property === 'projectionFrame'))
              ctx.addIssue({ code: 'custom', message: 'Use a track for projectionFrame' })
            if (p.property === 'paintOrder' || p.source?.some((s) => s.property === 'paintOrder'))
              ctx.addIssue({
                code: 'custom',
                message: 'Use a track for paintOrder. Presets cannot read or write it.',
              })
            if (p.property === 'visible')
              ctx.addIssue({
                code: 'custom',
                message: 'Presets cannot drive visible; key it on a track',
              })
            if (p.verb === 'squash' && (p.amount ?? 0.1) <= -1)
              ctx.addIssue({
                code: 'custom',
                message: 'Squash amount must be greater than -1',
              })
          }),
      )
      .default([]),
    tracks: z
      .array(
        z
          .object({
            id,
            target: id,
            property,
            keys,
            projection: z
              .object({
                reason: z.enum(['wing-fold', 'foreshortening']),
                min: n.positive(),
                max: n.positive(),
              })
              .strict()
              .refine((p) => p.min <= p.max, 'Reversed projection bounds')
              .optional(),
            angleLimit: n.positive().max(360).optional(),
            timeEase: ease.optional(),
            pivot: pivotSchema.optional(),
            delay: n.optional(),
            repeat: z.boolean().optional(),
            repeatDelay: n.nonnegative().optional(),
            steps: n.nonnegative().max(120).optional(),
            preserveVolume: z.boolean().optional(),
          })
          .strict(),
      )
      .default([]),
    sequences: z
      .array(
        z
          .object({
            id,
            steps: z
              .array(
                z
                  .object({
                    targets: z.array(id).min(1),
                    values: z
                      .record(property, n)
                      .refine(
                        (v) => !('projectionFrame' in v),
                        'Use a track for projectionFrame',
                      )
                      .refine(
                        (v) => !('paintOrder' in v),
                        'Use a track for paintOrder outside sequences',
                      )
                      .refine(
                        (v) => !('visible' in v),
                        'Sequences cannot drive visible; key it on a track',
                      ),
                    duration: n.positive(),
                    at: z.union([n.nonnegative(), z.string()]).optional(),
                    label: id.optional(),
                    ease: ease.optional(),
                    pivot: pivotSchema.optional(),
                  })
                  .strict(),
              )
              .min(1),
            repeat: z.boolean().optional(),
            repeatDelay: n.nonnegative().optional(),
            delay: n.optional(),
            preserveVolume: z.boolean().optional(),
          })
          .strict(),
      )
      .default([]),
  })
  .strict()
const bone = z
  .object({
    id,
    parent: id.optional(),
    pivot: z.tuple([n, n]),
    tip: z.tuple([n, n]),
  })
  .strict()
export const meshSchema = z
  .object({
    kind: z.literal('mesh'),
    width: n.positive().max(16384),
    height: n.positive().max(16384),
    groups: z
      .array(
        z
          .object({ id, parent: id.optional(), bounds: z.tuple([n, n, n, n]) })
          .strict(),
      )
      .optional(),
    parts: z
      .array(
        z
          .object({
            id,
            parent: id.optional(),
            drawOrder: n,
            rest: z.array(n),
            uv: z.array(n),
            indices: z.array(n.int().nonnegative()),
            texture: z
              .object({
                format: z.enum(['png', 'rawRgba']),
                width: n.int().positive().max(16384),
                height: n.int().positive().max(16384),
                data: z.string(),
                rect: z.tuple([n, n, n.positive(), n.positive()]).optional(),
              })
              .strict(),
            bones: z.array(bone),
            hidden: z.boolean().optional(),
            skin: z
              .object({
                indices: z.array(n.int()),
                weights: z.array(n.min(0).max(1)),
                restWeights: z.array(n.min(0).max(1)),
              })
              .strict(),
            oracle: z
              .object({ angles: z.array(n), positions: z.array(n) })
              .optional(),
          })
          .strict(),
      )
      .min(1),
  })
  .strict()
export function validateMesh(input: unknown): MeshAsset {
  const asset = meshSchema.parse(input) as MeshAsset
  const ids = new Set<string>()
  const groups = new Map((asset.groups ?? []).map((g) => [g.id, g]))
  if (groups.size !== (asset.groups ?? []).length)
    throw new Error('Duplicate group IDs')
  for (const g of groups.values()) {
    ids.add(g.id)
    const seen = new Set([g.id])
    let parent = g.parent
    while (parent) {
      if (seen.has(parent)) throw new Error('Cyclic group hierarchy')
      seen.add(parent)
      const ancestor = groups.get(parent)
      if (!ancestor) throw new Error('Missing group parent')
      parent = ancestor.parent
    }
  }
  for (const p of asset.parts) {
    if (p.parent && !groups.has(p.parent))
      throw new Error('Missing part parent')
    if (ids.has(p.id)) throw new Error(`Duplicate part ${p.id}`)
    ids.add(p.id)
    const count = p.rest.length / 2
    if (
      !Number.isInteger(count) ||
      count < 3 ||
      p.uv.length !== p.rest.length ||
      p.indices.length % 3 ||
      p.indices.some((i) => i >= count)
    )
      throw new Error(`Invalid mesh geometry: ${p.id}`)
    if (
      p.skin.indices.length !== count * 4 ||
      p.skin.weights.length !== count * 4 ||
      p.skin.restWeights.length !== count
    )
      throw new Error(`Invalid skin dimensions: ${p.id}`)
    const byId = new Map(p.bones.map((b) => [b.id, b]))
    if (byId.size !== p.bones.length) throw new Error('Duplicate bone IDs')
    for (const b of p.bones) {
      if (ids.has(b.id)) throw new Error(`Duplicate target ${b.id}`)
      ids.add(b.id)
      const visited = new Set([b.id])
      let parent = b.parent
      while (parent) {
        if (visited.has(parent)) throw new Error('Cyclic bone hierarchy')
        visited.add(parent)
        const ancestor = byId.get(parent)
        if (!ancestor) throw new Error(`Missing parent ${parent}`)
        parent = ancestor.parent
      }
    }
    for (let v = 0; v < count; v++) {
      let sum = p.skin.restWeights[v]!
      for (let k = 0; k < 4; k++) {
        const i = v * 4 + k,
          bi = p.skin.indices[i]!,
          w = p.skin.weights[i]!
        if (bi < -1 || bi >= p.bones.length || (w > 0 && bi < 0))
          throw new Error(`Invalid bone index: ${p.id}`)
        sum += w
      }
      if (Math.abs(sum - 1) > 1e-5)
        throw new Error(`Weights must sum to one: ${p.id}`)
    }
  }
  return asset
}
export function parseMotion(input: unknown): MotionSpec {
  const spec = motionSchema.parse(input) as MotionSpec
  for (const t of spec.tracks) {
    if (t.property === 'paintOrder' && (t.pivot || t.preserveVolume))
      throw Error('A paintOrder track cannot drive a transform ' + t.id)
    if (
      t.projection &&
      (!['scaleX', 'scaleY'].includes(t.property) || t.preserveVolume)
    )
      throw Error('Projection requires an independent scale track ' + t.id)
    if (
      t.angleLimit !== undefined &&
      !['angle', 'rotation'].includes(t.property)
    )
      throw Error('Angle limit requires a rotation or bone angle ' + t.id)
  }
  const ids = [...spec.presets, ...spec.tracks, ...spec.sequences].map(
    (t) => t.id,
  )
  if (new Set(ids).size !== ids.length)
    throw new Error('Track IDs must be unique')
  return spec
}
export function parseProject(input: unknown): StudioProject {
  const p = z
    .object({
      version: z.literal(1),
      source: z
        .object({
          kind: z.enum(['svg', 'moonxml', 'scopper']),
          text: z.string(),
        })
        .strict(),
      asset: z.union([
        z
          .object({
            kind: z.literal('svg'),
            source: z.string(),
            anchors: z.record(pivotSchema).optional(),
            projection: projectionSchema.optional(),
            pathRig: z.lazy(() => pathRigSchema).optional(),
          })
          .strict(),
        meshSchema,
      ]),
      motion: motionSchema,
    })
    .strict()
    .parse(input) as StudioProject
  p.motion = parseMotion(p.motion)
  const clocks = p.motion.tracks.filter((t) => t.property === 'projectionFrame')
  const scene = p.asset.kind === 'svg' ? p.asset.projection : undefined
  if (scene || clocks.length) {
    const clock = clocks[0]
    if (!scene || clocks.length !== 1 || clock?.target !== scene.set.id ||
        clock.pivot || clock.preserveVolume || clock.keys[0]!.time !== 0 ||
        clock.keys.some((k) => !Number.isInteger(k.value) || !scene.lenses[k.value]))
      throw Error('Expected one bound projectionFrame track with valid lens indices')
    if (p.asset.kind !== 'svg') throw Error('Projection requires SVG')
    const { byId, root } = inspectSvg(p.asset.source)
    const group = byId.get(scene.set.id)
    if (group?.localName !== 'g' || group.parentNode !== root)
      throw Error('Expected a root set group')
    for (const layer of scene.set.layers) {
      const node = byId.get(layer.id)
      if (node?.localName !== 'g' || node.parentNode !== group)
        throw Error('Missing set layer ' + layer.id)
      if (layer.hull) {
        const clip = byId.get(layer.id + '-clip')
        if (clip?.localName !== 'clipPath' || clip.parentNode?.parentNode !== node ||
            byId.get(layer.id + '-mask')?.parentNode !== clip)
          throw Error('Missing set mask ' + layer.id)
      }
    }
    for (const id of projectSet(scene.set, scene.lenses[0]!).keys())
      if (byId.get(id)?.localName !== 'polygon') throw Error('Missing set polygon ' + id)
  }
  const order = p.motion.tracks.filter((t) => t.property === 'paintOrder')
  if (order.length) {
    if (p.asset.kind !== 'svg') throw Error('paintOrder requires SVG groups')
    const { root, byId } = inspectSvg(p.asset.source)
    for (const { target } of order) {
      const el = byId.get(target)
      if (el?.localName !== 'g' || el.parentNode !== root)
        throw Error('Expected top-level SVG group for paintOrder on ' + target)
    }
  }
  if (p.asset.kind === 'mesh') p.asset = validateMesh(p.asset)
  if (p.asset.kind === 'svg' && p.asset.pathRig) {
    const rig = compilePathRig(p.asset.pathRig).rig
    const bones = new Set(rig.bones.map((b) => b.id))
    const controlled = new Set(
      [...rig.paths, ...(rig.attachments ?? [])].map((v) => v.id),
    )
    const ids = [
      ...p.asset.source.matchAll(/\sid\s*=\s*["']([^"']+)["']/g),
    ].map((m) => m[1]!)
    for (const id of controlled)
      if (ids.filter((n) => n === id).length !== 1)
        throw Error('Expected unique path binding ' + id)
    for (const id of bones)
      if (ids.includes(id)) throw Error('Bone shadows artwork ' + id)
    for (const preset of p.motion.presets)
      if (bones.has(preset.target) || controlled.has(preset.target))
        throw Error('Apply presets to the common parent of ' + preset.target)
    for (const t of compileMotion(p.motion).tracks) {
      if (bones.has(t.target) !== (t.property === 'angle'))
        throw Error('Expected angle on a path bone: ' + t.target)
      if (
        controlled.has(t.target) &&
        !['opacity', 'visible'].includes(t.property)
      )
        throw Error('Animate the common parent of ' + t.target)
    }
  }
  return p
}
