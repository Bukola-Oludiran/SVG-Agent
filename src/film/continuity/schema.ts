import { z } from 'zod'
import { particleSchema } from '../particles'
import type { FilmProject } from '../core'
import { sha256 } from '@noble/hashes/sha256'
import { bytesToHex } from '@noble/hashes/utils'

const id = z.string().trim().min(1).max(128)
const reason = z.string().trim().min(1).max(500)
const frame = z.number().int().min(0).max(10_000_000)
const digest = z.string().regex(/^[0-9a-f]{64}$/)
const edge = { outgoing: id, incoming: id }
const domain = z.enum([
  'particles',
  'wind',
  'lighting',
  'appearance',
  'ownership',
  'motion',
  'audio',
  'facing',
  'gaze',
])
const rule = z
  .object({
    id,
    domain,
    shots: z.array(id).min(2).max(256),
    policy: z.enum(['continue', 'preserve', 'change', 'reset']),
    entity: id.optional(),
    property: id.optional(),
    tolerance: z.number().finite().nonnegative().optional(),
    source: z
      .object({
        shot: id,
        field: z.literal('particles'),
        recipe: particleSchema.optional(),
        hash: digest.optional(),
      })
      .strict()
      .optional(),
    clock: z.literal('sequence').optional(),
    fade: z
      .object({ anchor: z.literal('filmEnd'), durationFrames: frame.min(2) })
      .strict()
      .optional(),
    at: z
      .object({ shot: id, frame: z.literal(0) })
      .strict()
      .optional(),
    scope: z
      .object({
        revision: digest,
        range: z.tuple([frame, frame]),
        target: id,
        rule: id,
      })
      .strict()
      .optional(),
    from: id.optional(),
    to: id.optional(),
    reason: reason.optional(),
  })
  .strict()
  .superRefine((r, ctx) => {
    const fail = (message: string) => ctx.addIssue({ code: 'custom', message })
    if (r.policy === 'reset' || r.policy === 'change') {
      if (!r.reason || r.shots.length !== 2)
        fail('Declare a reason at exactly one cut')
    }
    if (
      r.scope &&
      (r.policy !== 'reset' ||
        r.scope.rule !== r.id ||
        r.scope.target !== (r.entity ?? r.shots[1]) ||
        r.scope.range[1] <= r.scope.range[0])
    )
      fail('Invalid reset scope')
    if (r.policy === 'change') {
      if (!r.from || !r.to || r.from === r.to || r.at?.shot !== r.shots[1])
        fail('Declare distinct values at the incoming cut')
    } else if (r.from || r.to || r.at) fail('Unexpected change fields')
    if (r.domain === 'particles' && r.policy === 'continue') {
      if (r.source?.shot !== r.shots[0] || r.clock !== 'sequence')
        fail('Select the first shot as particle source')
    } else if (r.policy !== 'reset' && (r.source || r.clock || r.fade))
      fail('Only a continuing particle sequence can own a recipe')
    if (r.domain !== 'particles' && (r.source || r.clock || r.fade))
      fail('Unexpected weather settings')
    if (
      r.policy === 'continue' &&
      !['particles', 'wind', 'motion', 'audio'].includes(r.domain)
    )
      fail('Use preserve for discrete state')
    if (
      ['motion', 'audio', 'appearance', 'ownership', 'wind'].includes(
        r.domain,
      ) &&
      !r.entity
    )
      fail('Missing entity')
    if (r.domain === 'motion' && !r.property) fail('Missing motion property')
    if (r.property && r.domain !== 'motion') fail('Unexpected property')
    if (r.tolerance !== undefined && r.domain !== 'motion')
      fail('Tolerance requires motion')
    if (['particles', 'gaze', 'facing'].includes(r.domain) && r.entity)
      fail('Unexpected entity')
  })
