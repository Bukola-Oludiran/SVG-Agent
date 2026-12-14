import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { z } from 'zod'
import { parseFilm } from '../src/film/core'
import { emptyMotion } from '../src/motion/types'
import { verifyPin } from '../src/project/catalog'
import { reference } from '../src/project/schema'
import { propose, boardSchema } from '../src/film/storyboard/model'
import { cloud } from '../src/film/transitions/cloud'
export const read = (path: string) => JSON.parse(readFileSync(path, 'utf8'))
const spec = z
  .object({
    id: z.string(),
    title: z.string(),
    source: z.string(),
    project: z.string(),
    cast: z.array(z.string()),
    environment: z.string(),
    brief: z.string(),
    width: z.number().optional(),
    height: z.number().optional(),
    fps: z.number().optional(),
    totalFrames: z.number().int().positive(),
    ids: z.array(z.string()).optional(),
    durations: z.array(z.number().int().positive()).optional(),
    requirements:
      boardSchema.shape.panels.element.shape.requirements.optional(),
    pin: reference.optional(),
    recipe: z
      .object({
        kind: z.enum(['acting', 'dynamics', 'poses']),
        file: z.string(),
      })
      .strict()
      .optional(),
    transition: z
      .object({
        kind: z.enum(['mask', 'dissolve']),
        frames: z.number().int().min(2),
      })
      .strict()
      .optional(),
  })
  .strict()
export function proposeFile(path: string) {
  const s = spec.parse(read(path))
  const file = (p: string) => resolve(dirname(path), p)
  const { project, width, height, fps = 24, totalFrames } = s
  const src = file(s.source)
  let data = s.source.endsWith('.svg') ? readFileSync(src, 'utf8') : read(src)
  if (s.pin) {
    const item = verifyPin(data, s.pin)
    if (item.kind !== 'svg') throw Error('Expected a pinned SVG drawing')
    data = item.source
  }
  if (typeof data === 'string')
    data = {
      version: 1,
      asset: { kind: 'svg', source: data },
      source: { kind: 'svg', text: data },
      motion: { ...emptyMotion(), previewDuration: totalFrames / fps },
    }
  const source = parseFilm(
    data.shots
      ? data
      : {
          version: 1,
          id: s.id,
          title: s.title,
          width,
          height,
          fps,
          background: '#101c30',
          projects: { [project]: data },
          shots: [
            {
              id: 'source',
              durationFrames: totalFrames,
              project,
              camera: [{ frame: 0, x: width! / 2, y: height! / 2, scale: 1 }],
            },
          ],
        },
  )
  if (source.id !== s.id) throw Error('Use the source film ID')
  source.title = s.title
  const board = propose(source, s.brief, s)
  if (s.recipe)
    board.recipes.push({
      project,
      kind: s.recipe.kind,
      data: read(file(s.recipe.file)),
    })
  if (s.transition) {
    const { kind, frames } = s.transition,
      head = Math.floor(frames / 2)
    for (const p of board.panels)
      if (p.transition)
        p.transition = {
          ...p.transition,
          frames,
          handles: { head, tail: frames - head },
          kind,
          mask: kind === 'mask' ? cloud : undefined,
          ease: 'sine.inOut',
        }
  }
  return { source, board }
}
