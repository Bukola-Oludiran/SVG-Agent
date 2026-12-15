import { z } from 'zod'
import {
  compileMotion,
  parseProject,
  type PropertyTrack,
  type StudioProject,
} from '../motion/core'
import { inspectSvg } from '../project/artwork'
import { fingerprint } from '../film/continuity/schema'
import { bakeStage } from '../spatial/compile'
import { parseStage } from '../spatial/schema'
import { sampleBodyKeys, type BodyPlan } from './body'
import { spacing, spacingSchema, turn } from './interval'
import type { Point } from '../motion/spaces'

const id = z.string().regex(/^[A-Za-z_][A-Za-z_0-9.-]{0,95}$/)
const frame = z.number().int().min(0).max(14399)
const number = z.number().finite()
const point = z.tuple([number, number])
const style = z.object({ point, angle: number }).strict()
const pose = z
  .object({
    id,
    frame,
    kind: z.enum([
      'key',
      'anticipation',
      'passing',
      'stretch',
      'impact',
      'recovery',
    ]),
    protected: z.boolean().default(false),
    spacing: spacingSchema.default('smooth'),
    hold: frame.default(0),
    arc: point.optional(),
    root: style.extend({ head: number }).optional(),
    hands: z
      .array(style.extend({ socket: id }))
      .max(8)
      .default([]),
  })
  .strict()
const bank = z
  .object({
    normal: id,
    drawings: z
      .array(
        z
          .object({
            target: id,
            at: id,
            offset: z.number().int().min(-14400).max(14400).default(0),
            duration: frame.min(1),
            kind: z.enum(['hold', 'smear']),
            minStrength: number.min(0).max(1).default(0),
          })
          .strict(),
      )
      .min(1)
      .max(256),
  })
  .strict()
const recipe = z
  .object({
    version: z.literal(1),
    actor: id,
    poses: z.array(pose).min(2).max(512),
    banks: z.array(bank).max(32).default([]),
  })
  .strict()
const editSchema = z
  .object({
    strength: number.min(0).max(1).default(1),
    moves: z.array(z.object({ id, frame }).strict()).max(512).default([]),
  })
  .strict()
