import { z } from 'zod'
import { resolveCues } from '../film/audio'
import { targetIds, type FilmProject } from '../film/core'
import {
  resolveSequence,
  sequenceSchema,
  type Sequence,
} from '../film/continuity/schema'

const name = z.string().trim().min(1).max(128)
const digest = z.string().regex(/^[a-f0-9]{64}$/)
const subject = z
  .object({
    id: name,
    noun: name,
    label: name,
    aliases: z.array(name).default([]),
  })
  .strict()
export const directionProfile = z
  .object({
    version: z.literal(1),
    film: name,
    targets: z
      .array(subject.extend({ shots: z.array(name).optional() }))
      .default([]),
    sounds: z.array(subject).default([]),
    sequence: sequenceSchema.optional(),
  })
  .strict()
export const directionRequest = z
  .object({
    revision: digest,
    requestId: name,
    instruction: z.string().trim().min(1).max(800),
    choice: z.union([name, z.array(name).min(1).max(12)]).optional(),
    corrections: z.array(z.string().min(1).max(800)).max(8).default([]),
  })
  .strict()
export const directionRecord = z
  .object({
    request: directionRequest,
    profile: digest,
    evidence: z
      .array(
        z
          .object({
            frame: z.number().int().nonnegative(),
            before: digest,
            after: digest,
          })
          .strict(),
      )
      .min(1),
  })
  .strict()
export const approvalSchema = z
  .object({ preview: digest, approval: digest })
  .strict()
const families = [
  'weather',
  'camera',
  'visibility',
  'motion',
  'paint',
  'sound',
] as const
type Family = (typeof families)[number]
type Action =
  | { kind: 'weather'; rule: string; shot: string; fade: number }
  | { kind: 'camera'; shot: string; axis: 'x' | 'scale'; value: number }
  | {
      kind: 'visibility'
      shot: string
      target: string
      frame: number
      visible: boolean
    }
  | {
      kind: 'motion'
      shot: string
      target: string
      frame: number
      frames: number
    }
  | { kind: 'paint'; shot: string; target: string; fill: string }
  | { kind: 'sound'; clip: string; gain: number | null }
export type Option = {
  id: string
  label: string
  frame: number
  target?: string
}
export type Plan = {
  status: 'ready'
  actions: Action[]
  frames: number[]
  fixed: Family[]
  ranges: { shot: string; start: number; end: number }[]
}
type Pause =
  | { status: 'clarify'; question: string; choices: Option[] }
  | { status: 'unsupported' | 'conflict'; reason: string }
