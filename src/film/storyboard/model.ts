import { z } from 'zod'
import { fingerprint, sequenceSchema } from '../continuity/schema'
import { transitionSchema, type Transition } from '../transitions/plan'
import { totalFrames, type FilmProject } from '../core'
import { resolveCues } from '../audio'

const id = z
  .string()
  .trim()
  .min(1)
  .max(128)
  .refine((v) => !['__proto__', 'constructor', 'prototype'].includes(v))
const frame = z.number().int().nonnegative().max(10_000_000)
const n = z.number().finite()
const digest = z.string().regex(/^[a-f0-9]{64}$/)
const pose = z.tuple([n.nonnegative(), n, n, n.positive()])
const row = z.tuple([id, n.nonnegative(), z.string(), z.array(pose).min(2)])
const requirement = z
  .object({
    kind: z.enum(['drawing', 'turn', 'hand', 'mask', 'prop', 'sound']),
    id,
  })
  .strict()
const beat = z.object({ frame, action: z.string().trim().min(1) }).strict()
const camera = z.object({ frame, x: n, y: n, scale: n.positive() }).strict()
const edit = z
  .object({
    durationFrames: frame.positive(),
    framing: z.array(camera).min(1),
    staging: z.object({ x: n, y: n, zoom: n.positive() }).strict(),
    silhouette: z.object({ show: z.array(id), hide: z.array(id) }).strict(),
    reveal: z.object({ target: id, frame }).strict().nullable(),
    beats: z.array(beat).min(1),
  })
  .strict()
const panel = edit.extend({
  id,
  project: id,
  sourceShot: id.optional(),
  sourceFrame: frame,
  cast: z.array(id),
  environment: id,
  requirements: z.array(requirement),
  cues: z.array(z.object({ id, frame }).strict()),
  dependsOn: z.array(id),
  transition: transitionSchema.shape.transitions.element.optional(),
  approval: digest.nullable(),
  originalCamera: digest.optional(),
})
export const boardSchema = z
  .object({
    version: z.literal(1),
    compiler: z.literal('storyboard-1'),
    film: id,
    fps: z.number().int().min(1).max(120),
    totalFrames: frame.positive(),
    order: z.array(id).min(1).max(512),
    panels: z.array(panel).min(1).max(512),
    overrides: z.record(id, edit.partial()),
    pins: z.record(id, digest),
    originalRows: z.array(row).optional(),
    maxHoldFrames: frame.positive().optional(),
    sequence: sequenceSchema.optional(),
    recipes: z.array(
      z
        .object({
          project: id,
          kind: z.enum(['acting', 'dynamics', 'poses']),
          data: z.record(z.unknown()),
        })
        .strict(),
    ),
  })
  .strict()
export type Board = z.infer<typeof boardSchema>
export type Panel = z.infer<typeof panel>
export type Override = z.infer<typeof edit>
export type Need = z.infer<typeof requirement>
export function match(outgoing: string, incoming: string): Transition {
  return {
    outgoing,
    incoming,
    kind: 'match',
    frames: 0,
    timing: 'fixed',
    handles: { head: 0, tail: 0 },
    weather: 'cut',
    ownership: 'midpoint',
    ease: 'linear',
    audio: { mode: 'carry' },
    protectedCues: [],
    fallback: 'reject',
  }
}
export function effective(b: Board) {
  const map = new Map(b.panels.map((p) => [p.id, p]))
  const ids = new Set(b.order)
  if (
    ids.size !== b.order.length ||
    map.size !== b.panels.length ||
    ids.size !== map.size
  )
    throw Error('Duplicate or missing panel ID')
  for (const name of Object.keys(b.overrides))
    if (!ids.has(name)) throw Error('Orphan override ' + name)
  const seen = new Set<string>()
  let total = 0
  const panels = b.order.map((name, i) => {
    const raw = map.get(name)
    if (!raw) throw Error('Missing panel ' + name)
    const p = { ...raw, ...b.overrides[name] }
    const t = p.transition
    if (
      i === 0 ? t : !t || t.outgoing !== b.order[i - 1] || t.incoming !== name
    )
      throw Error('Missing or invalid boundary at ' + name)
    if (p.dependsOn.some((x) => !seen.has(x)))
      throw Error('Expected an earlier dependency for ' + name)
    seen.add(name)
    for (const list of [p.framing, p.beats]) {
      if (
        list[0]!.frame !== 0 ||
        list.some(
          (key, j) =>
            key.frame >= p.durationFrames ||
            (j > 0 && key.frame <= list[j - 1]!.frame),
        )
      )
        throw Error('Invalid beat or camera duration in ' + name)
    }
    if (
      (p.reveal && p.reveal.frame >= p.durationFrames) ||
      p.cues.some((c) => c.frame >= p.durationFrames)
    )
      throw Error('Event outside ' + name)
    const targets = [
      ...p.silhouette.show,
      ...p.silhouette.hide,
      ...(p.reveal ? [p.reveal.target] : []),
    ]
    if (new Set(targets).size !== targets.length)
      throw Error('Conflicting silhouette or reveal in ' + name)
    total += p.durationFrames - (t?.timing === 'overlap' ? t.frames : 0)
    return p
  })
  if (total !== b.totalFrames)
    throw Error(
      'Conflicting duration. Expected ' +
        b.totalFrames +
        ' frames, got ' +
        total,
    )
  for (const recipe of b.recipes)
    if (!panels.some((p) => p.project === recipe.project))
      throw Error('Unused recipe ' + recipe.project)
  return panels
}
export function importRows(
  film: FilmProject,
  raw: unknown,
  options: {
    maxHoldFrames?: number
    keepCameraSamples?: boolean
    cast?: string[]
    requirements?: Need[]
    sequence?: unknown
  } = {},
) {
  const rows = z.array(row).parse(raw)
  if (rows.length !== film.shots.length)
    throw Error('Missing panel or unexpected camera row')
  const cues = film.audio ? resolveCues(film, film.audio).cues : []
  let cursor = 0
  const panels = rows.map(([name, t, action, keys], i) => {
    const s = film.shots[i]!,
      start = cursor
    const duration = s.durationFrames
    if (
      s.id !== name ||
      Math.abs(start - t * film.fps) > 1e-6 ||
      Math.abs(duration - keys.at(-1)![0] * film.fps) > 1e-6 ||
      keys[0]![0] !== 0
    )
      throw Error('Conflicting ID or duration at ' + name)
    cursor += duration
    const framing = keys.slice(0, -1).map(([time, x, y, scale]) => ({
      frame: Math.round(time * film.fps),
      x,
      y,
      scale,
    }))
    const [, x, y, scale] = keys.at(-1)!
    if (framing.at(-1)!.frame < duration - 1)
      framing.push({ frame: duration - 1, x, y, scale })
    const lines = action.split(/(?<=[.!?])\s+/)
    return {
      id: name,
      sourceShot: name,
      project: s.project,
      sourceFrame: s.motionStartFrame,
      environment: s.project,
      cast: options.cast ?? [],
      requirements: options.requirements ?? [],
      dependsOn: [],
      durationFrames: duration,
      framing,
      originalCamera: options.keepCameraSamples
        ? fingerprint(framing)
        : undefined,
      staging: { x: 0, y: 0, zoom: 1 },
      silhouette: { show: [], hide: [] },
      reveal: null,
      beats: framing.map((k, j) => ({
        frame: k.frame,
        action: lines[Math.min(j, lines.length - 1)],
      })),
      cues: cues
        .filter((c) => c.frame >= start && c.frame < cursor)
        .map((c) => ({ id: c.id, frame: c.frame - start })),
      transition: i ? match(rows[i - 1]![0], name) : undefined,
      approval: null,
    }
  })
  const board = boardSchema.parse({
    version: 1,
    compiler: 'storyboard-1',
    film: film.id,
    fps: film.fps,
    totalFrames: totalFrames(film),
    order: panels.map((p) => p.id),
    panels,
    overrides: {},
    originalRows: rows,
    maxHoldFrames: options.maxHoldFrames,
    sequence: options.sequence,
    recipes: [],
    pins: Object.fromEntries(
      Object.entries(film.projects).map(([key, value]) => [
        key,
        fingerprint(value),
      ]),
    ),
  })
  effective(board)
  return board
}

