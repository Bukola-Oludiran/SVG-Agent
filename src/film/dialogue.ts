import { z } from 'zod'
import { bakeFace, parseFaceRig, parseFaceTake } from '../characters/face'
import { parseFilm, totalFrames } from './core'
import { fingerprint } from './continuity/schema'
import { mixSound, type FilmAudio } from './audio'
import { parseVoice, voiceId, type MouthCue, type VoiceTake } from './voice'
import { compileMotion, type StudioProject } from '../motion/core'

const frame = z.number().int().min(0).max(14399)
const id = z.string().min(1).max(160)
const role = z
  .object({
    actor: voiceId,
    rig: z.unknown().transform(parseFaceRig),
    pose: z.unknown().transform(parseFaceTake),
    tailFrom: frame.optional(),
    jawFollow: z.number().min(0).max(1).default(0),
  })
  .strict()
const line = z
  .object({
    id: voiceId,
    shot: id,
    speaker: voiceId,
    take: voiceId,
    // The reference end belongs to the source performance. Editing a take
    // never rewrites this anchor, so replacements cannot accumulate drift.
    anchor: frame,
    lead: frame,
    pause: frame,
    gain: z.number().min(0).max(4).default(1),
    roles: z.array(role).max(8).default([]),
    mouth: z
      .object({ rest: id, seal: id, open: id, round: id, teeth: id })
      .strict()
      .optional(),
    reactions: z
      .array(z.object({ actor: voiceId, track: id, from: frame }).strict())
      .max(256)
      .default([]),
    cameraFrom: frame.optional(),
  })
  .strict()
const schema = z
  .object({
    version: z.literal(1),
    film: z.unknown().transform(parseFilm),
    takes: z.array(z.unknown().transform(parseVoice)).min(1).max(128),
    lines: z.array(line).min(1).max(256),
  })
  .strict()