export const engine = 'svg-agent/film-direction-1'
export function summarizeFilm(
  film: FilmProject,
  revision: string,
  input: unknown,
  prior?: Sequence,
) {
  const profile = directionProfile.parse(input)
  if (profile.film !== film.id) throw Error('Wrong film profile')
  const sequence = prior ?? profile.sequence
  if (sequence) resolveSequence(film, sequence)
  let start = 0
  const ids = new Map<string, Set<string>>()
  const shots = film.shots.map((s) => {
    if (!ids.has(s.project))
      ids.set(s.project, targetIds(film.projects[s.project]!))
    const end = start + s.durationFrames - 1
    const result = {
      id: s.id,
      start,
      end,
      frame: Math.floor((start + end) / 2),
      performance: s.performance?.id,
      asset: s.project,
    }
    start = end + 1
    return result
  })
  const targets = profile.targets.map((t) => {
    const available = shots
      .filter(
        (s) =>
          ids.get(s.asset)!.has(t.id) && (!t.shots || t.shots.includes(s.id)),
      )
      .map((s) => s.id)
    if (!available.length || t.shots?.some((id) => !available.includes(id)))
      throw Error('Missing target ' + t.id)
    return { ...t, shots: available }
  })
  const cues = film.audio
    ? resolveCues(film, film.audio).cues.sort((a, b) => a.frame - b.frame)
    : []
  const sounds = profile.sounds
    .map((t) => {
      const clip = film.audio?.clips.find((c) => c.id === t.id)
      if (!clip) throw Error('Unknown sound ' + t.id)
      return {
        ...t,
        gain: clip.gain,
        mute: clip.mute,
        frame: cues.find((c) => c.id === clip.cue)!.frame + clip.offsetFrames,
      }
    })
    .sort((a, b) => a.frame - b.frame)
  for (const list of [targets, sounds])
    if (new Set(list.map((t) => t.id)).size !== list.length)
      throw Error('Duplicate subject')
  const weather =
    sequence?.rules
      .filter(
        (r) =>
          r.domain === 'particles' &&
          r.policy === 'continue' &&
          r.shots.length === 2,
      )
      .map((r) => ({
        rule: r.id,
        shot: r.shots[1]!,
        fade: r.fade?.durationFrames ?? 0,
      })) ?? []
  return {
    revision,
    film: film.id,
    title: film.title,
    fps: film.fps,
    operations: families,
    shots,
    cues,
    targets,
    sounds,
    weather,
    evidence: shots.map((s) => ({
      shot: s.id,
      frame: s.frame,
      ref: revision + '#frame=' + s.frame,
    })),
  }
}
export type Scene = ReturnType<typeof summarizeFilm>
const clean = (s: string) =>
  s
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .replace(/^(the|a|an) /, '')
function matching<
  T extends { id: string; noun: string; label: string; aliases: string[] },
>(list: T[], phrase: string) {
  const text = clean(phrase),
    m = /^(first|second|third|fourth|last|final) (.+)$/.exec(text)
  if (m) {
    const items = list.filter((t) => clean(t.noun) === m[2])
    const item = items.at(['first', 'second', 'third', 'fourth'].indexOf(m[1]!))
    return item ? [item] : []
  }
  return list.filter((t) =>
    [t.noun, t.label, t.id, ...t.aliases].some((n) => clean(n) === text),
  )
}
const colors = new Map(
  Object.entries({
    blue: '#0000ff',
    green: '#008000',
    red: '#ff0000',
    black: '#000000',
    white: '#ffffff',
  }),
)
class Stop {
  constructor(readonly result: Pause) {}
}
function reject(
  reason: string,
  status: 'unsupported' | 'conflict' = 'unsupported',
): never {
  throw new Stop({ status, reason })
}

