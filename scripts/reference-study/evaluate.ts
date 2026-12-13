import { z } from 'zod'
import { digest } from '../../src/project/exchange'
import { parseProject } from '../../src/motion/core'
import { actionSchema, bakeReach } from '../../src/motion/ik'
import {
  importReference,
  referenceSchema,
} from '../../src/characters/reference'

const id = z.string().regex(/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,63}$/)
const sha = z.string().regex(/^[0-9a-f]{64}$/)
const positive = z.number().int().positive()
export const protocolSchema = z
  .object({
    version: z.literal(1),
    study: id,
    independent: z.boolean(),
    minReviewers: positive,
    cases: z
      .array(z.object({ id, reference: id, settings: id }).strict())
      .min(1)
      .max(30),
  })
  .strict()
  .refine(
    (p) => new Set(p.cases.map((c) => c.id)).size === p.cases.length,
    'Duplicate case',
  )
export type Protocol = z.infer<typeof protocolSchema>
export const hash = (v: unknown) => digest(JSON.stringify(v))

export function pair(
  read: (name: string) => unknown,
  entry: Protocol['cases'][number],
) {
  const { id } = entry
  const rest = parseProject(read(id + '.rest.project'))
  if (rest.asset.kind !== 'svg') throw Error('Use a rest SVG project')
  const reference = referenceSchema.parse(read(entry.reference))
  const initial = importReference(
    rest,
    read(id + '.character'),
    reference,
    read(entry.settings),
  )
  const keyed = actionSchema.parse(read(id + '.keyed.action'))
  const imported = actionSchema.parse(read(id + '.action'))
  for (const action of [keyed, imported]) {
    const signature = (a: typeof action) => [
      a.fps,
      a.keys.at(-1)?.frame,
      a.upper,
      a.lower,
      a.chain,
      a.grip ?? null,
    ]
    if (
      hash(signature(action)) !== hash(signature(initial.action)) ||
      action.plants?.length
    )
      throw Error(
        'Match the clock, arm, grip and destination profile for ' + id,
      )
    if (!action.required || action.tolerance > 1)
      throw Error('Use required reach targets within one document pixel')
  }
  return {
    method: reference.source.method,
    review: initial.review,
    initialAction: initial.action,
    initialReport: initial.report,
    keyed: { action: keyed, ...bakeReach(rest, keyed) },
    imported: { action: imported, ...bakeReach(rest, imported) },
  }
}

const contact = z
  .object({
    kind: z.literal('grip'),
    start: z.number().int().nonnegative(),
    end: positive,
    checked: positive,
    maxGapDocumentPx: z.number().finite().nonnegative(),
    worstFrame: z.number().finite(),
    ok: z.boolean(),
  })
  .strict()
  .refine(
    (c) =>
      c.end > c.start &&
      c.checked >= c.end - c.start &&
      c.ok === c.maxGapDocumentPx <= 1,
    'Invalid contact evidence',
  )
const result = z
  .object({
    id,
    method: z.enum(['manual', 'extracted', 'synthetic']),
    media: sha,
    first: z.enum(['keyed', 'imported']),
    frames: positive,
    fps: positive,
    keyed: contact.nullable(),
    imported: contact.nullable(),
  })
  .strict()
  .refine(
    (c) =>
      c.keyed?.start === c.imported?.start &&
      c.keyed?.end === c.imported?.end &&
      c.keyed?.checked === c.imported?.checked,
    'Unequal grip coverage',
  )
export const packetSchema = z
  .object({
    protocol: protocolSchema,
    inputs: z.record(sha),
    results: z.array(result),
  })
  .strict()
  .refine(
    (p) =>
      hash(p.results.map((c) => c.id)) ===
      hash(p.protocol.cases.map((c) => c.id)),
    'Missing or reordered case',
  )
export type Packet = z.infer<typeof packetSchema>
const seconds = z.number().finite().nonnegative()
const time = z
  .object({ preparation: seconds, cleanup: seconds, review: seconds })
  .strict()
  .refine((t) => t.preparation + t.cleanup + t.review > 0, 'Unmeasured work')
