import { z } from 'zod'
import {
  evaluateFilm,
  parseFilm,
  shotMotion,
  totalFrames,
  type FilmProject,
} from './core'
import { resolveCues } from './audio'
import { analyzePrinciples } from '../motion/principles'
import {
  compileMotion,
  restValue,
  sampleKeys,
  sampleTrack,
  type Keyframe,
  type PropertyTrack,
} from '../motion/core'

const id = z.string().trim().min(1).max(180)
const frame = z.number().int().min(0).max(1000000)
const signed = z.number().int().min(-1000000).max(1000000)
const number = z.number().finite()
const range = z
  .tuple([frame, frame])
  .refine(([a, b]) => a <= b, 'Inverted limits')
const actor = z
  .object({
    id,
    targets: z.array(id),
    posture: id,
    poses: z.array(id).min(1),
    tempo: range,
    holds: range,
  })
  .strict()
const anchor = z.discriminatedUnion('kind', [
  z
    .object({ kind: z.literal('word'), id, word: id, speaker: id, frame })
    .strict(),
  z.object({ kind: z.literal('frame'), id, frame }).strict(),
  z.object({ kind: z.literal('event'), id, event: id, frame }).strict(),
  z.object({ kind: z.literal('cue'), id, cue: id }).strict(),
])
const channel = z
  .object({
    track: id,
    keys: z
      .array(z.tuple([signed, number]))
      .min(2)
      .optional(),
  })
  .strict()
const beat = z
  .object({
    id,
    actor: id,
    shot: id,
    objective: id,
    attention: id,
    before: id,
    after: id,
    pose: id,
    trigger: id,
    primary: id.optional(),
    offset: signed,
    limits: z.tuple([signed, signed]),
    prepare: frame.default(0),
    recover: frame.min(1),
    channels: z.array(channel).min(1),
  })
  .strict()
const hold = z
  .object({
    id,
    actor: id,
    shot: id,
    start: id,
    reason: id,
    release: id,
    within: frame.min(1),
    channels: z
      .array(
        z
          .object({
            track: id,
            tolerance: number.nonnegative(),
            delta: number.refine((v) => v !== 0),
            point: z.tuple([number, number]).optional(),
          })
          .strict(),
      )
      .min(1),
  })
  .strict()
export const beatSchema = z
  .object({
    version: z.literal(1),
    actors: z.array(actor).min(1),
    anchors: z.array(anchor).min(1),
    lines: z
      .array(
        z.object({ speaker: id, start: frame, end: frame, text: id }).strict(),
      )
      .default([]),
    beats: z.array(beat).max(500),
    holds: z.array(hold).max(500),
  })
  .strict()
export type BeatSheet = z.infer<typeof beatSchema>