export type Dialogue = z.infer<typeof schema>
type Line = Dialogue['lines'][number]
function unique(list: string[], label: string) {
  if (new Set(list).size !== list.length) throw Error('Duplicate ' + label)
}
export function parseDialogue(input: unknown): Dialogue {
  const s = schema.parse(input)
  unique(
    s.takes.map((t) => t.id),
    'take',
  )
  unique(
    s.lines.map((l) => l.id),
    'line',
  )
  unique(
    s.lines.map((l) => l.shot),
    'dialogue shot',
  )
  if (s.film.audio && s.film.audio.sampleRate !== 48000)
    throw Error('Use a 48 kHz film mix for dialogue')
  if (s.takes.some((t) => t.fps !== s.film.fps))
    throw Error('Take and film frame rates must match')
  for (const l of s.lines) {
    const shot = s.film.shots.find((x) => x.id === l.shot)
    if (!shot || shot.motionStartFrame || shot.performance?.hold)
      throw Error('Use a local shot without a hold for ' + l.id)
    if (!l.anchor || l.anchor > shot.durationFrames)
      throw Error('Invalid reference end on ' + l.id)
    if (!s.takes.some((t) => t.id === l.take && t.speaker === l.speaker))
      throw Error('Missing take or different speaker on ' + l.id)
    unique(
      l.roles.map((r) => r.actor),
      'face actor',
    )
    unique(
      l.reactions.map((r) => r.track),
      'reaction track',
    )
    if (
      Number(!!l.mouth) + Number(l.roles.some((r) => r.actor === l.speaker)) !==
      1
    )
      throw Error('Bind the speaker to one face rig or mouth bank on ' + l.id)
    for (const role of l.roles) {
      if (
        role.pose.frames !== shot.durationFrames ||
        role.pose.fps !== s.film.fps
      )
        throw Error('Use a face pose on the reference shot clock')
      if (role.pose.speech.length)
        throw Error('Keep speech in voice takes and acting in poses')
    }
  }
  return s
}
function speech(t: VoiceTake, lead: number, pause: number) {
  const keys: MouthCue[] = t.cues.map((c) => ({ ...c, frame: c.frame + lead }))
  if (lead) keys.unshift({ frame: 0, shape: 'rest' })
  if (pause) keys.push({ frame: lead + t.frames, shape: 'rest' })
  return keys
}
function propMouth(
  project: StudioProject,
  bank: NonNullable<Line['mouth']>,
  keys: MouthCue[],
  lineId: string,
  fps: number,
) {
  const targets = new Set(Object.values(bank))
  const animated = compileMotion(project.motion).tracks
  for (const target of targets) {
    if (
      animated.some(
        (t) =>
          t.target === target && ['visible', 'opacity'].includes(t.property),
      )
    )
      throw Error('Motion already owns mouth ' + target)
    project.motion.tracks.push({
      id: 'voice:' + lineId + ':' + target,
      target,
      property: 'visible',
      steps: 0,
      keys: keys.map((k) => ({
        time: k.frame / fps,
        value: Number(bank[k.shape] === target),
        ease: 'hold',
      })),
    })
  }
}
type Reaction = { actor: string; track: string; frame: number }
type Row = {
  id: string
  shot: string
  speaker: string
  take: string
  words: string
  start: number
  end: number
  pause: number
  cut: number
  reactions: Reaction[]
  cues: MouthCue[]
}
function clock(frame: number, fps: number) {
  const ms = Math.round((frame * 1000) / fps)
  const fmt = (n: number, k = 2) => String(Math.floor(n)).padStart(k, '0')
  return (
    fmt(ms / 3600000) +
    ':' +
    fmt((ms / 60000) % 60) +
    ':' +
    fmt((ms / 1000) % 60) +
    ',' +
    fmt(ms % 1000, 3)
  )
}
function captions(rows: Row[], fps: number) {
  return rows
    .map((r, i) =>
      [
        i + 1,
        clock(r.start, fps) + ' --> ' + clock(r.end, fps),
        r.speaker +
          ': ' +
          r.words
            .replaceAll('&', '&amp;')
            .replaceAll('<', '&lt;')
            .replaceAll('>', '&gt;'),
        '',
      ].join('\n'),
    )
    .join('\n')
}
function audioLine(audio: FilmAudio, t: VoiceTake, l: Line) {
  const key = 'dialogue:' + l.id
  if (!audio.media.some((m) => m.hash === t.hash))
    audio.media.push({ hash: t.hash, wav: t.wav })
  audio.sources.push({ id: key, terms: t.terms, hash: t.hash })
  audio.cues.push({ id: key, shot: l.shot, frame: l.lead, followAction: false })
  audio.clips.push({
    id: key,
    cue: key,
    source: key,
    offsetFrames: 0,
    trimStart: 0,
    gain: l.gain * (t.gain ?? 1),
    pan: 0,
    mute: false,
    fadeIn: 0,
    fadeOut: 0,
    stopAtCut: true,
  })
}
function moveFrames<T extends { frame: number }>(
  keys: T[],
  from: number | undefined,
  delta: number,
  duration: number,
) {
  if (from === undefined) return keys
  const moved = keys.map((k) => ({
    ...k,
    frame: k.frame >= from ? k.frame + delta : k.frame,
  }))
  if (
    moved.some(
      (k, i) =>
        k.frame < 0 ||
        k.frame >= duration ||
        (i > 0 && k.frame <= moved[i - 1]!.frame),
    )
  )
    throw Error('Replacement crosses fixed keys. Adjust the reaction or pause.')
  return moved
}