export const sequenceSchema = z
  .object({
    version: z.literal(1),
    filmId: id,
    rules: z.array(rule).max(256),
    bindings: z
      .array(
        z
          .object({
            entity: id,
            project: id,
            target: id,
            variant: id.optional(),
            anchor: id.optional(),
            material: id.optional(),
            light: id.optional(),
            palette: id.optional(),
          })
          .strict(),
      )
      .max(2048)
      .default([]),
    handles: z
      .array(
        z
          .object({
            ...edge,
            before: frame.max(240),
            after: frame.max(240),
            camera: z.literal('hold'),
          })
          .strict(),
      )
      .max(256)
      .default([]),
    lockedFrames: z.array(frame).max(256).default([]),
  })
  .strict()
export type Sequence = z.infer<typeof sequenceSchema>
export type Rule = Sequence['rules'][number]
export const operationSchema = z.discriminatedUnion('operation', [
  z.object({ operation: z.literal('reset'), rule: id, reason }).strict(),
  z.object({ operation: z.literal('repair'), rule: id }).strict(),
  z
    .object({
      operation: z.literal('moveCut'),
      ...edge,
      deltaFrames: z
        .number()
        .int()
        .min(-240)
        .max(240)
        .refine((n) => n !== 0),
    })
    .strict(),
])
export type Operation = z.infer<typeof operationSchema>
export const continuityRequest = z
  .object({
    revision: digest,
    requestId: id,
    sequence: sequenceSchema.optional(),
    edit: operationSchema,
  })
  .strict()
export const fingerprint = (v: unknown) =>
  bytesToHex(sha256(new TextEncoder().encode(JSON.stringify(v))))
// Only sources relevant to this cut invalidate a recorded exception.
export function resetScope(film: FilmProject, r: Rule, cut: number) {
  const shots = r.shots.map((id) => film.shots.find((s) => s.id === id)!)
  const range: [number, number] = [
    Math.max(cut - 6, cut - shots[0]!.durationFrames),
    cut + Math.min(6, shots[1]!.durationFrames),
  ]
  const revision = fingerprint([
    film.id,
    film.fps,
    film.width,
    film.height,
    shots,
    shots.map((s) => film.projects[s.project]),
    r.domain === 'audio' ? film.audio : null,
  ])
  return { revision, range, target: r.entity ?? r.shots[1]!, rule: r.id }
}
export function resolveSequence(film: FilmProject, input: unknown) {
  const sequence = sequenceSchema.parse(input)
  if (sequence.filmId !== film.id)
    throw Error('Sequence belongs to a different film')
  const indices = new Map(film.shots.map((s, i) => [s.id, i]))
  const unique = new Set<string>()
  function reserve(...parts: string[]) {
    const key = JSON.stringify(parts)
    if (unique.has(key))
      throw Error('Duplicate or conflicting continuity rule: ' + key)
    unique.add(key)
  }
  function index(id: string) {
    const i = indices.get(id)
    if (i === undefined) throw Error('Unknown shot ' + id)
    return i
  }
  for (const b of sequence.bindings) {
    if (!Object.hasOwn(film.projects, b.project))
      throw Error('Unknown project ' + b.project)
    reserve('binding', b.entity, b.project)
    reserve('target', b.target, b.project)
  }
  for (const h of sequence.handles) {
    if (index(h.outgoing) + 1 !== index(h.incoming))
      throw Error('Handles require adjacent shots')
    if (h.before + h.after > 240)
      throw Error('Combined camera handles exceed 240 frames')
    reserve('handle', h.incoming)
  }
  for (const r of sequence.rules) {
    reserve('rule', r.id)
    const start = index(r.shots[0]!)
    for (const [k, id] of r.shots.entries()) {
      if (index(id) !== start + k)
        throw Error('Expected an ordered, contiguous shot sequence')
      if (k) reserve('edge', id, r.domain, r.entity ?? '', r.property ?? '')
      if (r.policy === 'continue' && r.domain === 'particles')
        reserve('weather', id)
    }
    if (
      r.fade &&
      r.policy === 'continue' &&
      r.shots.at(-1) !== film.shots.at(-1)!.id
    )
      throw Error('Film fade must end on the last shot')
  }
  const starts = [0]
  for (const shot of film.shots)
    starts.push(starts.at(-1)! + shot.durationFrames)
  if (sequence.lockedFrames.some((f) => f >= starts.at(-1)!))
    throw Error('Lock outside film')
  return { sequence, starts, index }
}