function requireValue<T>(v: T | undefined, reason: string): T {
  if (v === undefined) throw Error(reason)
  return v
}
function unique(ids: string[]) {
  if (new Set(ids).size !== ids.length)
    throw Error('Duplicate identifier in ' + ids.join(', '))
}
function bounded(v: number, [lo, hi]: [number, number], label: string) {
  if (v < lo || v > hi) throw Error(label + ' outside limits ' + lo + '–' + hi)
}
export function resolveBeats(film: FilmProject, input: unknown) {
  const sheet = beatSchema.parse(input)
  const total = totalFrames(film)
  if (!sheet.beats.length && !sheet.holds.length)
    throw Error('Empty beat sheet')
  for (const group of [
    sheet.actors,
    sheet.anchors,
    [...sheet.beats, ...sheet.holds],
  ])
    unique(group.map((v) => v.id))
  unique(sheet.actors.flatMap((a) => a.targets))
  const cast = (key: string) =>
    requireValue(
      sheet.actors.find((a) => a.id === key),
      'Missing actor ' + key,
    )
  for (const line of sheet.lines) {
    cast(line.speaker)
    if (line.start >= line.end || line.end > total)
      throw Error('Invalid speech interval')
  }
  const cues = film.audio ? resolveCues(film, film.audio).cues : []
  const anchors = sheet.anchors.map((a) => {
    const f =
      a.kind === 'cue'
        ? requireValue(
            cues.find((c) => c.id === a.cue),
            'Missing audio cue ' + a.cue,
          ).frame
        : a.frame
    bounded(f, [0, total - 1], a.id)
    if (a.kind === 'word') {
      cast(a.speaker)
      const overlaps = sheet.lines.filter((l) => l.start <= f && f < l.end)
      if (overlaps.length && !overlaps.some((l) => l.speaker === a.speaker))
        throw Error('Speaker mismatch ' + a.id)
    }
    return { ...a, frame: f }
  })
  const at = (key: string) =>
    requireValue(
      anchors.find((a) => a.id === key),
      'Missing anchor ' + key,
    ).frame
  const shotRange = (key: string, start: number, last: number) => {
    const shot = evaluateFilm(film, start)
    if (
      start < 0 ||
      last >= total ||
      start > last ||
      shot.shotId !== key ||
      evaluateFilm(film, last).shotId !== key
    )
      throw Error('Outside shot ' + key)
    return film.projects[shot.projectId]!
  }
  const beats = sheet.beats.map((b) => {
    const a = cast(b.actor)
    bounded(b.offset, b.limits, b.id + ' offset')
    bounded(b.prepare + b.recover, a.tempo, b.id + ' tempo')
    if (!a.poses.includes(b.pose)) throw Error('Unknown pose ' + b.pose)
    const accent = at(b.trigger) + b.offset,
      start = accent - b.prepare,
      release = accent + b.recover
    const project = shotRange(b.shot, start, release)
    unique(b.channels.map((c) => c.track))
    for (const c of b.channels) {
      const t = requireValue(
        project.motion.tracks.find((t) => t.id === c.track),
        'Missing track ' + c.track,
      )
      if (!a.targets.includes(t.target))
        throw Error('Wrong actor for ' + c.track)
      if (c.keys) {
        if (
          c.keys[0]![0] !== -b.prepare ||
          c.keys.at(-1)![0] !== b.recover ||
          !c.keys.some(([d]) => d === 0) ||
          c.keys.some(([d], i, keys) => i > 0 && d <= keys[i - 1]![0])
        )
          throw Error(
            'Expected ordered start, accent and release keys for ' + c.track,
          )
      }
    }
    return { ...b, accent, start, release }
  })
  for (const b of beats) {
    const seen = new Set<string>()
    let node = b
    while (node.primary) {
      if (seen.has(node.id)) throw Error('Cyclic beat dependency ' + node.id)
      seen.add(node.id)
      node = requireValue(
        beats.find((v) => v.id === node.primary),
        'Missing primary beat ' + node.primary,
      )
    }
  }
  const holds = sheet.holds.map((h) => {
    const start = at(h.start),
      end = at(h.release),
      deadline = end + h.within
    const a = cast(h.actor)
    if (end <= start) throw Error('Empty hold ' + h.id)
    bounded(end - start, a.holds, h.id + ' hold')
    shotRange(h.shot, start, deadline)
    unique(h.channels.map((c) => c.track))
    for (const c of h.channels)
      if (Math.abs(c.delta) <= c.tolerance)
        throw Error('Release inside hold tolerance')
    return { ...h, first: start, end, deadline }
  })
  for (const [i, h] of holds.entries()) {
    for (const other of holds.slice(0, i)) {
      if (
        h.shot === other.shot &&
        h.first < other.end &&
        other.first < h.end &&
        h.channels.some((c) => other.channels.some((d) => c.track === d.track))
      )
        throw Error('Overlapping holds ' + other.id + ' and ' + h.id)
    }
  }
  return { sheet, anchors, beats, holds }
}

// Use a private project per edited shot. A second instance of the same art keeps
// its own project clock, camera and existing performance holds.
export function bakeBeats(film: FilmProject, input: unknown, stepped = false) {
  const { beats } = resolveBeats(film, input)
  const out = structuredClone(film)
  for (const shot of out.shots) {
    const edits = beats
      .filter((b) => b.shot === shot.id)
      .flatMap((b) =>
        b.channels.flatMap((c) =>
          c.keys ? [{ ...b, track: c.track, keys: c.keys }] : [],
        ),
      )
    if (!edits.length) continue
    const original = out.projects[shot.project]!
    const project = structuredClone(original)
    let key = shot.project + '-beats-' + shot.id
    while (Object.hasOwn(out.projects, key)) key += '-copy'
    out.projects[key] = project
    shot.project = key
    const lanes = new Map<string, typeof edits>()
    for (const e of edits) {
      const t = project.motion.tracks.find((t) => t.id === e.track)!
      if (
        t.repeat ||
        t.delay ||
        t.timeEase ||
        (t.steps ?? project.motion.steps) ||
        (shot.performance?.hold && shot.performance.tracks.includes(t.id)) ||
        ![
          'x',
          'y',
          'rotation',
          'angle',
          'scaleX',
          'scaleY',
          'opacity',
        ].includes(t.property)
      )
        throw Error('Use a continuous independent track for ' + e.track)
      const writers = compileMotion(project.motion).tracks.filter(
        (v) => v.target === t.target && v.property === t.property,
      )
      if (writers.length !== 1)
        throw Error('Multiple writers ' + writers.map((v) => v.id).join(', '))
      const list = lanes.get(t.id) ?? []
      const collision = list.find(
        (b) => b.start <= e.release && e.start <= b.release,
      )
      if (collision)
        throw Error('Conflicting beats ' + collision.id + ' and ' + e.id)
      list.push(e)
      lanes.set(t.id, list)
    }
    const first = beats.find((b) => b.shot === shot.id)!.start
    const origin = first - evaluateFilm(film, first).localFrame
    for (const [track, changes] of lanes) {
      const t = project.motion.tracks.find((t) => t.id === track)!
      const keys: Keyframe[] = []
      for (let i = 0; i < shot.durationFrames; i++) {
        const f = origin + i,
          time = (shot.motionStartFrame + i) / film.fps
        const b = changes.find((c) => f >= c.start && f <= c.release)
        let value = sampleTrack(t, time) ?? restValue(t.property)
        if (b)
          value = sampleKeys(
            b.keys.map(([d, v]) => ({
              time: b.accent + d,
              value: v,
              ease: stepped ? ('hold' as const) : ('sine.inOut' as const),
            })),
            f,
          )
        keys.push({ time, value, ease: stepped ? 'hold' : 'linear' })
      }
      t.keys = keys
    }
  }
  return parseFilm(out)
}

