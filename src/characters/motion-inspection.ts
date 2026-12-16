import { z } from 'zod'
import { parseFilm } from '../film/core'
import { fingerprint } from '../film/continuity/schema'
import { undoPatch, undoSchema } from '../film/patch-undo'
import { applyFaces, facePlan } from './face-coverage'
import { applyJoints, jointPlan } from './joint-coverage'

const name = z.string().trim().min(1).max(140)
const point = z.tuple([z.number().finite(), z.number().finite()])
const socket = z.object({ target: name, point, onProp: point }).strict()
const handoff = z
  .object({
    shot: name,
    prop: name,
    sender: socket,
    receiver: socket,
    catch: z.number().int().positive(),
    release: z.number().int().positive(),
    tolerance: z.number().min(0).max(1),
  })
  .strict()
  .refine(
    (v) =>
      v.catch < v.release &&
      new Set([v.prop, v.sender.target, v.receiver.target]).size === 3,
    'Use separate grips and a shared contact interval',
  )
export const inspection = z
  .object({
    version: z.literal(1),
    joints: jointPlan,
    faces: facePlan,
    handoff: handoff.optional(),
  })
  .strict()
export type Inspection = z.infer<typeof inspection>
export function inspectMotion(input: unknown, request: unknown) {
  const source = parseFilm(input),
    recipe = inspection.parse(request)
  const names = new Set(recipe.joints.jobs.map((j) => j.shot))
  if (recipe.faces.patches.some((p) => p.shots.some((id) => !names.has(id))))
    throw Error('Each face needs a joint study on the same shot')
  const h = recipe.handoff
  if (h) {
    const shot = source.shots.find((s) => s.id === h.shot)
    if (!shot || !names.has(h.shot) || h.release >= shot.durationFrames)
      throw Error('Choose a handoff inside a reviewed shot')
  }
  // Isolate face changes from the intended changes outside the face.
  const joints = applyJoints(source, recipe.joints)
  const faces = applyFaces(joints.film, recipe.faces)
  return {
    source,
    recipe,
    intermediate: joints.film,
    film: faces.film,
    undo: { version: 1 as const, joints: joints.undo, faces: faces.undo },
    id: fingerprint([joints.undo.source, faces.undo.edited, recipe]),
  }
}
export function undoInspection(film: unknown, input: unknown) {
  const r = z
    .object({ version: z.literal(1), joints: undoSchema, faces: undoSchema })
    .strict()
    .parse(input)
  return undoPatch(undoPatch(film, r.faces), r.joints)
}

const grade = z.enum(['accept', 'rework', 'unsure'])
const take = z
  .object({ connection: grade, drawing: grade, acting: grade })
  .strict()
const digest = z.string().regex(/^[a-f0-9]{64}$/)
const ballot = z
  .object({
    version: z.literal(1),
    review: digest,
    takes: z.tuple([take, take]),
    notes: z.string().max(3000),
  })
  .strict()
export const reviewKey = z
  .object({ study: digest, review: digest, first: z.enum(['before', 'after']) })
  .strict()
export function verdict(
  study: string,
  passed: boolean,
  originalMiss: boolean,
  order: unknown,
  input: unknown,
) {
  const key = reviewKey.parse(order),
    vote = ballot.parse(input)
  if (key.study !== study || vote.review !== key.review)
    throw Error('Ballot does not match this inspection')
  const [before, after] =
    key.first === 'before' ? vote.takes : [vote.takes[1], vote.takes[0]]
  const agreement =
    before.connection === (originalMiss ? 'rework' : 'accept') &&
    after.connection === 'accept'
  return {
    study,
    review: key.review,
    before,
    after,
    notes: vote.notes,
    agreement,
    passed,
    ready:
      passed &&
      agreement &&
      after.drawing === 'accept' &&
      after.acting === 'accept',
  }
}
