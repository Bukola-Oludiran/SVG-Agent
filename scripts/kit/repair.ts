import { z } from 'zod'
import { sha256 } from '@noble/hashes/sha256'
import { bytesToHex } from '@noble/hashes/utils'
import type { Entry, Library } from './motion'
import { retargetAction } from '../../src/characters/actions'
import type { Point } from '../../src/motion/spaces'

const number = z.number().finite()
const pinSchema = z
  .object({
    frame: number.int().nonnegative(),
    delta: z.tuple([number, number]),
  })
  .strict()
export type Pin = z.infer<typeof pinSchema>
const pinsSchema = z
  .array(pinSchema)
  .max(2048)
  .refine(
    (pins) => new Set(pins.map((p) => p.frame)).size === pins.length,
    'Duplicate pin',
  )
const session = z
  .object({
    version: z.literal(1),
    edits: z
      .array(
        z
          .object({
            id: z.string(),
            base: z.string().regex(/^[0-9a-f]{64}$/),
            pins: pinsSchema,
          })
          .strict(),
      )
      .max(120),
  })
  .strict()

export function gaps(e: Entry) {
  const { start, end } = e.clip.active
  // Leave the attachment, the first fractional seek segment and the
  // release plateau untouched. The sweep repeats its last key on exit.
  return e.occlusions
    .flatMap((g) => {
      const a = Math.max(start + (e.recipe.grip ? 2 : 0), g.start)
      const b = Math.min(end - 1, g.end)
      return b > a ? [{ start: a, end: b }] : []
    })
    .sort((a, b) => b.end - b.start - (a.end - a.start) || a.start - b.start)
}

// Interpolate corrections in arm-length units. Each gap has two virtual
// pins with zero movement on its surrounding protected frames.
export function repaired(e: Entry, changes: Pin[]) {
  if (!changes.length) return e.recipe
  const pins = pinsSchema.parse(changes).sort((a, b) => a.frame - b.frame)
  const keys = e.recipe.keys.slice()
  let used = 0
  for (const g of gaps(e)) {
    const local = pins.filter((p) => p.frame >= g.start && p.frame < g.end)
    if (!local.length) continue
    used += local.length
    const controls: Pin[] = [
      { frame: g.start - 1, delta: [0, 0] },
      ...local,
      { frame: g.end, delta: [0, 0] },
    ]
    for (let i = 1; i < controls.length; i++) {
      const a = controls[i - 1]!,
        b = controls[i]!
      for (let f = Math.max(g.start, a.frame); f < b.frame; f++) {
        const key = keys[f]!
        const t = (f - a.frame) / (b.frame - a.frame)
        const offset: Point = [
          key.offset[0] + a.delta[0] * (1 - t) + b.delta[0] * t,
          key.offset[1] + a.delta[1] * (1 - t) + b.delta[1] * t,
        ]
        keys[f] = { ...key, offset }
      }
    }
  }
  if (used !== pins.length)
    throw Error(
      'Edit only missing frames inside the action. Contact boundaries are protected.',
    )
  return { ...e.recipe, keys }
}

export function checkedRecipe(e: Entry, pins: Pin[], rigs: Library['rigs']) {
  const recipe = repaired(e, pins)
  for (const rig of Object.values(rigs)) {
    const { report } = retargetAction(rig.rest, rig.profile, recipe)
    if (report.failures.length || report.maxError > 1e-5)
      throw Error('This correction exceeds the arm reach.')
  }
  return recipe
}
const fingerprint = (e: Entry) =>
  bytesToHex(sha256(JSON.stringify([e.clip, e.recipe])))
export type Edits = Map<string, Pin[]>
export function serialize(entries: Entry[], edits: Edits) {
  return {
    version: 1,
    edits: entries.flatMap((e) => {
      const id = e.recipe.id,
        pins = edits.get(id)
      return pins?.length ? [{ id, base: fingerprint(e), pins }] : []
    }),
  }
}
export function restore(data: Library, input: unknown): Edits {
  const result: Edits = new Map()
  for (const { id, base, pins } of session.parse(input).edits) {
    const e = data.entries.find((item) => item.recipe.id === id)
    if (!e || fingerprint(e) !== base || result.has(id) || !pins.length)
      throw Error('Missing, repeated or changed recording: ' + id)
    checkedRecipe(e, pins, data.rigs)
    result.set(id, pins)
  }
  return result
}
