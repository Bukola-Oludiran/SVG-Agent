import { z } from 'zod'
import { digest } from '../../src/project/exchange'
import {
  readFileSync,
  writeFileSync,
  mkdirSync,
  copyFileSync,
  readdirSync,
} from 'node:fs'
import { join } from 'node:path'
const note = z.string().trim().min(1).max(4000).nullable()
const response = z
  .object({
    version: z.literal(1),
    cut: z.string().regex(/^[a-f0-9]{64}$/),
    ended: z.boolean(),
    normal: z.boolean(),
    seeks: z.number().int().nonnegative(),
    action: note,
    issues: note,
    marks: z
      .array(
        z
          .object({ seconds: z.number().min(0).max(180), meaning: note })
          .strict(),
      )
      .max(60),
    approval: z.enum(['Yes', 'With changes', 'No', 'Unsure']).nullable(),
  })
  .strict()
export function summarize(
  cut: string,
  forms: unknown[],
  invited: number | null = null,
) {
  if (
    invited !== null &&
    (!Number.isSafeInteger(invited) || invited < forms.length)
  )
    throw Error('Check the invitation count')
  const rows = forms.map((raw) => {
    const data = response.parse(raw)
    if (data.cut !== cut) throw Error('Response belongs to a different film')
    return {
      ...data,
      uninterrupted: data.ended && data.normal && data.seeks === 0,
    }
  })
  const count = (vote: string | null) =>
    rows.filter((r) => r.approval === vote).length
  return {
    cut,
    invited,
    received: rows.length,
    missing: invited === null ? null : invited - rows.length,
    uninterrupted: rows.filter((r) => r.uninterrupted).length,
    votes: {
      yes: count('Yes'),
      conditional: count('With changes'),
      no: count('No'),
      unsure: count('Unsure'),
      blank: count(null),
    },
    status:
      rows.length < 3
        ? 'Independent review pending'
        : 'Check first exposures and viewer independence before interpreting responses',
    rows,
  }
}
export function screen(file: string, folder: string) {
  const cut = digest(readFileSync(file))
  mkdirSync(folder)
  copyFileSync(file, join(folder, 'screening.mp4'))
  writeFileSync(
    join(folder, 'index.html'),
    readFileSync(new URL('./screening.html', import.meta.url), 'utf8').replace(
      '__HASH__',
      cut,
    ),
  )
  return cut
}
export function collect(file: string, folder: string, invited: number | null) {
  const forms = readdirSync(folder, { withFileTypes: true })
    .filter((e) => e.isFile() && e.name.endsWith('.json'))
    .map((e) => JSON.parse(readFileSync(join(folder, e.name), 'utf8')))
  return summarize(digest(readFileSync(file)), forms, invited)
}
