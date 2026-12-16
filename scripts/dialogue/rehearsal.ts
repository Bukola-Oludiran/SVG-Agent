import {
  correctMouth,
  mouthEdits,
  splitDialogue,
} from '../../src/film/rehearsal'
import { z } from 'zod'
import {
  animateListener,
  compareLooks,
  listeningCues,
  listeningRig,
} from '../../src/characters/listening'
import { type Dialogue, bakeDialogue } from '../../src/film/dialogue'
import { importTake, parseVoice, shapes, voiceId } from '../../src/film/voice'
import { parseFilm } from '../../src/film/core'
import { mixSound } from '../../src/film/audio'
import { fingerprint } from '../../src/film/continuity/schema'

const frame = z.number().int().nonnegative()
const cast = z.object({ Hawker: listeningCues, Junior: listeningCues }).strict()
const schema = z
  .object({
    version: z.literal(1),
    call: voiceId,
    reply: voiceId,
    protectCut: z.union([z.literal(false), frame]),
    rigs: z.object({ Junior: listeningRig, Hawker: listeningRig }).strict(),
    question: cast,
    response: cast,
    corrections: z.record(voiceId, mouthEdits),
    accents: z.record(
      voiceId,
      z.array(z.tuple([frame, z.number().finite().min(-20).max(20)])),
    ),
    extra: z.array(z.unknown().transform(parseVoice)).max(16),
  })
  .strict()
export const parseRehearsal = (input: unknown) => schema.parse(input)
export type Rehearsal = z.infer<typeof schema>

const castNames = ['Junior', 'Hawker'] as const
const mouths = [
  'closed',
  'small',
  'wide',
  'oh',
  'teeth',
  'smile',
  'open',
  'frown',
]
export const glanceFrames = [19, 25, 31]
export function retimeLook(plan: Rehearsal, frame: number | null) {
  const next = structuredClone(plan),
    keys = next.question.Hawker.look
  if (frame === null) keys.splice(1)
  else if (keys[1]) keys[1][0] = frame
  else keys.push([frame, [-31, 17]])
  return next
}