// The entire instruction must match. No loose extraction of a supported prefix.
export function planDirection(
  scene: Scene,
  instruction: string,
  choice?: string | string[],
): Plan | Pause {
  const actions: Action[] = [],
    locked = new Set<Family>(),
    frames = new Set<number>(),
    ranges: Plan['ranges'] = []
  const answers = typeof choice === 'string' ? [choice] : (choice ?? [])
  let used = 0
  function one<T extends Option>(items: T[], question: string): T {
    if (!items.length) reject('No matching subject or shot')
    if (items.length === 1) return items[0]!
    const selected = items.find((i) => i.id === answers[used])
    if (selected) {
      used++
      return selected
    }
    if (items.length > 24) reject('Narrow the scope to one shot first')
    throw new Stop({
      status: 'clarify',
      question,
      choices: items.map(({ id, label, frame, target }) => ({
        id,
        label,
        frame,
        target,
      })),
    })
  }
  const shots = scene.shots.map((s) => ({
    ...s,
    label: s.id,
    noun: 'shot',
    aliases: [],
  }))
  const shot = (name: string) =>
    one(matching(shots, name), 'Which shot do you mean?')
  try {
    let fade = false
    for (const raw of instruction
      .toLowerCase()
      .trim()
      .replace(/[.!]$/, '')
      .split(/[.!]\s+/)) {
      const text = raw.replace(/\s+/g, ' ').trim()
      const lock = /^(?:leave|keep) (.+) (?:alone|unchanged)$/.exec(text)
      if (lock) {
        for (const item of lock[1]!.split(' and ')) {
          const key = clean(item)
          if (['music', 'sound', 'audio'].includes(key)) locked.add('sound')
          else if (families.some((f) => f === key)) locked.add(key as Family)
          else reject('Unknown protection')
        }
        continue
      }
      if (text === 'fade it with the valley') {
        if (actions.at(-1)?.kind !== 'weather')
          reject('Select weather with a declared fade')
        fade = true
        continue
      }
      const air =
        /^(?:keep|continue|carry|restore|preserve|bring back) (?:the )?(snow|mist|fog|weather|atmosphere|particles)(?: (?:through|across) the (?:(last|final) )?cut(?: to (.+))?| in (.+))?$/.exec(
          text,
        )
      if (air) {
        if (air[2] && air[3]) reject('Specify one cut')
        const incoming = air[2]
          ? shots.at(-1)!
          : air[3] || air[4]
            ? shot((air[3] ?? air[4])!)
            : one(
                shots.slice(1),
                'Which shot should the weather continue into?',
              )
        const rule = scene.weather.find((r) => r.shot === incoming.id)
        if (!rule) reject('This cut has no declared weather continuation')
        actions.push({ kind: 'weather', ...rule })
        continue
      }
      const sound =
        /^(mute|lower|raise|reduce|turn down|set) (.+?)(?: (by|to) (\d{1,3})%)?$/.exec(
          text,
        )
      if (sound) {
        const [, op, phrase, prep, n] = sound
        if (
          (op === 'mute' ? !!prep : prep !== (op === 'set' ? 'to' : 'by')) ||
          Number(n) > 100
        )
          reject('Specify a level from 0 to 100%')
        const clip = one(
          matching(scene.sounds, phrase!),
          'Which sound do you mean?',
        )
        const amount = Number(n) / 100
        const gain =
          op === 'mute'
            ? null
            : op === 'set'
              ? amount
              : clip.gain * (1 + (op === 'raise' ? amount : -amount))
        if (clip.mute || gain === clip.gain || Number(gain) > 4)
          reject('Muted clip, unchanged or invalid level')
        actions.push({ kind: 'sound', clip: clip.id, gain })
        frames.add(clip.frame)
        continue
      }
      const scope =
        /^(.+?) (?:in|on) ((?:the )?(?:first|second|third|fourth|final|last) shot|[\w-]+(?: and [\w-]+)*)$/.exec(
          text,
        )
      const body = scope?.[1] ?? text
      let selected = scope ? scope[2]!.split(' and ').map(shot) : []
      const cam =
        /^(zoom in|zoom out|push in|pull back|(?:move the camera|pan) (?:left|right)) (?:by )?(\d{1,3})(%| pixels| px)$/.exec(
          body,
        )
      if (cam) {
        const zoom = cam[3] === '%',
          n = Number(cam[2])
        if (zoom !== !/left|right/.test(cam[1]!) || !n || n > (zoom ? 50 : 256))
          reject('Invalid camera units or amount')
        for (const s of selected.length
          ? selected
          : [one(shots, 'Which shot needs the camera change?')])
          actions.push({
            kind: 'camera',
            shot: s.id,
            axis: zoom ? 'scale' : 'x',
            value:
              (zoom ? 1 : 0) +
              ((/left|out|back/.test(cam[1]!) ? -1 : 1) * n) / (zoom ? 100 : 1),
          })
        continue
      }
      const hide =
        /^(show|reveal|hide|conceal) (.+?)(?: at frame (\d+)| after (.+))?$/.exec(
          body,
        )
      const hold = /^(hold|pause) (.+?) for (\d+) frames? at frame (\d+)$/.exec(
        body,
      )
      const fill =
        /^(paint|recolou?r|make|change) (.+?) (?:to )?(#[0-9a-f]{6}|blue|green|red|white|black)$/.exec(
          body,
        )
      const phrase = (hide ?? hold ?? fill)?.[2]
      if (!phrase) reject('Unsupported instruction')
      let local = Number(hide?.[3] ?? hold?.[4] ?? 0)
      if (hide?.[4]) {
        const cue = one(
          matching(
            scene.cues.map((c) => ({
              ...c,
              label: c.id,
              noun: clean(c.id).split(' ').at(-1)!,
              aliases: [],
            })),
            hide[4],
          ),
          'Which cue do you mean?',
        )
        const at = cue.frame + 1,
          s = shots.find((t) => t.start <= at && at <= t.end)
        if (
          !s ||
          (selected.length && (selected.length !== 1 || selected[0] !== s))
        )
          reject('Cue outside selected shot')
        selected = [s]
        local = at - s.start
      }
      const target = one(
        matching(scene.targets, phrase).flatMap((t) => {
          const s = (selected.length ? selected : shots).find(
            (s) => t.shots.includes(s.id) && (!hold || s.performance === t.id),
          )
          return s ? [{ ...t, frame: s.frame, target: t.id }] : []
        }),
        'Which ' + clean(phrase) + ' do you mean?',
      )
      if (!selected.length)
        selected = [
          one(
            shots.filter(
              (s) =>
                target.shots.includes(s.id) &&
                (!hold || s.performance === target.id),
            ),
            'Which shot should change?',
          ),
        ]
      for (const s of selected) {
        if (!target.shots.includes(s.id) || !(local <= s.end - s.start))
          reject('Target or frame outside shot')
        const ref = { shot: s.id, target: target.id }
        if (hold) {
          const frames = Number(hold[3])
          if (
            s.performance !== target.id ||
            !frames ||
            local + frames > s.end - s.start
          )
            reject('Invalid performance hold')
          actions.push({ ...ref, kind: 'motion', frame: local, frames })
        } else if (hide)
          actions.push({
            ...ref,
            kind: 'visibility',
            frame: local,
            visible: ['show', 'reveal'].includes(hide[1]!),
          })
        else
          actions.push({
            ...ref,
            kind: 'paint',
            fill: colors.get(fill![3]!) ?? fill![3]!,
          })
      }
    }
    if (!actions.length || actions.length > 12 || used !== answers.length)
      reject('Missing edit, invalid choice or too many actions')
    if (fade && actions.some((a) => a.kind === 'weather' && !a.fade))
      reject('Missing fade recipe')
    const seen = new Set<string>()
    for (const a of actions) {
      const key = JSON.stringify([
        a.kind,
        'shot' in a ? a.shot : a.clip,
        'target' in a ? a.target : null,
      ])
      if (locked.has(a.kind) || seen.has(key))
        reject('Overlapping operations or protected field', 'conflict')
      seen.add(key)
      if (a.kind === 'sound') continue
      const s = shots.find((s) => s.id === a.shot)!
      const start = s.start + ('frame' in a ? a.frame : 0)
      ranges.push({ shot: s.id, start, end: s.end })
      frames.add(start)
      if (a.kind === 'weather') {
        frames.add(start - 1)
        if (a.fade) {
          frames.add(s.end - a.fade + 1)
          frames.add(s.end - Math.floor(a.fade / 2))
        }
        frames.add(s.end)
      } else if (a.kind === 'motion') {
        frames.add(start + a.frames)
        frames.add(Math.min(s.end, start + a.frames + 1))
      } else if (a.kind === 'visibility') {
        if (start > s.start) frames.add(start - 1)
      } else frames.add(s.frame)
    }
    return {
      status: 'ready',
      actions,
      ranges,
      frames: [...frames].sort((a, b) => a - b),
      fixed: families.filter((f) => !actions.some((a) => a.kind === f)),
    }
  } catch (e) {
    if (e instanceof Stop) return e.result
    throw e
  }
}
