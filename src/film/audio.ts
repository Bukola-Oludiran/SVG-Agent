import { z } from 'zod'
import { sha256 } from '@noble/hashes/sha256'
import { bytesToHex } from '@noble/hashes/utils'
import type { FilmProject } from './core'

const name = z.string().trim().min(1).max(128)
const frame = z.number().int().min(0).max(10000000)
const digest = z.string().regex(/^[a-f0-9]{64}$/)
const source = z
  .object({ id: name, terms: z.string().trim().min(1).max(4096) })
  .strict()
const cue = z
  .object({
    id: name,
    shot: name.optional(),
    frame,
    followAction: z.boolean().default(false),
  })
  .strict()
const clip = z
  .object({
    id: name,
    source: name,
    cue: name,
    offsetFrames: z.number().int().min(-10000000).max(10000000).default(0),
    trimStart: frame.default(0),
    trimEnd: frame.optional(),
    gain: z.number().finite().min(0).max(4).default(1),
    pan: z.number().finite().min(-1).max(1).default(0),
    mute: z.boolean().default(false),
    fadeIn: frame.default(0),
    fadeOut: frame.default(0),
    stopAtCut: z.boolean().default(false),
  })
  .strict()
const timeline = z
  .object({
    version: z.literal(1),
    sampleRate: z.union([z.literal(44100), z.literal(48000)]),
    cues: z.array(cue).min(1).max(1024),
    clips: z.array(clip).min(1).max(256),
  })
  .strict()
export const recipeSchema = timeline.extend({
  sources: z
    .array(source.extend({ file: z.string().min(1) }))
    .min(1)
    .max(64),
})
export const audioSchema = timeline.extend({
  sources: z
    .array(source.extend({ hash: digest }))
    .min(1)
    .max(64),
  media: z
    .array(z.object({ hash: digest, wav: z.string().min(1) }).strict())
    .min(1)
    .max(64),
})
export type FilmAudio = z.infer<typeof audioSchema>
export const maxAudioBytes = 64 * 1024 * 1024
export const mediaHash = (bytes: Uint8Array) => bytesToHex(sha256(bytes))
type Clock = Pick<FilmProject, 'shots' | 'fps'>
export function resolveCues(clock: Clock, audio: FilmAudio) {
  const starts = new Map<
    string,
    { start: number; shot: Clock['shots'][number] }
  >()
  let length = 0
  for (const shot of clock.shots) {
    starts.set(shot.id, { start: length, shot })
    length += shot.durationFrames
  }
  const cues = audio.cues.map((c) => {
    const owner = c.shot ? starts.get(c.shot) : undefined
    if (c.shot && !owner) throw Error('Unknown cue shot ' + c.shot)
    if (c.followAction && !owner?.shot.performance)
      throw Error('Missing performance for ' + c.id)
    const hold = c.followAction ? owner?.shot.performance?.hold : undefined
    const local = c.frame + (hold && c.frame > hold.frame ? hold.frames : 0)
    if (local >= (owner?.shot.durationFrames ?? length))
      throw Error('Cue outside timeline: ' + c.id)
    return { id: c.id, shot: c.shot, frame: (owner?.start ?? 0) + local }
  })
  return { length, cues }
}
function unique(items: { id: string }[], kind: string) {
  if (new Set(items.map((i) => i.id)).size !== items.length)
    throw Error('Duplicate audio ' + kind)
}

// One integer sample clock for browser playback, mixdown and FFmpeg.
export const frameSample = (f: number, rate: number, fps: number) =>
  Math.round((f * rate) / fps)
export type MixTiming = {
  length: number
  starts: number[]
  ends: number[]
  fades: { in: string; out: string; start: number; end: number }[]
}
export function schedule(clock: Clock, audio: FilmAudio, timing?: MixTiming) {
  unique(audio.sources, 'source')
  unique(audio.clips, 'clip')
  unique(audio.cues, 'cue')
  const original = resolveCues(clock, audio)
  const length = timing?.length ?? original.length
  const cues = !timing
    ? original.cues
    : original.cues.map((c) => {
        const i = clock.shots.findIndex((s) => s.id === c.shot)
        const delta =
          i < 0
            ? 0
            : timing.starts[i]! -
              clock.shots
                .slice(0, i)
                .reduce((sum, s) => sum + s.durationFrames, 0)
        const frame = c.frame + delta
        if (frame < 0 || frame >= length)
          throw Error('Cue outside edited film: ' + c.id)
        return { ...c, frame }
      })
  const sample = (f: number) => frameSample(f, audio.sampleRate, clock.fps)
  const samples = sample(length)
  if (samples > audio.sampleRate * 600)
    throw Error('Audio timeline exceeds ten minutes')
  const cuts: number[] = []
  for (const shot of clock.shots)
    cuts.push((cuts.at(-1) ?? 0) + shot.durationFrames)
  const voices = audio.clips.map((c) => {
    const anchor = cues.find((q) => q.id === c.cue)
    if (!anchor) throw Error('Missing cue ' + c.cue)
    const source = audio.sources.find((s) => s.id === c.source)
    if (!source) throw Error('Missing audio source ' + c.source)
    const startFrame = anchor.frame + c.offsetFrames
    if (startFrame < 0 || startFrame >= length)
      throw Error('Clip outside timeline: ' + c.id)
    const owner = clock.shots.findIndex((s) => s.id === anchor.shot)
    const cut = !c.stopAtCut
      ? length
      : timing && owner >= 0
        ? timing.ends[owner]!
        : (timing?.ends ?? cuts).find((f) => f > startFrame)!
    if (cut <= startFrame) throw Error('Clip starts after its shot: ' + c.id)
    return {
      ...c,
      hash: source.hash,
      startFrame,
      start: sample(startFrame),
      end: sample(cut),
      trim: sample(c.trimStart),
      until: c.trimEnd === undefined ? undefined : sample(c.trimEnd),
      attack: sample(c.fadeIn),
      release: sample(c.fadeOut),
    }
  })
  return { samples, cues, voices }
}

