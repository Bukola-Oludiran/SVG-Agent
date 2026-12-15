import { readFileSync } from 'node:fs'
import { bakeDrawings, inspectDrawings } from '../../../src/characters/drawing-interval'
import { parseFilm } from '../../../src/film/core'
import { mediaHash } from '../../../src/film/audio'
import { particleSchema } from '../../../src/film/particles'
import { previewSequence } from '../../../src/film/continuity/compile'
import { fingerprint } from '../../../src/film/continuity/schema'
import { correctionPlan, type Target } from '../../../src/film/correction'
import { relay } from './relay'

export function correctionLibrary() {
  const { project } = bakeDrawings(inspectDrawings(relay))
  if (project.asset.kind !== 'svg') throw Error('Expected relay drawing')
  const svg = project.asset.source.replace(
    /(<g id="radio"[^>]*>)(.*?)<\/g>/,
    (_, g, art: string) =>
      g +
      '<defs><clipPath id="badge-window"><circle r="63"/></clipPath></defs><g clip-path="url(#badge-window)"><g id="badge-face" data-motion-units="document">' +
      art.replace('<path d="M-32 -31', '<path id="brass-shine" data-motion-units="document" d="M-32 -31') +
      '</g></g></g>',
  )
  project.asset.source = svg
  project.source = { kind: 'svg', text: svg }
  const tracks = project.motion.tracks
  const targets: Target[] = [],
    faults: number[] = [],
    intent: number[] = []
  const camera = [{ frame: 0, x: 640, y: 360, scale: 1 }]
  function seed(
    id: string,
    source: string,
    property: 'x' | 'y' | 'scaleX' | 'visible',
    range: Target['range'],
    crop: Target['crop'],
    detector: Target['detector'],
    limit: number,
    broken: number,
    deliberate: number,
    effect: string,
  ) {
    let track = tracks.find((t) => t.target === source && t.property === property)
    if (!track) {
      track = { id: 'local-' + id, target: source, property, keys: [{ time: 0, value: 0, ease: 'hold' }] }
      tracks.push(track)
    }
    const start = range[0],
      end = range[1] - (detector.kind === 'jump' ? 1 : 0)
    const value = track.keys.filter((k) => k.time <= start / 24).at(-1)!.value
    for (const f of [start, end]) track.keys.push({ time: f / 24, ease: 'hold', value })
    track.keys.sort((a, b) => a.time - b.time)
    const key = track.keys.findIndex((k) => k.time === start / 24)
    targets.push({
      id,
      source,
      project: 'relay',
      shot: 'listen',
      camera: fingerprint(camera),
      crop,
      range,
      guard: [[990, 40, 200, 190]],
      dependents: [],
      detector,
      limit,
      effect,
      fix: { track: track.id, key, values: id === 'palm' ? [0.84, value] : [value] },
    })
    faults.push(broken)
    intent.push(deliberate)
  }
  seed(
    'empty',
    'badge-face',
    'x',
    [4, 7],
    [145, 225, 190, 180],
    { kind: 'empty' },
    0,
    180,
    -170,
    'Put the badge back inside its circular clip.',
  )
  seed(
    'eyelid',
    'near-open',
    'visible',
    [12, 15],
    [245, 235, 225, 190],
    { kind: 'leak' },
    0,
    1,
    1,
    'Hide the original eye behind the closed drawing.',
  )
  seed(
    'palm',
    'glove',
    'scaleX',
    [18, 22],
    [760, 390, 440, 285],
    { kind: 'shrink', a: [-180, 0], b: [60, 0], minimum: 231 },
    0,
    0.58,
    0.8,
    'Restore the glove width at the dial.',
  )
  seed(
    'torso',
    'torso',
    'y',
    [24, 27],
    [0, 345, 990, 375],
    { kind: 'jump', point: [0, 0] },
    6,
    -627,
    -590,
    'Hold the torso at the sleeve seam.',
  )
  seed(
    'highlight',
    'brass-shine',
    'x',
    [29, 33],
    [160, 205, 275, 212],
    { kind: 'slide', point: [0, 0], other: { id: 'radio', point: [0, 0] } },
    1,
    27,
    -23,
    'Keep the reflection registered to the radio casing.',
  )
  seed(
    'contact',
    'glove',
    'y',
    [35, 39],
    [750, 325, 470, 340],
    { kind: 'contact', point: [0, 0], other: { id: 'dial', point: [1060, 475] } },
    0.5,
    -403,
    -440,
    'Return the glove pivot to the top of the brass rim.',
  )
  const weather = particleSchema.parse({
    version: 1,
    emitters: [
      {
        id: 'haze',
        kind: 'mist',
        seed: 817,
        count: 16,
        birth: [-128, 72],
        lifetime: 120,
        origin: [650, 320],
        spread: [1450, 570],
        velocity: [-30, 3],
        wind: [0, 0],
        depth: 0.14,
        size: [60, 148],
        color: '#87bddd',
        opacity: 0.2,
      },
      {
        id: 'snow',
        kind: 'spark',
        seed: 512,
        count: 390,
        birth: [-128, 72],
        lifetime: 89,
        origin: [790, 104],
        spread: [1660, 1130],
        velocity: [-84, 153],
        wind: [-16, 2],
        depth: 0.62,
        size: [1.2, 3.8],
        color: '#ebffff',
        opacity: 0.93,
      },
      {
        id: 'near-snow',
        kind: 'spark',
        seed: 916,
        count: 54,
        birth: [-128, 72],
        lifetime: 72,
        origin: [860, 64],
        spread: [1750, 1160],
        velocity: [-125, 221],
        wind: [-22, 8],
        depth: 0.93,
        size: [3, 6],
        color: '#fffce9',
        opacity: 0.81,
      },
    ],
  })
  const audio = readFileSync(new URL('../../series/night0.wav', import.meta.url)),
    hash = mediaHash(audio)
  const close = [{ frame: 0, x: 616, y: 353, scale: 1.17 }]
  const film = parseFilm({
    version: 1,
    id: 'watch',
    title: 'Still on watch',
    width: 1280,
    height: 720,
    fps: 24,
    background: '#142350',
    projects: { relay: project },
    shots: [
      { id: 'listen', project: 'relay', camera, durationFrames: 40, particles: weather },
      { id: 'night', project: 'relay', durationFrames: 22, motionStartFrame: 40, camera: close },
      { id: 'answer', project: 'relay', durationFrames: 10, motionStartFrame: 62, camera },
    ],
    audio: {
      version: 1,
      sampleRate: 48000,
      cues: [{ id: 'call', frame: 32 }],
      clips: [{ id: 'radio-call', source: 'mira', cue: 'call' }],
      sources: [
        {
          id: 'mira',
          hash,
          terms: 'SVG-Agent examples/series/night0.wav. Original off-screen line, Kokoro af_heart.',
        },
      ],
      media: [{ hash, wav: audio.toString('base64') }],
    },
  })
  const sequence = {
    version: 1,
    filmId: 'watch',
    rules: [
      {
        id: 'blizzard',
        domain: 'particles',
        policy: 'continue',
        shots: ['listen', 'night', 'answer'],
        clock: 'sequence',
        source: { shot: 'listen', field: 'particles', hash: fingerprint(weather) },
      },
    ],
  }
  const clean = previewSequence(film, sequence, { operation: 'repair', rule: 'blizzard' }).film
  const variant = (values: number[]) => {
    const copy = structuredClone(clean)
    targets.forEach((t, i) => {
      const fix = t.fix!
      copy.projects.relay!.motion.tracks.find((v) => v.id === fix.track)!.keys[fix.key]!.value = values[i]!
    })
    copy.shots[1]!.particles!.emitters = copy.shots[1]!.particles!.emitters.filter((e) => e.id === 'haze')
    return parseFilm(copy)
  }
  const faulty = variant(faults),
    intentional = variant(intent)
  targets.push({
    id: 'snow',
    source: 'snow',
    project: 'relay',
    shot: 'night',
    camera: fingerprint(close),
    crop: [0, 0, 1280, 720],
    range: [40, 62],
    guard: [],
    dependents: ['answer'],
    detector: { kind: 'snow', rule: 'blizzard' },
    limit: 0,
    effect: 'Restore both snow depths over the existing haze and continue the original particle clock.',
  })
  const plan = correctionPlan.parse({
    version: 1,
    film: 'watch',
    targets,
    sequence,
    protectedIds: ['face', 'near-closed', 'dial', 'smile', 'locks'],
  })
  const reasons = [
    'Radio deliberately dark',
    'Deliberate double exposure',
    'Foreshortened salute',
    'Shoulder shrug',
    'Traveling reflection',
    'Lift from dial',
    'Cut to a sheltered, snow-free view',
  ]
  const allowed = correctionPlan.parse({
    ...plan,
    exceptions: targets.map((t, i) => ({ check: t.id, range: t.range, reason: reasons[i] })),
  })
  return { faulty, clean, intentional, allowed, plan }
}
