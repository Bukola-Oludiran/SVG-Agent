import { z } from 'zod'
import { mediaHash, pcm16, frameSample } from './audio'

export const voiceId = z.string().regex(/^[A-Za-z][A-Za-z0-9_.-]{0,47}$/)
const detail = z.string().trim().min(1).max(1024)
const metadata = z
  .object({
    id: voiceId,
    speaker: voiceId,
    language: z.string().trim().min(1).max(80).optional(),
    words: detail.regex(/^[^\r\n]+$/),
    source: detail,
    gain: z.number().finite().min(0).max(4).optional(),
    terms: z.string().trim().min(1).max(4096),
  })
  .strict()
export const shapes = ['rest', 'teeth', 'open', 'round', 'seal'] as const
const cue = z
  .object({ frame: z.number().int().nonnegative(), shape: z.enum(shapes) })
  .strict()
export type MouthCue = z.infer<typeof cue>
type Shape = MouthCue['shape']
const span = {
  start: z.number().finite().nonnegative(),
  end: z.number().finite().positive(),
}
const rhubarb = {
  A: 'seal',
  B: 'teeth',
  C: 'open',
  D: 'open',
  E: 'round',
  F: 'round',
  G: 'teeth',
  H: 'open',
  X: 'rest',
} as const
const timingSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('energy') }).strict(),
  z.object({ kind: z.literal('manual') }).strict(),
  z
    .object({
      kind: z.literal('kokoro'),
      tokens: z
        .array(
          z
            .object({
              ...span,
              text: z.string().max(500),
              phonemes: z.string().max(128),
            })
            .strict(),
        )
        .min(1)
        .max(16000),
    })
    .strict(),
  z
    .object({
      kind: z.literal('rhubarb'),
      metadata: z.object({ duration: z.number().finite().positive() }),
      mouthCues: z
        .array(
          z
            .object({
              ...span,
              value: z.enum(['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'X']),
            })
            .strict(),
        )
        .min(1)
        .max(16000),
    })
    .strict(),
])
const voiceSheet = metadata.extend({
  fps: z.number().int().min(1).max(120),
  frames: z.number().int().min(1).max(14400),
  samples: z.number().int().positive(),
  hash: z.string().regex(/^[a-f0-9]{64}$/),
  timing: timingSchema,
  cues: z.array(cue).min(1).max(4094),
})
const voiceSchema = voiceSheet.extend({
  wav: z.string().min(1).max(32 * 1024 * 1024),
})
export type VoiceSheet = z.infer<typeof voiceSheet>
export type VoiceTake = z.infer<typeof voiceSchema>
type Timing = VoiceTake['timing']
function checkTiming(t: Timing, seconds: number) {
  if (t.kind === 'manual' || t.kind === 'energy') return
  if (t.kind === 'rhubarb' && Math.abs(t.metadata.duration - seconds) > 0.011)
    throw Error('Rhubarb duration differs from recording')
  let end = 0
  for (const row of t.kind === 'rhubarb' ? t.mouthCues : t.tokens) {
    if (
      row.start < end - 1e-6 ||
      row.end <= row.start ||
      row.start >= seconds ||
      row.end > seconds + 0.011
    )
      throw Error('Timing spans must increase inside the recording')
    end = row.end
  }
}

export function parseVoice(input: unknown): VoiceTake {
  const t = voiceSchema.parse(input)
  const bytes = Uint8Array.from(atob(t.wav), (c) => c.charCodeAt(0))
  if (mediaHash(bytes) !== t.hash)
    throw Error('Voice hash mismatch for ' + t.id)
  const sound = pcm16(bytes, 48000)
  if (t.samples !== sound.frames)
    throw Error('Incorrect voice duration for ' + t.id)
  validateSheet(t)
  return t
}

export function parseVoiceSheet(input: unknown): VoiceSheet {
  const t = voiceSheet.strict().parse(input)
  validateSheet(t)
  return t
}

function validateSheet(t: VoiceSheet) {
  if (t.frames !== Math.ceil((t.samples * t.fps) / 48000))
    throw Error('Incorrect voice duration for ' + t.id)
  checkTiming(t.timing, t.samples / 48000)
  if (
    t.cues[0]!.frame !== 0 ||
    t.cues.some(
      (c, i) =>
        c.frame >= t.frames || (i > 0 && c.frame <= t.cues[i - 1]!.frame),
    )
  )
    throw Error('Mouth cues must start at zero and increase inside the take')
}
function encode(bytes: Uint8Array) {
  let raw = ''
  for (let i = 0; i < bytes.length; i += 16384)
    raw += String.fromCharCode(...bytes.subarray(i, i + 16384))
  return btoa(raw)
}
function changes(seq: Shape[]): MouthCue[] {
  return seq.flatMap((shape, frame) =>
    seq[frame - 1] === shape ? [] : [{ frame, shape }],
  )
}

