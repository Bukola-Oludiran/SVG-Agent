import { mediaHash, type FilmAudio } from '../../src/film/audio'
import { parseFilm } from '../../src/film/core'
import type { StudioProject } from '../../src/motion/core'
import { wav } from '../body/foley.mts'
const sin = (phase: number) => Math.sin(Math.PI * 2 * phase)
const note = (t: number, f: number, d: number) =>
  t < 0
    ? 0
    : Math.min(1, t * 260) *
      Math.exp(-t * d) *
      (sin(t * f) + 0.22 * sin(t * f * 2.01))
export function filmFor(project: StudioProject) {
  const audio: FilmAudio = {
    version: 1,
    sampleRate: 48000,
    media: [],
    sources: [],
    clips: [],
    cues: [],
  }
  function add(
    id: string,
    frame: number,
    seconds: number,
    pan: number,
    fn: Parameters<typeof wav>[1],
  ) {
    const b = wav(seconds, fn, 1809 + frame),
      hash = mediaHash(b)
    audio.sources.push({
      id,
      hash,
      terms:
        'Original synthesized cues for Orbital Post · Night Shift. See scripts/catch/score.mts.',
    })
    audio.media.push({ hash, wav: b.toString('base64') })
    audio.cues.push({ id, shot: 'catch', frame, followAction: false })
    audio.clips.push({
      id,
      source: id,
      cue: id,
      offsetFrames: 0,
      trimStart: 0,
      gain: 1.05,
      pan,
      fadeIn: 0,
      fadeOut: 0,
      mute: false,
      stopAtCut: true,
    })
  }
  add('night-shift', 0, 4.5, 0, (t, _, air) => {
    const chord = (start: number, freq: number[]) =>
      freq.reduce((s, f) => s + note(t - start, f, 1.36), 0) * 0.025
    return (
      (chord(0, [146.83, 220, 277.18, 369.99]) +
        chord(1.84, [98, 196, 246.94, 369.99]) +
        chord(3.13, [146.83, 220, 293.66, 440]) +
        0.046 * note(t - 2.45, 554, 6) +
        0.04 * note(t - 2.72, 440, 6) +
        0.055 * note(t - 3.93, 587, 6) +
        0.053 * air) *
      Math.min(1, (4.5 - t) * 3)
    )
  })
  for (const [i, hz] of [293.66, 369.99, 440, 554.36, 659.25].entries())
    add(
      'lamp-' + i,
      i * 3 + 2,
      0.29,
      0.42,
      (t) => 0.128 * note(t, hz, 14) + 0.04 * note(t, 3 * hz, 23),
    )
  add(
    'release',
    20,
    0.5,
    0.47,
    (t, n, a) =>
      0.29 * note(t, 146 - 90 * t, 10) +
      0.21 * (a + 0.23 * n) * Math.exp(-6 * t) +
      0.06 * note(t, 630 + 1180 * t, 8),
  )
  add(
    'arc',
    22,
    0.92,
    0.18,
    (t, n, a) =>
      Math.sin((t / 0.92) * Math.PI) ** 2 *
      (0.055 * sin(745 * t + 991 * t * t - 1002 * t * t * t) +
        0.15 * a +
        0.014 * n),
  )
  add(
    'sleeve',
    39,
    0.23,
    -0.13,
    (t, n, a) => Math.sin((Math.PI * t) / 0.23) ** 2 * (a * 0.57 + n * 0.09),
  )
  add(
    'catch',
    44,
    0.65,
    -0.08,
    (t, n, a) =>
      0.48 * note(t, 142 - 152 * t, 15) +
      0.14 * note(t, 315, 39) +
      0.23 * (n + a) * Math.exp(-33 * t) +
      0.08 * note(t - 0.045, 1175, 10),
  )
  add(
    'settle',
    50,
    0.33,
    -0.17,
    (t, n) => 0.2 * note(t, 108, 14) + 0.18 * n * Math.exp(-23 * t),
  )
  add(
    'pip',
    81,
    0.57,
    0.16,
    (t) =>
      0.125 * note(t, 560 + t * 1510, 10) +
      0.18 * note(t - 0.14, 890 + 823 * t - 560 * t * t, 10),
  )
  return parseFilm({
    version: 1,
    id: 'night-shift',
    title: 'Orbital Post · Night Shift',
    width: 1920,
    height: 1080,
    background: '#171733',
    fps: 24,
    projects: { stage: project },
    shots: [
      {
        id: 'catch',
        project: 'stage',
        durationFrames: 108,
        camera: [{ frame: 0, x: 960, y: 540, scale: 1 }],
      },
    ],
    audio,
  })
}