// A sentence is a panel. A semicolon separates action beats within it.
// Explicit frame budgets take precedence over equal distribution.
export function propose(
  film: FilmProject,
  brief: string,
  options: {
    project: string
    cast: string[]
    environment: string
    totalFrames: number
    ids?: string[]
    durations?: number[]
    requirements?: Need[]
  },
) {
  const lines = brief
    .trim()
    .split(/(?:\n+|(?<=[.!?])\s+)/)
    .filter(Boolean)
  const { width, height, fps } = film
  if (
    !lines.length ||
    lines.length > 512 ||
    options.totalFrames < lines.length ||
    (options.ids && options.ids.length !== lines.length) ||
    (options.durations && options.durations.length !== lines.length)
  )
    throw Error('Missing panel or impossible frame budget')
  const ids =
    options.ids ??
    lines.map((_, i) => 'panel-' + String(i + 1).padStart(2, '0'))
  let cursor = 0
  const panels = lines.map((text, i) => {
    const duration =
      options.durations?.[i] ??
      Math.floor(((i + 1) * options.totalFrames) / lines.length) - cursor
    const sourceFrame = cursor
    cursor += duration
    const actions = text.split(/\s*;\s*/)
    const scale = /\bclose[ -]?up\b/i.test(text)
      ? 1.8
      : /\bmedium\b/i.test(text)
        ? 1.25
        : 1
    const side = /\bleft\b/i.test(text) ? -1 : /\bright\b/i.test(text) ? 1 : 0
    const x = width * (0.5 + side * 0.45 * (1 - 1 / scale))
    const framing = [{ frame: 0, x, y: height / 2, scale }]
    if (duration > 1 && /\b(push in|pull back)\b/i.test(text))
      framing.push({
        frame: duration - 1,
        x: width / 2,
        y: height / 2,
        scale: /push in/i.test(text) ? scale * 1.25 : 1,
      })
    return {
      id: ids[i],
      project: options.project,
      sourceFrame,
      cast: options.cast,
      environment: options.environment,
      requirements: options.requirements ?? [],
      framing,
      durationFrames: duration,
      beats: actions.map((action, j) => ({
        frame: Math.floor((j * duration) / actions.length),
        action,
      })),
      staging: { x: 0, y: 0, zoom: 1 },
      silhouette: { show: [], hide: [] },
      reveal: null,
      cues: [],
      dependsOn: [],
      transition: i ? match(ids[i - 1]!, ids[i]!) : undefined,
      approval: null,
    }
  })
  const board = boardSchema.parse({
    version: 1,
    compiler: 'storyboard-1',
    film: film.id,
    fps,
    totalFrames: options.totalFrames,
    order: ids,
    panels,
    overrides: {},
    recipes: [],
    pins: Object.fromEntries(
      Object.entries(film.projects).map(([key, value]) => [
        key,
        fingerprint(value),
      ]),
    ),
  })
  effective(board)
  return board
}
