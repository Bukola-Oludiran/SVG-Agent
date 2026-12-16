import { z } from 'zod'
import { parseFilm } from './core'
import { fingerprint } from './continuity/schema'

export const undoSchema = z
  .object({
    version: z.literal(1),
    source: z.string(),
    edited: z.string(),
    links: z.array(
      z.object({ shot: z.string().min(1), from: z.string(), to: z.string() }),
    ),
  })
  .strict()
export function undoPatch(input: unknown, record: unknown) {
  const film = parseFilm(input),
    undo = undoSchema.parse(record)
  if (fingerprint(film) !== undo.edited)
    throw Error('Film has changed since the patch')
  for (const link of undo.links) {
    const s = film.shots.find((s) => s.id === link.shot)
    if (!s || s.project !== link.to || !Object.hasOwn(film.projects, link.from))
      throw Error('Invalid shot reversal')
    s.project = link.from
    delete film.projects[link.to]
  }
  if (fingerprint(film) !== undo.source)
    throw Error('Reversal does not restore the source')
  return parseFilm(film)
}
