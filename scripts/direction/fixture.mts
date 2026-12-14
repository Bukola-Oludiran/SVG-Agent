import { parseFilm } from '../../src/film/core'
import { mediaHash } from '../../src/film/audio'
import { readFileSync } from 'node:fs'
import { toWav } from '../film-audio.mjs'
const ferry = JSON.parse(
  readFileSync(
    new URL('../../examples/continuity/ferry.film.json', import.meta.url),
    'utf8',
  ),
)
const ids = ['dawn', 'crossing', 'sunset', 'night']
export const profile = {
  version: 1,
  film: 'passage',
  targets: [
    { id: 'ember', noun: 'crane', label: 'Red crane' },
    { id: 'pearl', noun: 'crane', label: 'Amber crane' },
    { id: 'red-cap', noun: 'crown', label: 'Red crown' },
    { id: 'gold-cap', noun: 'crown', label: 'Amber crown' },
    { id: 'lamp', noun: 'lantern', label: 'Paper lantern' },
  ],
  sounds: [
    { id: 'Score', noun: 'music', label: 'Music' },
    { id: 'Wind', noun: 'wind', label: 'Wind' },
    { id: 'ChimeA', noun: 'bell', label: 'Dawn bell' },
    { id: 'ChimeB', noun: 'bell', label: 'Night bell' },
  ],
  sequence: {
    version: 1,
    filmId: 'passage',
    handles: [],
    rules: [
      {
        id: 'night-air',
        domain: 'particles',
        shots: ['sunset', 'night'],
        policy: 'continue',
        clock: 'sequence',
        source: { field: 'particles', shot: 'sunset' },
        fade: { anchor: 'filmEnd', durationFrames: 8 },
      },
    ],
  },
}
function crane(x: number, y: number, first: boolean) {
  return `<g id="${first ? 'ember' : 'pearl'}"><g transform="translate(${x} ${y})">
 <path fill="#151c37" d="M0 0L-54 -8L-14 4L-47 2L-8 9Z"/>
 <path fill="#fffbe7" d="M-28 -7Q-14 -6 -44 -40Q-13 -39 5 -9Q13 -7 20 -20Q26 -28 32 -20L41 -17L26 -15Q14 10 -6 8Z"/>
 <path fill="#ced3e5" d="M-24 -5Q-9 -1 5 -8Q-5 20 -39 26L-28 17L-36 18Z"/>
 <path id="${first ? 'red-cap' : 'gold-cap'}" fill="${first ? '#dc3345' : '#ffb328'}" d="M19 -20Q23 -33 34 -20Z"/>
 <circle cx="28" cy="-18" r="1.2" fill="#10152e"/></g></g>`
}
export function passage() {
  const projects = Object.fromEntries(
    ids.map((id, i) => {
      const text = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 180">
 <rect width="320" height="180" fill="${['#ad7983', '#697899', '#ac5361', '#23274a'][i]}"/>
 <circle cx="${76 + i * 52}" cy="76" r="43" fill="#ffc788"/>
 <path fill="#554566" d="M0 90L60 69L116 109L232 87L270 101L320 67V180H0Z"/>
 <path fill="#262644" d="M0 106L90 130L123 116L191 129L320 91V180H0Z"/>
 <path fill="#121831" d="M0 122L88 162L215 151L320 135V180H0Z"/>
 <g id="lamp"><path fill="#181836" d="M270 26H272V120H270Z"/><rect x="259" y="26" width="24" height="32" rx="9" fill="#ffdc83"/></g>
 ${crane(93, 75, true)}${crane(214, 98, false)}</svg>`
      const tracks = ['ember', 'pearl'].map((target, n) => ({
        id: 'fly-' + target,
        target,
        property: 'x',
        keys: Array.from({ length: 25 }, (_, f) => ({
          time: f / 12,
          value: f * (n ? 1 : 2),
        })),
      }))
      return [
        id,
        {
          version: 1,
          asset: { kind: 'svg', source: text },
          source: { kind: 'svg', text },
          motion: { version: 1, tracks },
        },
      ]
    }),
  )
  const shots = ids.map((id, i) => {
    const actor = i === 1 ? 'ember' : i === 3 ? 'pearl' : undefined
    return {
      id,
      project: id,
      durationFrames: 24,
      camera: [
        { frame: 0, x: 160, y: 90, scale: 1 },
        { frame: 23, x: 162, y: 90, scale: 1.04 },
      ],
      visibility: [{ frame: 0, target: 'lamp', visible: false }],
      performance: actor ? { id: actor, tracks: ['fly-' + actor] } : undefined,
      particles: i === 2 ? ferry.shots[0]!.particles : undefined,
    }
  })
  const media = profile.sounds.map((_, i) => {
    const samples = 9600,
      sampleRate = 48000
    const left = Float32Array.from(
      { length: samples },
      (_, n) =>
        0.1 *
        Math.sin((n * 2 * Math.PI * [220, 110, 660, 880][i]!) / sampleRate) *
        Math.sin((Math.PI * n) / samples),
    )
    const bytes = toWav({ left, right: left, report: { samples, sampleRate } })
    return { hash: mediaHash(bytes), wav: bytes.toString('base64') }
  })
  const audio = {
    version: 1,
    sampleRate: 48000,
    media,
    sources: media.map((m, i) => ({
      id: 'tone' + i,
      hash: m.hash,
      terms: 'Generated test tone',
    })),
    cues: [
      { id: 'Opening', frame: 0 },
      { id: 'First bell', frame: 4 },
      { id: 'Last bell', frame: 78 },
    ],
    clips: profile.sounds.map((s, i) => ({
      id: s.id,
      source: 'tone' + i,
      cue: ['Opening', 'Opening', 'First bell', 'Last bell'][i],
    })),
  }
  return parseFilm({
    version: 1,
    id: 'passage',
    title: 'Passage',
    fps: 12,
    width: 320,
    height: 180,
    background: '#17152d',
    projects,
    shots,
    audio,
  })
}
