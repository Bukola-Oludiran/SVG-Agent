import { z } from 'zod'
import { shapes, type VoiceTake } from './voice'
import type { FilmAudio } from './audio'

const frame = z.number().int().nonnegative()
export const mouthEdits = z.array(
  z.tuple([frame, frame, z.enum(shapes), z.string().trim().min(1)]),
)

// Half-open manual intervals replace just those frames. Always start with
// the imported cue list so removing an override recovers the original shape.
export function correctMouth(t: VoiceTake, edits: z.infer<typeof mouthEdits>) {
  let cursor = 0
  const seq = Array.from({ length: t.frames }, (_, i) => {
    if (t.cues[cursor + 1]?.frame === i) cursor++
    return t.cues[cursor]!.shape
  })
  let end = 0
  for (const [a, b, shape] of edits) {
    if (a < end || a >= b || b > t.frames)
      throw Error('Overlapping or invalid mouth correction on ' + t.id)
    seq.fill(shape, a, b)
    end = b
  }
  return seq.flatMap((shape, frame) =>
    shape === seq[frame - 1] ? [] : [{ frame, shape }],
  )
}

// Supply the original clean bed explicitly. Never derive it by subtracting
// speech from a mixed recording. Reuse the new take for each room tap.
export function splitDialogue(
  audio: FilmAudio,
  clean: FilmAudio,
  takes: VoiceTake[],
  lines: { line: string; pan: number }[],
) {
  const dialogue: FilmAudio = {
    version: 1,
    sampleRate: 48000,
    sources: [],
    cues: [],
    media: [],
    clips: [],
  }
  for (const { line, pan } of lines) {
    const id = 'dialogue:' + line
    const dry = audio.clips.find((c) => c.id === id)
    if (!dry) throw Error('Missing voice clip ' + id)
    const room = {
      ...dry,
      id: 'reflection:' + line,
      offsetFrames: 1,
      gain: dry.gain * 0.065,
      pan,
    }
    audio.clips.push(room)
    dialogue.clips.push(dry, room)
  }
  const sources = new Set(dialogue.clips.map((c) => c.source))
  dialogue.sources = audio.sources.filter((s) => sources.has(s.id))
  dialogue.cues = audio.cues.filter((c) =>
    dialogue.clips.some((k) => k.cue === c.id),
  )
  dialogue.media = audio.media.filter((m) =>
    dialogue.sources.some((s) => s.hash === m.hash),
  )
  if (clean.media.some((m) => takes.some((t) => t.hash === m.hash)))
    throw Error('Voice media in clean effects')
  return dialogue
}
