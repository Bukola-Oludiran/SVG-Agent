import { directionRecord } from '../agent/film-direction'
import { actingRequest, actingSheet } from '../characters/performance'
import { continuityRequest, sequenceSchema } from '../film/continuity/schema'
import { secondarySchema } from '../motion/secondary'
import { swimMode, swimSchema } from '../motion/swim'
import { operationSchema } from './revision'
import { z } from 'zod'
import { parseFilm, type FilmProject } from '../film/core'
import { compileMotion, emptyMotion, parseProject } from '../motion/core'
import type { StudioProject } from '../motion/types'
import { inspectSvg, paintChange } from './exchange'

export const hash = z.string().regex(/^[a-f0-9]{64}$/)
export const headSchema = z
  .object({
    version: z.literal(1),
    current: hash,
    past: z.array(hash),
    future: z.array(hash),
    requests: z.array(z.object({ id: z.string(), key: hash, revision: hash })),
  })
  .strict()
export type Head = z.infer<typeof headSchema>
export const editSchema = paintChange.extend({
  asset: z.string().min(1).default('main'),
  backend: z.enum(['native', 'auto', 'vectorcraft']).default('auto'),
  revision: hash,
  requestId: z.string().min(1).max(128),
})
export const swimRequest = editSchema
  .pick({ asset: true, revision: true, requestId: true })
  .extend({ plan: swimSchema, mode: swimMode })
  .strict()
export const secondaryRequest = swimRequest
  .omit({ mode: true })
  .extend({ plan: secondarySchema })
  .strict()
export const revisionSchema = editSchema
  .omit({ target: true, fill: true })
  .extend({
    operation: operationSchema,
  })
const name = z.string().regex(/^[A-Za-z][A-Za-z0-9_.-]{0,79}$/)
const instance = name.refine(
  (v) => !v.includes('--'),
  'Reserved namespace separator',
)
const finite = z.number().finite()
const version = z.number().int().positive().safe()
export const reference = z.object({ id: name, version, hash }).strict()
export type Reference = z.infer<typeof reference>
const request = z
  .object({
    revision: hash,
    requestId: z.string().min(1).max(128),
    instance,
  })
  .strict()
const placement = request.extend({
  parentGroup: name.optional(),
  art: reference,
  material: reference.optional(),
  motion: reference.optional(),
  shot: z.string().min(1).optional(),
  x: finite.default(0),
  y: finite.default(0),
  scale: finite.positive().default(1),
})
export const catalogAction = z.discriminatedUnion('action', [
  placement.extend({ action: z.literal('place') }),
  request.extend({
    action: z.literal('upgrade'),
    art: reference,
    material: reference.optional(),
    motion: reference.optional(),
  }),
  request.extend({ action: z.literal('detach') }),
])
export const catalogLink = placement
  .omit({ revision: true, requestId: true })
  .extend({
    asset: z.string().min(1),
    overrides: z.array(paintChange),
  })
export type CatalogLink = z.infer<typeof catalogLink>
export type CatalogAction = z.infer<typeof catalogAction>
export const searchQuery = z
  .object({
    role: z.string().optional(),
    style: z.string().optional(),
    tags: z.array(z.string()).optional(),
    controls: z.array(z.string()).optional(),
    kind: z.enum(['svg', 'material', 'motion']).optional(),
  })
  .strict()

const text = z.string().trim().min(1).max(1024)
const meta = z
  .object({
    id: name,
    version,
    role: text,
    tags: z.array(text),
    style: text,
    controls: z.array(text),
    provenance: text,
    reuse: text,
  })
  .strict()
const bounds = z
  .object({
    x: finite,
    y: finite,
    width: finite.positive(),
    height: finite.positive(),
  })
  .strict()
export const catalogEntry = z.discriminatedUnion('kind', [
  meta.extend({
    kind: z.literal('svg'),
    source: z.string().min(1).max(8000000),
    bounds,
    anchors: z.array(
      z
        .object({
          target: name,
          x: finite.min(0).max(1),
          y: finite.min(0).max(1),
        })
        .strict(),
    ),
    rig: z.array(name),
    palette: z.array(z.object({ slot: name, target: name }).strict()),
  }),
  meta.extend({
    kind: z.literal('material'),
    source: z
      .array(z.object({ slot: name, fill: paintChange.shape.fill }).strict())
      .min(1),
  }),
  meta.extend({
    kind: z.literal('motion'),
    source: z.unknown(),
    rig: z.array(name).min(1),
  }),
])
export type CatalogEntry = z.infer<typeof catalogEntry>

export const recordSchema = z
  .object({
    version: z.literal(1),
    parent: hash.nullable(),
    data: z.unknown(),
    masters: z.array(z.object({ asset: z.string(), sha: hash })),
    edit: z.union([editSchema, revisionSchema]).optional(),
    links: z.array(catalogLink).optional(),
    action: catalogAction.optional(),
    swim: swimRequest.optional(),
    secondary: secondaryRequest.optional(),
    sequence: sequenceSchema.optional(),
    continuity: continuityRequest.optional(),
    acting: actingSheet.optional(),
    actingEdit: actingRequest.optional(),
    direction: directionRecord.optional(),
    engine: z.string(),
    preview: hash.optional(),
    comparison: z.record(z.unknown()).optional(),
  })
  .strict()
export type Snapshot = z.infer<typeof recordSchema>
export type Project = StudioProject | FilmProject

export function projects(data: Project): Record<string, StudioProject> {
  return 'shots' in data ? data.projects : { main: data }
}

export function parseData(input: unknown): Project {
  const data =
    input && typeof input === 'object' && 'shots' in input
      ? parseFilm(input)
      : parseProject(input)
  for (const project of Object.values(projects(data))) {
    const motion = compileMotion(project.motion)
    if (project.asset.kind !== 'svg') continue
    const { byId } = inspectSvg(project.asset.source)
    const requireId = (id: string) => {
      if (!byId.has(id)) throw Error('Missing motion target ' + id)
    }
    const bones = new Set(project.asset.pathRig?.bones.map((b) => b.id))
    for (const t of motion.tracks) {
      if (t.property === 'angle' && bones.has(t.target)) continue
      requireId(t.target)
      if (t.pivot && 'target' in t.pivot && t.pivot.target)
        requireId(t.pivot.target)
    }
    for (const [id, p] of Object.entries(project.asset.anchors ?? {})) {
      requireId(id)
      if ('target' in p && p.target) requireId(p.target)
    }
  }
  return data
}

export function importData(text: string): Project {
  return parseData(
    text.trimStart().startsWith('<')
      ? {
          version: 1,
          asset: { kind: 'svg', source: text },
          source: { kind: 'svg', text },
          motion: emptyMotion(),
        }
      : JSON.parse(text),
  )
}