// A recording with no timing data only supplies an amplitude envelope.
// Hysteresis limits chatter. Silence must never invent a consonant.
function energy(sound: ReturnType<typeof pcm16>, fps: number, frames: number) {
  const rms = Array.from({ length: frames }, (_, f) => {
    const from = frameSample(f, 48000, fps),
      to = Math.min(sound.frames, frameSample(f + 1, 48000, fps))
    let total = 0
    for (let i = from; i < to; i++)
      total +=
        Math.max(Math.abs(sound.read(i, 0)), Math.abs(sound.read(i, 1))) ** 2
    return Math.sqrt(total / Math.max(1, to - from))
  })
  const peak = Math.max(180, ...rms)
  let previous: Shape = 'rest'
  return changes(
    rms.map((v) => {
      const r = v / peak
      previous =
        r < (previous === 'rest' ? 0.105 : 0.064)
          ? 'rest'
          : r > (previous === 'open' ? 0.32 : 0.47)
            ? 'open'
            : 'teeth'
      return previous
    }),
  )
}

function phone(c: string): Shape | undefined {
  if (/[ˈˌːˑʰ\u0300-\u036f]/u.test(c)) return
  if (/[bpm]/iu.test(c)) return 'seal'
  if (/[wouʊɔɵɒʷʉ]/iu.test(c)) return 'round'
  if (/[aæɑɐʌəɛɚɜɝɞɤɶ]/iu.test(c)) return 'open'
  if (/[\p{L}]/u.test(c)) return 'teeth'
  return 'rest'
}
function generate(
  t: Timing,
  sound: ReturnType<typeof pcm16>,
  fps: number,
  frames: number,
): MouthCue[] {
  if (t.kind === 'manual') return [{ frame: 0, shape: 'rest' }]
  if (t.kind === 'energy') return energy(sound, fps, frames)
  const seq: Shape[] = Array(frames).fill('rest')
  const mark = (a: number, b: number, shape: Shape) => {
    const from = Math.min(frames - 1, Math.round(a * fps))
    const to = Math.min(frames, Math.max(from + 1, Math.round(b * fps)))
    for (let i = from; i < to; i++) seq[i] = shape
  }
  if (t.kind === 'rhubarb') {
    for (const c of t.mouthCues) mark(c.start, c.end, rhubarb[c.value])
  } else {
    let previous: Shape = 'rest'
    for (const token of t.tokens) {
      const parts = Array.from(token.phonemes)
      const duration = (token.end - token.start) / Math.max(1, parts.length)
      for (const [index, c] of parts.entries()) {
        const a = token.start + duration * index
        // Hold a consonant through stress markers and a vowel through length marks.
        previous = phone(c) ?? previous
        mark(a, a + duration, previous)
      }
    }
    // Bridge tiny word boundaries and protect a short bilabial contact even
    // when two tokens round onto the same video frame.
    for (let i = 1; i + 1 < frames; i++)
      if (seq[i] === 'rest' && seq[i - 1] !== 'rest' && seq[i + 1] !== 'rest')
        seq[i] = seq[i - 1]!
    for (const row of t.tokens)
      if (/^[pbm]$/iu.test(row.phonemes))
        seq[Math.min(frames - 1, Math.floor(row.start * fps))] = 'seal'
  }
  return changes(seq)
}
export function importTake(
  info: z.infer<typeof metadata>,
  bytes: Uint8Array,
  fps: number,
  alignment: unknown = { kind: 'energy' },
  manual?: MouthCue[],
): VoiceTake {
  const meta = metadata.parse(info)
  if (bytes.length > 24 * 1024 * 1024)
    throw Error('Split the recording into smaller takes')
  const sound = pcm16(bytes, 48000)
  const frames = voiceSchema.shape.frames.parse(
    Math.ceil((sound.frames * voiceSchema.shape.fps.parse(fps)) / 48000),
  )
  const timing = timingSchema.parse(alignment)
  checkTiming(timing, sound.frames / 48000)
  return parseVoice({
    ...meta,
    fps,
    frames,
    samples: sound.frames,
    hash: mediaHash(bytes),
    wav: encode(bytes),
    timing,
    cues: manual ?? generate(timing, sound, fps, frames),
  })
}
