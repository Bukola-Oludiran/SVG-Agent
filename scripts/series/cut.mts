import { parseFilm, type FilmProject } from '../../src/film/core'
import { mixSound } from '../../src/film/audio'
import { compose, type Setup } from '../hybrid/compose'
import { courier } from '../hybrid/demo.mts'
import { night, paint, sleeves, nightJacket } from './night.mts'

export function story() {
  const day = courier()
  const { setup, lines } = night(day)
  const { timing, ...morning } = day
  const audio = timing.audio!
  for (const { frame, take } of lines) {
    const { id, terms, hash, wav } = take
    audio.media.push({ hash, wav })
    audio.sources.push({ id, terms, hash })
    const punch = frame >= 109
    audio.cues.push({
      id,
      frame: punch ? frame - 109 : frame,
      shot: punch ? 'alibi' : 'late',
      followAction: false,
    })
    audio.clips.push({
      id,
      cue: id,
      source: id,
      gain: 0.89,
      pan: take.speaker === 'Mira' ? -0.16 : 0.12,
      offsetFrames: 0,
      trimStart: 0,
      mute: false,
      fadeIn: 0,
      fadeOut: 0,
      stopAtCut: true,
    })
  }
  // A quieter reprise bridges the cut into the close-up.
  for (const [source, frame, gain] of [
    ['aurelia', 0, 0.24],
    ['jacket', 15, 0.53],
    ['draw-in', 42, 0.38],
    ['release', 82, 0.21],
    ['sprout-low', 139, 0.58],
    ['sprout-high', 145, 0.63],
  ] as const) {
    const clip = audio.clips.find((c) => c.id === source)!
    const id = 'reprise-' + source
    audio.clips.push({
      ...clip,
      id,
      cue: id,
      gain,
      stopAtCut: false,
      fadeOut: source === 'aurelia' ? 10 : 0,
      ...(source === 'aurelia' ? { trimEnd: 168 } : {}),
    })
    audio.cues.push({ id, frame: 216 + frame, followAction: false })
  }
  const shot = timing.shots[0]!
  const cam = (frame: number, x: number, y: number, scale: number) => ({
    frame,
    x: x * 2,
    y: y * 2,
    scale,
    ease: 'sine.inOut' as const,
  })
  const late = {
    ...shot,
    id: 'late',
    project: 'night',
    durationFrames: 109,
    notes:
      'Later on the same shift. Mira finds Sol still holding Pip. Cut to Pip as Sol lifts the parcel.',
    camera: [
      cam(0, 480, 270, 1),
      cam(31, 459, 230, 1.18),
      cam(72, 484, 230, 1.2),
      cam(93, 417, 212, 1.46),
      cam(108, 421, 213, 1.46),
    ],
  }
  const alibi = {
    ...late,
    id: 'alibi',
    motionStartFrame: 109,
    durationFrames: 30,
    notes: 'Hold on the passenger for the punchline. Cut back on the drop.',
    camera: [cam(0, 589, 350, 2.78), cam(29, 589, 343, 2.92)],
  }
  const reaction = {
    ...late,
    id: 'reaction',
    motionStartFrame: 139,
    durationFrames: 29,
    notes: 'Mira turns to camera. Sol looks away. Hold for the chime.',
    camera: [cam(0, 370, 156, 2.08), cam(28, 348, 155, 2.32)],
  }
  const pass = {
    ...shot,
    notes:
      'Mira passes the parcel to Sol. Cut from the handoff to the night shift.',
  }
  return {
    morning,
    night: setup,
    timing: {
      ...timing,
      id: 'still-here',
      title: 'Orbital Post · Still Here',
      shots: [pass, late, alibi, reaction],
    },
    lines: lines.map(
      ({ frame, take: { id, source, words, speaker, hash, cues } }) => ({
        id,
        source,
        words,
        speaker,
        hash,
        cues,
        frame,
      }),
    ),
  }
}
export type Story = ReturnType<typeof story>
export const costumes = { dispatch: {}, midnight: nightJacket }
export function dress(setup: Setup, palette: Record<string, string>) {
  if (!Object.keys(palette).length) return setup
  const local = structuredClone(setup)
  paint(local, sleeves, palette)
  return local
}
export function picture(book: Story, first: Setup, second: Setup) {
  const film: FilmProject = parseFilm({
    ...book.timing,
    projects: { stage: compose(first).project, night: compose(second).project },
  })
  const mix = mixSound(film, film.audio!)
  if (mix.report.clipped) throw Error('Audio clips at full level')
  return film
}
