import { mediaHash, type FilmAudio } from '../../src/film/audio'
import { toWav } from '../film-audio.mts'

// Synthetic foley, anchored to the same shots as the action. These clips
// are independent of the dialogue takes and survive a line replacement.
export function sound() {
  const sampleRate = 48000
  const audio: FilmAudio = {
    version: 1,
    sampleRate,
    sources: [],
    media: [],
    clips: [],
    cues: [],
  }
  const wave = (hz: number, t: number) => Math.sin(Math.PI * 2 * hz * t)
  function add(
    id: string,
    shot: string,
    frame: number,
    seconds: number,
    pan: number,
    tone: (t: number, noise: number) => number,
  ) {
    const samples = Math.round(sampleRate * seconds)
    let seed = 357
    const left = Float32Array.from({ length: samples }, (_, i) => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
      return (
        Math.min(1, i / 100, (samples - 1 - i) / 500) *
        tone(i / sampleRate, seed / 2147483648 - 1)
      )
    })
    const wav = toWav({ left, right: left, report: { sampleRate, samples } }),
      hash = mediaHash(wav)
    audio.media.push({ hash, wav: wav.toString('base64') })
    audio.sources.push({
      id,
      hash,
      terms: 'Original procedural sound from scripts/brake/cab.mts',
    })
    audio.cues.push({ id, shot, frame, followAction: false })
    audio.clips.push({
      id,
      cue: id,
      source: id,
      offsetFrames: 0,
      trimStart: 0,
      gain: 1,
      pan,
      mute: false,
      fadeIn: 0,
      fadeOut: 0,
      stopAtCut: true,
    })
  }
  const tap = (t: number, f: number) => wave(f, t) + 0.52 * wave(f * 2.01, t)
  add('rails', 'ride', 0, 5, 0, (t, n) => {
    const v = t % 0.39
    return (
      (0.013 * wave(64, t) +
        0.01 * wave(94, t) +
        0.005 * n +
        0.05 * Math.exp(-34 * v) * tap(v, 125)) *
      Math.max(0, Math.min(1, 3.08 - t))
    )
  })
  add(
    'brake',
    'ride',
    52,
    0.86,
    0.35,
    (t, n) =>
      Math.sin(t * 3.65) ** 2 * (0.055 * n + 0.045 * wave(1080 - 510 * t, t)),
  )
  add(
    'clack',
    'ride',
    61,
    0.56,
    0,
    (t, n) => Math.exp(-12 * t) * (0.22 * tap(t, 122 - 48 * t) + 0.13 * n),
  )
  add(
    'bell',
    'ride',
    65,
    1.16,
    -0.28,
    (t) => Math.exp(-4.45 * t) * (0.1 * tap(t, 880) + 0.048 * wave(2280, t)),
  )
  add(
    'tick',
    'ride',
    110,
    0.42,
    0.15,
    (t) => Math.exp(-12 * t) * 0.08 * tap(t, 370),
  )
  return audio
}

import { fileURLToPath } from 'node:url'
import { readFileSync } from 'node:fs'
import { importTake } from '../../src/film/voice'
const read = (name: string) =>
  readFileSync(
    fileURLToPath(
      new URL(
        '../../examples/performance/phase-7/brake/' + name,
        import.meta.url,
      ),
    ),
  )
export const defaults = () => JSON.parse(read('plan.json').toString())
export function soundtrack() {
  const audio = sound()
  const speech = []
  for (const [id, frame, words] of [
    ['pilot', 6, 'Relax. I know exactly where to stop.'],
    ['tag', 89, 'Almost.'],
  ] as const) {
    const take = importTake(
      {
        id,
        speaker: 'Ida',
        words,
        terms:
          'Original synthetic line, Kokoro-82M v1 af_heart. See docs/M91-BREAKDOWNS.md.',
        language: 'en-US',
        source: 'Kokoro ONNX',
      },
      read(id + '.wav'),
      24,
      { kind: 'kokoro', tokens: JSON.parse(read(id + '.json').toString()) },
    )
    audio.media.push({ hash: take.hash, wav: take.wav })
    audio.sources.push({ id, hash: take.hash, terms: take.terms })
    audio.cues.push({ id, shot: 'ride', frame, followAction: false })
    audio.clips.push({
      ...audio.clips[0]!,
      id,
      cue: id,
      source: id,
      gain: 0.82,
    })
    speech.push(...take.cues.map((c) => ({ ...c, frame: c.frame + frame })), {
      shape: 'rest' as const,
      frame: frame + take.frames,
    })
  }
  return { audio, speech }
}
