import { mediaHash, type FilmAudio } from '../../src/film/audio'
import { toWav } from '../film-audio.mts'

// Synthetic foley, anchored to the same shots as the action. These clips
// are independent of the dialogue takes and survive a line replacement.
export function effects() {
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
      terms: 'Original procedural sound from scripts/dialogue/effects.mts',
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
  add('dispatch', 'counter', 0, 0.63, -0.18, (t) => {
    const bell = (s: number, f: number) =>
      s < 0
        ? 0
        : 0.053 * (wave(f, s) + 0.3 * wave(2.01 * f, s)) * Math.exp(-9 * s)
    return bell(t, 659.25) + bell(t - 0.115, 987.77)
  })
  add('pneumatic', 'counter', 8, 0.6, 0.46, (t, n) => {
    const thud = t - 0.44
    return (
      0.016 *
        Math.sin((Math.PI * t) / 0.6) ** 2 *
        (n + wave(365 - 172 * t, t)) +
      (thud < 0
        ? 0
        : 0.061 * (n * 0.6 + wave(128, thud)) * Math.exp(-22 * thud))
    )
  })
  add(
    'crease',
    'parcel',
    2,
    0.18,
    0.19,
    (t, n) =>
      n *
      0.022 *
      Math.sin((Math.PI * t) / 0.18) ** 2 *
      (0.6 + 0.4 * wave(29, t)),
  )
  add(
    'double-take',
    'look',
    9,
    0.32,
    -0.2,
    (t) =>
      0.042 *
      Math.exp(-12 * t) *
      (wave(270 + 820 * t, t) + 0.5 * wave(545 + 1140 * t, t)),
  )
  add(
    'signoff',
    'look',
    29,
    0.43,
    0.12,
    (t) =>
      0.055 *
      Math.exp(-8 * t) *
      (wave(494, t) + 0.6 * wave(739.99, t) + 0.35 * wave(987.77, t)),
  )
  return audio
}
