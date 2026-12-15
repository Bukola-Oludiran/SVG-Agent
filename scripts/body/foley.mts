// Original music and foley. All cues have a shot-local frame and an editable
// pan. The embedded mono PCM sources are small enough for the offline film.
import { mediaHash, type FilmAudio } from '../../src/film/audio'

const rate = 48000
const tau = 2 * Math.PI
const sine = (f: number, t: number) => Math.sin(tau * f * t)
const decay = (t: number, k: number) =>
  t < 0 ? 0 : Math.min(1, t * 720) * Math.exp(-t * k)
const strike = (t: number, f: number, k: number) =>
  decay(t, k) *
  (sine(f, t) + 0.38 * sine(f * 2.012, t) + 0.21 * sine(f * 3.9, t))
type Sample = (t: number, noise: number, air: number) => number
export function wav(duration: number, fn: Sample, seed: number) {
  const samples = Math.round(rate * duration)
  const raw = Buffer.alloc(44 + 2 * samples)
  raw.write('RIFF')
  raw.writeUInt32LE(raw.length - 8, 4)
  raw.write('WAVEfmt ', 8)
  raw.writeUInt32LE(16, 16)
  raw.writeUInt16LE(1, 20)
  raw.writeUInt16LE(1, 22)
  raw.writeUInt32LE(rate, 24)
  raw.writeUInt32LE(2 * rate, 28)
  raw.writeUInt16LE(2, 32)
  raw.writeUInt16LE(16, 34)
  raw.write('data', 36)
  raw.writeUInt32LE(2 * samples, 40)
  let air = 0,
    edge = 0
  for (let i = 0; i < samples; i++) {
    seed = (1664525 * seed + 1013904223) >>> 0
    const n = seed / 2147483648 - 1
    air += (n - air) * 0.028
    edge += (n - edge) * 0.37
    const v =
      Math.min(1, i / 60, (samples - 1 - i) / 600) *
      fn(i / rate, edge - air, air)
    if (!Number.isFinite(v) || Math.abs(v) >= 1)
      throw Error('Foley source clipped')
    raw.writeInt16LE(Math.round(v * 32767), 44 + i * 2)
  }
  return raw
}
function score(t: number, _noise: number, air: number) {
  const chord = (start: number, notes: number[]) => {
    const u = t - start
    if (u < 0 || u > 3.21) return 0
    const swell = Math.min(1, u * 3, (3.21 - u) * 1.45)
    return (
      notes.reduce((v, f) => v + sine(f, u) + 0.32 * sine(2.01 * f, u), 0) *
      swell *
      0.013
    )
  }
  const note = (at: number, f: number) =>
    strike(t - at, f, 4.8) * 0.055 + strike(t - at - 0.18, f * 0.995, 4) * 0.014
  const harmony =
    chord(0, [110, 164.81, 246.94]) +
    chord(2.26, [130.81, 196, 246.94]) +
    chord(4.55, [87.31, 164.81, 220]) +
    chord(6.8, [130.81, 196, 293.66])
  const motif =
    note(0.1, 659.25) +
    note(0.39, 987.77) +
    note(1.42, 783.99) +
    note(2.01, 523.25) +
    note(2.58, 392) +
    note(4.11, 493.88) +
    note(4.97, 659.25) +
    note(5.31, 739.99) +
    note(6.52, 783.99) +
    note(7.05, 523.25) +
    note(8.21, 659.25) +
    note(8.39, 1046.5)
  return (harmony + motif + air * 0.035) * Math.min(1, (9 - t) * 2.5)
}
export function foley(): FilmAudio {
  const audio: FilmAudio = {
    version: 1,
    sampleRate: rate,
    sources: [],
    media: [],
    clips: [],
    cues: [],
  }
  function add(
    id: string,
    frame: number,
    pan: number,
    seconds: number,
    sample: Sample,
  ) {
    const bytes = wav(seconds, sample, 983 + frame),
      hash = mediaHash(bytes)
    audio.media.push({ hash, wav: bytes.toString('base64') })
    audio.sources.push({
      id,
      hash,
      terms:
        'Original synthesized score and effects for Orbital Post. See scripts/body/foley.mts.',
    })
    audio.cues.push({ id, shot: 'pass', frame, followAction: false })
    audio.clips.push({
      id,
      cue: id,
      source: id,
      gain: 1.66,
      pan,
      offsetFrames: 0,
      trimStart: 0,
      mute: false,
      fadeIn: 0,
      fadeOut: 0,
      stopAtCut: true,
    })
  }
  add('aurelia', 0, 0, 9, score)
  const cloth = (id: string, frame: number, pan: number, seconds: number) =>
    add(
      id,
      frame,
      pan,
      seconds,
      (t, n, a) =>
        Math.sin((t * Math.PI) / seconds) ** 2 *
        (0.23 * a + 0.051 * n) *
        (0.75 + 0.25 * sine(9, t)),
    )
  cloth('gather', 11, -0.43, 0.31)
  add(
    'seat',
    23,
    -0.46,
    0.45,
    (t, n, a) =>
      0.075 * decay(t, 9) * (sine(154 + 260 * t, t) + n) +
      0.048 * strike(t - 0.245, 277, 19) +
      a * 0.21 * Math.sin((Math.PI * t) / 0.45) ** 2,
  )
  cloth('jacket', 33, -0.33, 0.46)
  for (const [i, frame] of [76, 96, 113].entries()) {
    const s = [108, 99, 111][i]!
    add(
      'step-' + (i + 1),
      frame,
      -0.32 + i * 0.1,
      0.34,
      (t, n, a) =>
        decay(t, 22) * (0.24 * sine(s - 170 * t, t) + 0.32 * a + 0.12 * n) +
        decay(t - 0.048, 26) * (0.1 * sine(s + 17, t) + 0.084 * n) +
        strike(t - 0.071, 396, 33) * 0.025,
    )
  }
  cloth('offer', 118, -0.1, 0.53)
  cloth('reach', 124, 0.26, 0.47)
  add(
    'close-grip',
    140,
    0.12,
    0.37,
    (t, n) =>
      strike(t, 367, 23) * 0.105 +
      strike(t - 0.042, 194, 17) * 0.088 +
      decay(t, 45) * n * 0.18,
  )
  add(
    'release',
    153,
    -0.04,
    0.24,
    (t, n) => n * 0.16 * decay(t, 30) + strike(t - 0.015, 740, 24) * 0.056,
  )
  cloth('draw-in', 159, 0.28, 0.58)
  const chirp = (id: string, f: number, start: number, rise: number) =>
    add(id, f, 0.22, 0.3, (t) => {
      const phase = t * (start + t * (rise - 5200 * t))
      return (
        0.103 *
        decay(t, 10) *
        Math.min(1, 92 * t) *
        (sine(1, phase) + 0.31 * sine(2, phase))
      )
    })
  chirp('sprout-low', 182, 525, 2960)
  chirp('sprout-high', 189, 844, 1160)
  return audio
}