// The source is the silent bridge fixture, including only procedural effects.
// An imported recording can never add a source or a clip to that bed.
export function rehearse(source: Dialogue, input: unknown, silent = false) {
  const plan = parseRehearsal(input)
  if (plan.rigs.Junior.prefix !== 'j' || plan.rigs.Hawker.prefix !== 'agent')
    throw Error('Check the actor drawing bindings')
  const draft = structuredClone(source)
  draft.takes.push(...plan.extra)
  for (const id of Object.keys(plan.accents))
    if (!draft.takes.some((t) => t.id === id))
      throw Error('Unknown accent take ' + id)
  const corrections = Object.entries(plan.corrections).flatMap(
    ([id, edits]) => {
      const take = draft.takes.find((t) => t.id === id)
      if (!take) throw Error('Unknown correction take ' + id)
      take.cues = correctMouth(take, edits)
      return edits.map(([start, end, shape, reason]) => ({
        id,
        start,
        end,
        shape,
        reason,
      }))
    },
  )
  for (const line of draft.lines) {
    line.take = line.id === 'call' ? plan.call : plan.reply
    const take = draft.takes.find((t) => t.id === line.take)
    if (silent && take) take.cues = [{ frame: 0, shape: 'rest' }]
    if (!take?.language) throw Error('Specify a language for ' + line.take)
    if (
      line.id === 'call' &&
      plan.protectCut !== false &&
      line.lead + take.frames + line.pause !== plan.protectCut
    )
      throw Error(
        'Protected cut at ' +
          plan.protectCut +
          ' would move to ' +
          (line.lead + take.frames + line.pause),
      )
  }
  const { film, report, srt } = bakeDialogue(draft)
  const audio = film.audio!
  const clean = structuredClone(source.film.audio!)
  const acting = []
  for (const [index, row] of report.lines.entries()) {
    const shot = film.shots[index]!,
      project = film.projects[shot.project]!
    const base = index === 0 ? 0 : report.lines[index - 1]!.cut
    const end = row.end - base,
      length = row.cut - base
    const first = index === 0,
      sheet = first ? plan.question : plan.response
    const switchAt = (target: string, visible: boolean, frame = 0) =>
      shot.visibility.push({ target, visible, frame })
    switchAt('hawker', first)
    switchAt('realtor', !first)
    switchAt('cap', first)
    switchAt('hail', false)
    switchAt('rest', true)
    if (first) {
      switchAt('hail', true, 12)
      switchAt('rest', false, 12)
      switchAt('hail', false, end + 4)
      switchAt('rest', true, end + 4)
      project.motion.tracks.push({
        id: 'wave',
        target: 'hail',
        property: 'rotation',
        pivot: { kind: 'point', space: 'document', x: 1066, y: 726 },
        keys: [
          [0, 0],
          [12, 15],
          [17, -8],
          [22, 7],
          [27, -3],
          [32, 1],
          [end, 1],
          [end + 4, 14],
        ].map(([f, v]) => ({
          time: f! / film.fps,
          value: v!,
          ease: 'sine.inOut',
        })),
      })
    }
    const accents = plan.accents[row.take]
    if (accents?.length) {
      const target = plan.rigs[first ? 'Junior' : 'Hawker'].prefix + 'head'
      const keys = accents.map(([f, value], i) => {
        if (f >= row.end - row.start || (i > 0 && f <= accents[i - 1]![0]))
          throw Error('Invalid accent on ' + row.take)
        return {
          time: (row.start - base + f) / film.fps,
          value,
          ease: 'sine.inOut' as const,
        }
      })
      project.motion.tracks.push({
        id: 'emphasis',
        target,
        property: 'x',
        keys: [
          { time: 0, value: 0 },
          ...keys,
          { time: end / film.fps, value: 0 },
        ],
      })
    }
    const roles = castNames.map((actor) => {
      const rig = plan.rigs[actor],
        speaks = row.speaker === actor
      const bank = Object.values(draft.lines[index]!.mouth!)
      const cues = speaks
        ? row.cues.map((c) => ({ ...c, frame: c.frame - base }))
        : []
      const result = animateListener(
        project,
        rig,
        sheet[actor],
        film.fps,
        end,
        length,
        cues,
      )
      for (const name of mouths) {
        const id = rig.prefix + name
        if (!speaks || !bank.includes(id)) switchAt(id, name === 'closed')
      }
      return { actor, ...result }
    })
    const effect = first ? 'rustle' : 'pluck'
    const effectFrame = end + (first ? 3 : 0)
    for (const bus of [clean, audio])
      bus.cues.find((c) => c.id === effect)!.frame = effectFrame
    const take = draft.takes.find((t) => t.id === row.take)!
    acting.push({
      ...row,
      base,
      roles,
      language: take.language,
      timing: take.timing.kind,
      source: take.source,
      terms: take.terms,
      camera: shot.camera.map((k) => base + k.frame),
      effect: base + effectFrame,
    })
  }
  const dialogue = splitDialogue(
    audio,
    clean,
    draft.takes,
    report.lines.map((row, i) => ({
      line: row.id,
      pan: i === 0 ? 0.35 : -0.35,
    })),
  )
  if (silent) delete film.audio
  const final = parseFilm(film)
  return {
    plan,
    film: final,
    clean,
    dialogue,
    srt,
    acting,
    corrections,
    frames: report.frames,
  }
}
export type RehearsalResult = ReturnType<typeof rehearse>
export function audition(
  source: Dialogue,
  current: RehearsalResult,
  at: number,
) {
  const following = current.acting[0]!.roles[1]!.looks[2]
  if (following && following.frame <= at)
    return { at, visible: [], hidden: [], conflict: 'Crosses next look' }
  const next = rehearse(source, retimeLook(current.plan, at))
  const eyes = (r: RehearsalResult) =>
    r.acting[0]!.roles.find((a) => a.actor === 'Hawker')!.frames
  return { at, ...compareLooks(eyes(current), eyes(next)) }
}
export function rehearsalReport(r: RehearsalResult) {
  return {
    revision: fingerprint(r.plan),
    filmHash: fingerprint(r.film),
    frames: r.frames,
    lines: r.acting,
    corrections: r.corrections,
    mix: mixSound(r.film, r.film.audio!).report,
  }
}

export function addRecording(
  plan: Rehearsal,
  metadata: unknown,
  wav: Uint8Array,
  fps: number,
) {
  const { cues, timing, ...info } = z
    .object({
      id: voiceId,
      speaker: z.enum(castNames),
      words: z.string(),
      language: z.string().trim().min(1),
      source: z.string(),
      terms: z.string(),
      gain: z.number().optional(),
      cues: z
        .array(z.object({ frame, shape: z.enum(shapes) }).strict())
        .optional(),
      timing: z.unknown().optional(),
    })
    .strict()
    .parse(metadata)
  const voice = importTake(
    info,
    wav,
    fps,
    timing ?? (cues ? { kind: 'manual' } : undefined),
    cues,
  )
  if (voice.timing.kind === 'manual' && !cues)
    throw Error('Supply hand-entered cues for manual timing')
  return parseRehearsal({
    ...plan,
    [voice.speaker === 'Junior' ? 'call' : 'reply']: voice.id,
    extra: [...plan.extra, voice],
  })
}