const timing = z
  .object({
    type: z.literal('timing'),
    protocol: sha,
    rows: z.array(z.object({ id, keyed: time, imported: time }).strict()),
  })
  .strict()
const ballot = z
  .object({
    type: z.literal('ballot'),
    packet: sha,
    reviewer: id,
    rows: z.array(
      z.object({ id, choice: z.enum(['first', 'second', 'tie']) }).strict(),
    ),
  })
  .strict()
const evidence = z.discriminatedUnion('type', [timing, ballot])
function median(list: number[]) {
  const sorted = list.slice().sort((a, b) => a - b)
  return (
    (sorted[Math.floor((list.length - 1) / 2)]! +
      sorted[Math.floor(list.length / 2)]!) /
    2
  )
}
export function score(input: unknown, files: unknown[]) {
  const packet = packetSchema.parse(input)
  const { protocol, results } = packet
  const reviewers = new Set<string>()
  const counts = results.map(() => ({ keyed: 0, imported: 0, tie: 0 }))
  let times: z.infer<typeof timing> | undefined
  for (const file of files) {
    const item = evidence.parse(file)
    if (hash(item.rows.map((r) => r.id)) !== hash(results.map((r) => r.id)))
      throw Error('Expected one row per case in protocol order')
    if (item.type === 'timing') {
      if (item.protocol !== hash(protocol) || times)
        throw Error('Wrong protocol or duplicate timing')
      times = item
    } else {
      if (item.packet !== hash(packet) || reviewers.has(item.reviewer))
        throw Error('Wrong packet or duplicate reviewer')
      reviewers.add(item.reviewer)
      item.rows.forEach(({ choice }, i) => {
        const first = results[i]!.first
        const pick =
          choice === 'tie'
            ? 'tie'
            : choice === 'first'
              ? first
              : first === 'keyed'
                ? 'imported'
                : 'keyed'
        counts[i]![pick]++
      })
    }
  }
  const total = (t: z.infer<typeof time>) =>
    t.preparation + t.cleanup + t.review
  const cleanupSavedSeconds = times
    ? median(times.rows.map((r) => r.keyed.cleanup - r.imported.cleanup))
    : null
  const totalSavedSeconds = times
    ? median(times.rows.map((r) => total(r.keyed) - total(r.imported)))
    : null
  const rows = results.map((r, i) => ({
    id: r.id,
    method: r.method,
    votes: counts[i],
    timing: times?.rows[i] ?? null,
    keyed: r.keyed,
    imported: r.imported,
  }))
  const missing: string[] = [],
    issues: string[] = []
  if (!protocol.independent || results.some((r) => r.method === 'synthetic'))
    missing.push('Independent authorized references')
  if (!times) missing.push('Paired labor measurements')
  if (reviewers.size < protocol.minReviewers) missing.push('Reviewer quorum')
  if (!results.some((r) => r.keyed)) missing.push('A grip comparison')
  if (results.some((r) => r.imported && !r.imported.ok))
    issues.push('Imported grip exceeds one document pixel')
  if (results.some((r) => r.keyed && !r.keyed.ok))
    issues.push('Hand-keyed grip exceeds one document pixel')
  if (cleanupSavedSeconds !== null && cleanupSavedSeconds <= 0)
    issues.push('No median cleanup saving')
  if (counts.reduce((sum, c) => sum + c.imported - c.keyed, 0) < 0)
    issues.push('More votes for hand-keying')
  return {
    study: protocol.study,
    packet: hash(packet),
    reviewers: reviewers.size,
    required: protocol.minReviewers,
    status: missing.length
      ? 'incomplete'
      : issues.length
        ? 'hold'
        : 'eligible-for-human-review',
    missing,
    issues,
    warnings:
      totalSavedSeconds !== null && totalSavedSeconds <= 0
        ? ['No median total labor saving']
        : [],
    medianPairedCleanupSavedSeconds: cleanupSavedSeconds,
    medianPairedTotalSavedSeconds: totalSavedSeconds,
    rows,
  }
}