export type ActingRecipe = z.infer<typeof recipe>
export type ActingEdit = z.infer<typeof editSchema>
type Actor = BodyPlan['actors'][number]
function boundaries(a: Actor, last: number) {
  const locked = new Set([0, last])
  for (const foot of a.feet)
    for (const s of foot.steps) {
      locked.add(s.start)
      locked.add(s.end)
    }
  for (const h of a.hands)
    for (const g of h.grips) {
      locked.add(g.start)
      if (g.end <= last) locked.add(g.end)
    }
  return locked
}
export function validatePoseTiming(
  keys: { id: string; frame: number; source: number; hold: number }[],
) {
  for (const [i, k] of keys.entries()) {
    const next = keys[i + 1]
    if (
      next
        ? next.source <= k.source ||
          next.frame <= k.frame + k.hold ||
          next.source <= k.source + k.hold
        : k.hold !== 0
    )
      throw Error('Reversed keys or excessive hold at ' + k.id)
  }
}
function timeline(a: Actor, last: number, r: ActingRecipe, edit: ActingEdit) {
  const locked = boundaries(a, last),
    seen = new Set<string>(),
    marks = new Set<number>()
  for (const p of r.poses) {
    if (seen.has(p.id) || p.frame > last || marks.has(p.frame))
      throw Error('Duplicate or invalid pose ' + p.id)
    seen.add(p.id)
    marks.add(p.frame)
    if (p.kind === 'impact' || p.protected) locked.add(p.frame)
    if (
      new Set(p.hands.map((h) => h.socket)).size !== p.hands.length ||
      p.hands.some((h) => !a.hands.some((hand) => hand.socket === h.socket))
    )
      throw Error('Invalid hand override on ' + p.id)
  }
  for (const f of [
    ...locked,
    ...a.root.map((k) => k.frame),
    ...a.hands.flatMap((h) => h.free.map((k) => k.frame)),
  ])
    if (!marks.has(f))
      throw Error('Mark the key or contact boundary at frame ' + f)
  const moves = new Map(edit.moves.map((m) => [m.id, m.frame]))
  if (
    moves.size !== edit.moves.length ||
    edit.moves.some((m) => !seen.has(m.id))
  )
    throw Error('Missing or duplicate pose to retime')
  const keys = r.poses.map((p) => {
    const protect = locked.has(p.frame),
      f = moves.get(p.id) ?? p.frame
    if (protect && (f !== p.frame || p.root || p.hands.length))
      throw Error('Protected pose ' + p.id + ' at frame ' + p.frame)
    return { ...p, source: p.frame, frame: f, protected: protect }
  })
  validatePoseTiming(keys)
  return keys
}
type Key = ReturnType<typeof timeline>[number]
const blend = (a: number, b: number, t: number) => a + (b - a) * t
function curve(
  keys: Key[],
  source: Actor['root'] | Actor['hands'][number]['free'],
  strength: number,
  socket?: string,
) {
  const samples = keys.map((k) => {
    const base = sampleBodyKeys(source, k.source)
    const alt = socket ? k.hands.find((h) => h.socket === socket) : k.root
    return {
      point: alt
        ? (base.point.map((x, i) => blend(x, alt.point[i]!, strength)) as Point)
        : base.point,
      angle: alt
        ? blend(base.angle, turn(base.angle, alt.angle), strength)
        : base.angle,
      head:
        !socket && k.root
          ? blend(base.head, turn(base.head, k.root.head), strength)
          : base.head,
    }
  })
  let i = 0
  return Array.from({ length: keys.at(-1)!.frame + 1 }, (_, frame) => {
    if (keys[i + 1]?.frame === frame) i++
    const a = keys[i]!,
      b = keys[i + 1],
      start = a.frame + a.hold
    const u =
      !b || frame <= start
        ? 0
        : spacing((frame - start) / (b.frame - start), a.spacing)
    const left = samples[i]!,
      right = samples[i + 1] ?? left
    const point = left.point.map(
      (x, j) =>
        blend(x, right.point[j]!, u) +
        (!socket && a.arc ? 4 * u * (1 - u) * a.arc[j]! * strength : 0),
    ) as Point
    return {
      frame,
      point,
      angle: blend(left.angle, turn(left.angle, right.angle), u),
      head: blend(left.head, turn(left.head, right.head), u),
      ease: 'hold' as const,
    }
  })
}
function expose(
  base: StudioProject,
  banks: ActingRecipe['banks'],
  keys: Key[],
  strength: number,
  fps: number,
) {
  if (!banks.length) return []
  if (base.asset.kind !== 'svg') throw Error('Expected SVG')
  const { byId } = inspectSvg(base.asset.source)
  const used = new Set(
    compileMotion(base.motion)
      .tracks.filter(
        (t) => t.property === 'visible' || t.property === 'opacity',
      )
      .map((t) => t.target),
  )
  const tracks: PropertyTrack[] = []
  const end = keys.at(-1)!.frame + 1
  for (const b of banks) {
    const parent = byId.get(b.normal)?.parentNode
    const names = new Set([b.normal, ...b.drawings.map((d) => d.target)])
    const active = Array<string>(end).fill(b.normal)
    for (const d of b.drawings) {
      const k = keys.find((k) => k.id === d.at)
      if (!k || d.target === b.normal)
        throw Error('Invalid drawing cue ' + d.target)
      const start = k.frame + d.offset
      if (start < 0 || start + d.duration > end)
        throw Error('Drawing outside shot ' + d.target)
      if (
        keys.some(
          (p) =>
            p.protected &&
            p.frame >= start &&
            p.frame < start + d.duration &&
            (!k.protected || d.minStrength > 0 || d.kind === 'smear'),
        )
      )
        throw Error('Drawing crosses a protected frame: ' + d.target)
      if (strength < d.minStrength) continue
      for (let f = start; f < start + d.duration; f++) {
        if (active[f] !== b.normal)
          throw Error('Overlapping drawings at frame ' + f)
        active[f] = d.target
      }
    }
    for (const target of names) {
      const node = byId.get(target)
      if (
        used.has(target) ||
        !node ||
        node.parentNode !== parent ||
        node.localName !== 'g' ||
        node.hasAttribute('visibility') ||
        node.hasAttribute('display')
      )
        throw Error('Invalid or animated drawing ' + target)
      used.add(target)
      tracks.push({
        id: 'accent:' + target,
        target,
        property: 'visible',
        steps: 0,
        keys: active.flatMap((name, f) =>
          f === 0 || (name === target) !== (active[f - 1] === target)
            ? [
                {
                  time: f / fps,
                  value: Number(name === target),
                  ease: 'hold' as const,
                },
              ]
            : [],
        ),
      })
    }
  }
  return tracks
}
export function bakeActing(
  base: StudioProject,
  rigInput: unknown,
  bodyInput: unknown,
  stageInput: unknown,
  recipeInput: unknown,
  editInput: unknown = {},
) {
  const { rig, plan, stage } = parseStage(stageInput, rigInput, bodyInput)
  const r = recipe.parse(recipeInput),
    edit = editSchema.parse(editInput)
  const a = plan.actors.find((a) => a.id === r.actor)
  if (!a) throw Error('Unknown actor ' + r.actor)
  if (plan.frames > 4096)
    throw Error('Split acting takes longer than 4096 frames')
  const keys = timeline(a, plan.frames - 1, r, edit)
  a.root = curve(keys, a.root, edit.strength)
  for (const h of a.hands)
    h.free = curve(keys, h.free, edit.strength, h.socket).map(
      ({ frame, point, angle, ease }) => ({ frame, point, angle, ease }),
    )
  const extra = expose(base, r.banks, keys, edit.strength, plan.fps)
  const decorated = parseProject({
    ...base,
    motion: { ...base.motion, tracks: [...base.motion.tracks, ...extra] },
  })
  const { project, report, sample } = bakeStage(decorated, rig, plan, stage)
  const motion = compileMotion(project.motion)
  const locks = keys
    .filter((k) => k.protected)
    .map(({ id, frame }) => ({
      id,
      frame,
      pose: fingerprint([
        rig.artHash,
        motion
          .sample(frame / plan.fps)
          .map((s) => ({ ...s, value: Number(s.value.toFixed(8)) })),
      ]),
    }))
  const contacts = Array.from({ length: plan.frames }, (_, f) =>
    sample(f)
      .contacts.filter((c) => c.contact)
      .map((c) => ({
        actor: c.actor,
        socket: c.socket,
        kind: c.contact,
        target: c.world,
        prop: c.prop,
        handle: c.handle,
      })),
  )
  return {
    project,
    body: plan,
    recipe: r,
    edit,
    report: {
      ...report,
      locks,
      targets: fingerprint(contacts),
      keys: keys.map(({ id, frame, source, kind, hold, protected: fixed }) => ({
        id,
        frame,
        source,
        kind,
        hold,
        fixed,
      })),
    },
  }
}
export function compareActing(
  a: ReturnType<typeof bakeActing>['report'],
  b: ReturnType<typeof bakeActing>['report'],
) {
  if (a.frames !== b.frames || a.fps !== b.fps || a.targets !== b.targets)
    throw Error('Contact targets or timing changed')
  if (fingerprint(a.locks) !== fingerprint(b.locks))
    throw Error('Protected pose or drawing changed')
  return { frames: a.frames, locks: a.locks.length, targets: a.targets }
}
