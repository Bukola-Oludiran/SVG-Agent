import { mediaHash, type FilmAudio } from '../../src/film/audio'
import { toWav } from '../film-audio.mts'

// Synthetic foley, anchored to the same shots as the action. These clips
// are independent of the dialogue takes and survive a line replacement.
export function bridgeSound() {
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
      terms: 'Original procedural sound from scripts/dialogue/bridge.mts',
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
  add(
    'horn',
    'question',
    3,
    0.34,
    0.4,
    (t) => 0.031 * (wave(370, t) + wave(445, t)) * Math.exp(-t * 5),
  )
  add(
    'rustle',
    'question',
    0,
    0.29,
    0.3,
    (t, n) => 0.045 * n * Math.sin(11 * t) ** 2,
  )
  add(
    'keys',
    'response',
    0,
    0.65,
    0.24,
    (t) =>
      0.064 *
      (wave(1175, t) + 0.4 * wave(2344, t) + wave(1760, t)) *
      Math.exp(-7 * t),
  )
  add(
    'pluck',
    'response',
    0,
    0.47,
    -0.3,
    (t) =>
      0.083 *
      (wave(196, t) + wave(392, t) * 0.52 + wave(587, t) * 0.4) *
      Math.exp(-8 * t),
  )
  let low = 0
  add('traffic', 'question', 0, 7, 0, (t, n) => {
    low = 0.96 * low + 0.04 * n
    return (
      0.037 * low + 0.009 * wave(75 + Math.sin(t * 2), t) + 0.005 * wave(149, t)
    )
  })
  audio.clips.at(-1)!.stopAtCut = false
  return audio
}
