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
export const recordSchema = z
  .object({
    version: z.literal(1),
    parent: hash.nullable(),
    data: z.unknown(),
    masters: z.array(z.object({ asset: z.string(), sha: hash })),
    edit: editSchema.optional(),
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
    for (const t of motion.tracks) {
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
