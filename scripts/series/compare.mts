import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { z } from 'zod'
const hash = z.string().regex(/^[a-f0-9]{64}$/)
const report = z.object({
  complete: z.literal(true),
  revision: hash,
  frames: z.array(hash).min(1),
  mix: z.object({ samples: z.number().int().positive() }).optional(),
})
export function compare(left: string, right: string) {
  const get = (dir: string) =>
    report.parse(JSON.parse(readFileSync(join(dir, 'render.json'), 'utf8')))
  const a = get(left),
    b = get(right)
  if (
    a.revision !== b.revision ||
    a.frames.length !== b.frames.length ||
    a.mix?.samples !== b.mix?.samples
  )
    throw Error('Different programs or clocks')
  const changed = a.frames.findIndex((h, i) => h !== b.frames[i])
  if (changed !== -1) throw Error('Different PNG at frame ' + changed)
  function verify(file: string) {
    const sha = (dir: string) =>
      createHash('sha256')
        .update(readFileSync(join(dir, file)))
        .digest('hex')
    const digest = sha(left)
    if (digest !== sha(right)) throw Error('Different ' + file)
    return digest
  }
  return {
    revision: a.revision,
    frames: a.frames.length,
    samples: a.mix?.samples,
    wav: a.mix ? verify('mix.wav') : undefined,
    mp4: verify('film.mp4'),
  }
}