// Work from the original cut every time. Only declared reaction keys, the
// optional camera tail and face bindings share the editable dialogue clock.
export function bakeDialogue(input: unknown) {
  const session = parseDialogue(input)
  const film = structuredClone(session.film),
    fps = film.fps
  const audio: FilmAudio = film.audio ?? {
    version: 1,
    sampleRate: 48000,
    media: [],
    sources: [],
    clips: [],
    cues: [],
  }
  const rows: Row[] = []
  let base = 0
  for (const shot of film.shots) {
    const l = session.lines.find((l) => l.shot === shot.id)
    if (!l) {
      base += shot.durationFrames
      continue
    }
    const t = session.takes.find((t) => t.id === l.take)!
    const end = l.lead + t.frames,
      delta = end - l.anchor,
      duration = end + l.pause
    if (duration > 14400) throw Error('Split long dialogue shots')
    const reactions: Reaction[] = []
    // A project shared by two shots needs its own derived track collection.
    if (
      session.film.shots.some(
        (other) => other.id !== shot.id && other.project === shot.project,
      )
    ) {
      const id = 'dialogue:' + l.id
      if (Object.hasOwn(film.projects, id))
        throw Error('Dialogue project name already in use')
      film.projects[id] = structuredClone(film.projects[shot.project]!)
      shot.project = id
    }
    let project = film.projects[shot.project]!
    const reference = shot.durationFrames
    shot.durationFrames = duration
    shot.camera = moveFrames(shot.camera, l.cameraFrom, delta, duration)
    project.motion.previewDuration = duration / fps
    for (const link of l.reactions) {
      const track = project.motion.tracks.find((t) => t.id === link.track)
      if (!track || track.repeat || track.delay || track.timeEase)
        throw Error('Expected a baked reaction track ' + link.track)
      const first = track.keys.findIndex(
        (k) => k.time * fps >= link.from - 1e-7,
      )
      if (first < 0) throw Error('Missing reaction key on ' + link.track)
      const keys = track.keys.map((k, i) =>
        i < first ? k : { ...k, time: (k.time * fps + delta) / fps },
      )
      if (
        keys.some(
          (k, i) =>
            k.time < 0 ||
            k.time * fps >= duration - 1e-7 ||
            (i > 0 && keys[i - 1]!.time >= k.time),
        )
      )
        throw Error('Reaction crosses a key or cut on ' + link.track)
      track.keys = keys
      reactions.push({
        actor: link.actor,
        track: link.track,
        frame: base + Math.round(keys[first]!.time * fps),
      })
    }
    const keys = speech(t, l.lead, l.pause)
    if (l.mouth) propMouth(project, l.mouth, keys, l.id, fps)
    for (const binding of l.roles) {
      const { actor, rig, pose, tailFrom } = binding
      const speaking = actor === l.speaker
      const moved = moveFrames(pose.keys, tailFrom, delta, duration)
      if (tailFrom !== undefined) {
        const i = pose.keys.findIndex((k) => k.frame >= tailFrom)
        if (i < 0) throw Error('Missing pose reaction for ' + actor)
        reactions.push({
          actor,
          track: 'face:' + actor,
          frame: base + moved[i]!.frame,
        })
      }
      const take = {
        ...pose,
        frames: duration,
        keys: moved,
        edits: moveFrames(pose.edits, tailFrom, delta, duration),
        speech: speaking ? keys : [],
      }
      project = bakeFace(
        project,
        rig,
        take,
        speaking ? binding.jawFollow : 0,
      ).project
    }
    // A fixed action, view or cue cannot be implicitly discarded by a shorter cut.
    if (
      reference > duration &&
      shot.performance?.grip &&
      shot.performance.grip.end >= duration
    )
      throw Error('Replacement cuts a grip on ' + l.shot)
    const targets = new Set(
      project.motion.tracks
        .filter((t) => t.property === 'visible')
        .map((t) => t.target),
    )
    if (shot.visibility.some((c) => targets.has(c.target)))
      throw Error('Shot visibility overrides a motion exposure in ' + l.shot)
    film.projects[shot.project] = project
    audioLine(audio, t, l)
    rows.push({
      id: l.id,
      shot: l.shot,
      speaker: l.speaker,
      take: l.take,
      words: t.words,
      start: base + l.lead,
      end: base + end,
      cut: base + duration,
      pause: l.pause,
      reactions,
      cues: t.cues.map((k) => ({ ...k, frame: base + l.lead + k.frame })),
    })
    base += duration
  }
  film.audio = audio
  const result = parseFilm(film)
  const mix = mixSound(result, audio).report
  for (const row of rows) {
    const clip = mix.clips.find((c) => c.id === 'dialogue:' + row.id)!
    if (clip.count !== session.takes.find((t) => t.id === row.take)!.samples)
      throw Error('Truncated voice ' + row.id)
  }
  const srt = captions(rows, fps)
  const report = {
    revision: fingerprint(session),
    filmHash: fingerprint(result),
    frames: totalFrames(result),
    fps,
    lines: rows,
    mix,
  }
  return { session, film: result, srt, report }
}

export type DialogueResult = ReturnType<typeof bakeDialogue>
export function replaceLine(
  input: unknown,
  lineId: string,
  takeId: string,
  pause?: number,
) {
  const before = bakeDialogue(input)
  const draft = structuredClone(before.session)
  const line = draft.lines.find((l) => l.id === lineId)
  if (!line) throw Error('Unknown line ' + lineId)
  const undo = {
    line: lineId,
    take: line.take,
    pause: line.pause,
    before: before.report.revision,
  }
  line.take = takeId
  if (pause !== undefined) line.pause = pause
  const after = bakeDialogue(draft)
  return {
    ...after,
    undo: { ...undo, after: after.report.revision },
    changes: after.report.lines
      .map((next, i) => ({ before: before.report.lines[i]!, after: next }))
      .filter((pair) => fingerprint(pair.before) !== fingerprint(pair.after)),
  }
}
export function undoDialogue(
  input: unknown,
  undo: ReturnType<typeof replaceLine>['undo'],
) {
  const session = parseDialogue(input)
  if (fingerprint(session) !== undo.after)
    throw Error('Stale dialogue revision')
  const prior = replaceLine(session, undo.line, undo.take, undo.pause)
  if (prior.report.revision !== undo.before)
    throw Error('Undo does not restore the original dialogue')
  return bakeDialogue(prior.session)
}