export function pcm16(bytes: Uint8Array, rate: number) {
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const tag = (at: number) => String.fromCharCode(...bytes.subarray(at, at + 4))
  if (
    bytes.length < 44 ||
    tag(0) !== 'RIFF' ||
    tag(8) !== 'WAVE' ||
    v.getUint32(4, true) + 8 !== bytes.length
  )
    throw Error('Expected a complete PCM WAV')
  let channels = 0
  for (let p = 12; p + 8 <= bytes.length;) {
    const type = tag(p),
      size = v.getUint32(p + 4, true)
    p += 8
    if (p + size > bytes.length) throw Error('Truncated WAV chunk')
    if (type === 'fmt ') {
      if (
        size < 16 ||
        v.getUint16(p, true) !== 1 ||
        v.getUint16(p + 14, true) !== 16
      )
        throw Error('Expected PCM16 audio')
      channels = v.getUint16(p + 2, true)
      if (
        (channels !== 1 && channels !== 2) ||
        v.getUint16(p + 12, true) !== channels * 2 ||
        v.getUint32(p + 4, true) !== rate
      )
        throw Error('Expected mono or stereo PCM16 at ' + rate + ' Hz')
    }
    if (type === 'data' && channels && size && size % (channels * 2) === 0)
      return {
        channels,
        frames: size / (channels * 2),
        read: (i: number, ch: number) =>
          v.getInt16(p + 2 * (i * channels + (channels === 1 ? 0 : ch)), true),
      }
    p += size + (size % 2)
  }
  throw Error('Missing PCM samples')
}

export function prepareSound(
  clock: Clock,
  audio: FilmAudio,
  timing?: MixTiming,
) {
  const plan = schedule(clock, audio, timing)
  const files = new Map<string, ReturnType<typeof pcm16>>()
  let total = 0
  for (const asset of audio.media) {
    total += asset.wav.length
    if (total > Math.ceil((maxAudioBytes * 4) / 3) + 192)
      throw Error('Audio media exceed 64 MiB')
    if (
      files.has(asset.hash) ||
      !audio.sources.some((s) => s.hash === asset.hash)
    )
      throw Error('Unexpected audio media ' + asset.hash)
    const raw = atob(asset.wav),
      bytes = new Uint8Array(raw.length)
    for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i)
    if (mediaHash(bytes) !== asset.hash)
      throw Error('Audio hash mismatch: ' + asset.hash)
    files.set(asset.hash, pcm16(bytes, audio.sampleRate))
  }
  for (const s of audio.sources)
    if (!files.has(s.hash)) throw Error('Missing audio media: ' + s.id)
  let work = 0
  const voices = plan.voices.map((c) => {
    const input = files.get(c.hash)!
    const until = c.until ?? input.frames
    if (until <= c.trim || until > input.frames)
      throw Error('Invalid trim for ' + c.id)
    const count = Math.min(until - c.trim, c.end - c.start)
    work += count
    if (work > audio.sampleRate * 3600)
      throw Error('Audio mix exceeds one hour of combined clips')
    return { ...c, count, input }
  })
  return { ...plan, voices }
}

export function mixSound(clock: Clock, audio: FilmAudio, timing?: MixTiming) {
  const { samples, voices, cues } = prepareSound(clock, audio, timing)
  const left = new Float32Array(samples),
    right = new Float32Array(samples)
  for (const c of voices) {
    if (c.mute || !c.gain) continue
    const l = (c.gain * Math.min(1, 1 - c.pan)) / 32768,
      r = (c.gain * Math.min(1, 1 + c.pan)) / 32768
    const fades = timing?.fades.filter((f) => f.in === c.id || f.out === c.id)
    for (let i = 0; i < c.count; i++) {
      let a = Math.min(
        1,
        c.attack ? i / c.attack : 1,
        c.release ? (c.count - i - 1) / c.release : 1,
      )
      const p = c.start + i
      if (fades)
        for (const fade of fades) {
          const t = Math.min(
            1,
            Math.max(0, (p - fade.start) / (fade.end - fade.start - 1)),
          )
          a *= c.id === fade.in ? t : 1 - t
        }
      left[p] = left[p]! + c.input.read(c.trim + i, 0) * l * a
      right[p] = right[p]! + c.input.read(c.trim + i, 1) * r * a
    }
  }
  let peak = 0,
    clipped = 0
  for (const bus of [left, right])
    for (let i = 0; i < samples; i++) {
      const v = bus[i]!
      peak = Math.max(peak, Math.abs(v))
      const pcm = Math.round(v * 32768)
      if (pcm > 32767 || pcm < -32768) clipped++
      bus[i] = Math.max(-32768, Math.min(32767, pcm)) / 32768
    }
  return {
    left,
    right,
    report: {
      samples,
      sampleRate: audio.sampleRate,
      peak,
      clipped,
      cues,
      clips: voices.map(({ id, start, count, mute }) => ({
        id,
        start,
        count,
        mute,
      })),
    },
  }
}