function reading(t: PropertyTrack, time: number, steps?: number) {
  return sampleTrack(t, time, steps) ?? restValue(t.property)
}
export function reviewBeats(film: FilmProject, input: unknown) {
  const { sheet, anchors, beats, holds } = resolveBeats(film, input)
  const raw = new Map<string, ReturnType<typeof analyzePrinciples>>()
  const timeline = film.shots.map((s, index) => {
    const start = film.shots
      .slice(0, index)
      .reduce((v, q) => v + q.durationFrames, 0)
    const end = start + s.durationFrames
    const project = film.projects[s.project]!
    const touched = [...beats, ...holds].some((b) => b.shot === s.id)
    if (touched && !raw.has(s.project))
      raw.set(s.project, analyzePrinciples(project.motion))
    const warnings = touched
      ? raw.get(s.project)!.holds.flatMap((h) => {
          const from =
            start + Math.ceil(h.start * film.fps - 1e-7) - s.motionStartFrame
          const to =
            start + Math.ceil(h.end * film.fps - 1e-7) - s.motionStartFrame
          return from < end && to > start
            ? [
                {
                  ...h,
                  filmStart: Math.max(start, from),
                  filmEnd: Math.min(to, end),
                },
              ]
            : []
        })
      : []
    return {
      shot: s.id,
      project: s.project,
      start,
      end,
      warnings,
      lines: sheet.lines.filter((l) => l.start < end && l.end > start),
    }
  })
  const findings = holds.flatMap((h) => {
    const state = evaluateFilm(film, h.first)
    const shot = film.shots[state.shotIndex]!
    const spec = shotMotion(
      film.projects[state.projectId]!.motion,
      shot,
      film.fps,
    )
    const tracks = compileMotion(spec).tracks
    const actor = sheet.actors.find((a) => a.id === h.actor)!
    const lines = sheet.lines.filter((l) => l.start < h.end && l.end > h.first)
    const camera = state.camera
    let moving = false
    for (let f = h.first + 1; f <= h.deadline; f++) {
      const c = evaluateFilm(film, f).camera
      if (c.x !== camera.x || c.y !== camera.y || c.scale !== camera.scale)
        moving = true
    }
    return h.channels.map((c) => {
      const track = tracks.find((t) => t.id === c.track)
      const context = {
        hold: h.id,
        shot: h.shot,
        actor: h.actor,
        track: c.track,
        target: track?.target,
        first: h.first,
        end: h.end,
        deadline: h.deadline,
        release: h.release,
        reason: h.reason,
        lines,
        voice: lines.length ? 'annotated' : 'unavailable',
        camera: moving ? 'moving' : 'static',
        audio: film.audio ? 'attached' : 'unavailable',
        raw: timeline[state.shotIndex]!.warnings.filter(
          (w) => w.filmStart < h.end && w.filmEnd > h.first,
        ),
      }
      const fail = (status: string) => ({
        ...context,
        status,
        observed: null,
        broken: null,
      })
      if (!track) return fail('missing-track')
      if (!actor.targets.includes(track.target)) return fail('wrong-actor')
      if (
        tracks.some(
          (t) =>
            t !== track &&
            t.target === track.target &&
            t.property === track.property,
        )
      )
        return fail('ambiguous-channel')
      const sample = (f: number) =>
        reading(track, evaluateFilm(film, f).motionTime, spec.steps)
      const base = sample(h.first)
      let broken: number | null = null,
        observed: number | null = null
      for (let f = h.first + 1; f < timeline[state.shotIndex]!.end; f++) {
        const d = sample(f) - base
        if (f < h.end) {
          if (Math.abs(d) > c.tolerance && broken === null) broken = f
        } else if (d * Math.sign(c.delta) >= Math.abs(c.delta) - 1e-8) {
          observed = f
          break
        }
      }
      const status =
        broken !== null
          ? 'broken-hold'
          : observed === null
            ? 'missing-release'
            : observed > h.deadline
              ? 'late-release'
              : 'explained'
      return { ...context, status, observed, broken }
    })
  })
  return {
    version: 1,
    fps: film.fps,
    actors: sheet.actors,
    anchors,
    beats,
    holds,
    timeline,
    raw: Object.fromEntries(raw),
    findings,
    ok: findings.every((f) => f.status === 'explained'),
  }
}
