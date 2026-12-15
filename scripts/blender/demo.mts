import { readFileSync } from 'node:fs'
import {
  compileMotion,
  emptyMotion,
  parseProject,
  type PropertyTrack,
  type StudioProject,
} from '../../src/motion/core'
import {
  bakeProjectedReach,
  inspectProjection,
  intrinsics,
  type ProjectionBinding,
} from '../../src/spatial/blender'
import { actionSchema } from '../../src/motion/ik'
import { parseFilm } from '../../src/film/core'
import { mediaHash, type FilmAudio } from '../../src/film/audio'
import { wav } from '../body/foley.mts'
import { art } from './art.mts'

function sound() {
  const audio: FilmAudio = {
    version: 1,
    sampleRate: 48000,
    media: [],
    sources: [],
    clips: [],
    cues: [],
  }
  const tone = (t: number, hz: number, d = 5) =>
    t < 0
      ? 0
      : Math.min(1, 500 * t) * Math.exp(-d * t) * Math.sin(t * hz * Math.PI * 2)
  const cue = (
    id: string,
    frame: number,
    length: number,
    fn: Parameters<typeof wav>[1],
  ) => {
    const data = wav(length, fn, 524 + frame),
      hash = mediaHash(data)
    audio.sources.push({
      id,
      hash,
      terms:
        'Original synthesized notes and cafe sounds. See scripts/blender/demo.mts.',
    })
    audio.media.push({ hash, wav: data.toString('base64') })
    audio.cues.push({ id, shot: 'lift', frame, followAction: false })
    audio.clips.push({
      id,
      source: id,
      cue: id,
      gain: 1,
      pan: id === 'servo' ? -0.2 : 0.18,
      offsetFrames: 0,
      trimStart: 0,
      fadeIn: 0,
      fadeOut: 0,
      mute: false,
      stopAtCut: true,
    })
  }
  cue('dawn', 0, 3, (t, _, air) => {
    const chord = (at: number, f: number[]) =>
      f.reduce(
        (s, h) =>
          s + 0.049 * tone(t - at, h, 1.8) + 0.01 * tone(t - at, h * 2, 5),
        0,
      )
    return (
      (chord(0, [146.83, 220, 277.18, 329.63]) +
        chord(1.3, [196, 246.94, 293.66, 440]) +
        chord(2.15, [110, 220, 293.66, 369.99]) +
        0.06 * air) *
      Math.min(1, (3 - t) * 4)
    )
  })
  cue(
    'servo',
    1,
    2.84,
    (t, _, a) =>
      Math.sin((2 * Math.PI * t) / 2.84) ** 2 *
      (0.024 * tone(t, 181 + 12 * t, 0.1) + 0.04 * a),
  )
  cue(
    'smile',
    29,
    0.74,
    (t) =>
      0.13 * tone(t, 659.25, 10) +
      0.15 * tone(t - 0.12, 880, 8) +
      0.05 * tone(t - 0.12, 1760, 13),
  )
  cue(
    'china',
    67,
    5 / 24,
    (t, n, a) =>
      (0.31 * tone(t, 157, 31) +
        0.14 * tone(t, 1432, 22) +
        0.09 * tone(t, 2283, 26) +
        (0.15 * n + 0.2 * a) * Math.exp(-62 * t)) *
      Math.min(1, (5 / 24 - t) * 60),
  )
  return audio
}
export function filmFor(project: StudioProject) {
  return parseFilm({
    version: 1,
    id: 'first-light',
    title: 'First Light',
    width: 1280,
    height: 720,
    fps: 24,
    background: '#153940',
    projects: { cafe: project },
    shots: [
      {
        id: 'lift',
        project: 'cafe',
        durationFrames: 72,
        camera: [{ frame: 0, x: 640, y: 360, scale: 1 }],
        notes:
          'One continuous lift. The barista watches the cup, smiles at the steam and lowers it behind the hanging sign. The projected anchors move while the shoulder stays fixed. End with the cup on the counter.',
      },
    ],
    audio: sound(),
  })
}
export function study(raw: unknown) {
  const p = inspectProjection(raw),
    { meta, rows, points } = p.cache
  if (
    meta.width !== 1280 ||
    meta.height !== 720 ||
    meta.start !== 1 ||
    meta.frames !== 72 ||
    meta.fps !== 24 ||
    meta.units.system !== 'METRIC' ||
    meta.units.metersPerUnit !== 1 ||
    meta.camera !== 'Orbit' ||
    rows.some((r) => r.lens.mm !== 50)
  )
    throw Error(
      'Expected the First Light camera. Use blender bake for custom scenes.',
    )
  const template = actionSchema.parse(
    JSON.parse(
      readFileSync(
        new URL('../../examples/pickup/action.json', import.meta.url),
        'utf8',
      ),
    ),
  )
  const { keys: _keys, ...action } = template
  const binding: ProjectionBinding = {
    expected: p.expected,
    point: 'handle',
    action: {
      ...action,
      tolerance: 0.01,
      grip: { ...action.grip!, start: 0, end: 72 },
    },
  }
  const svg = art()
  const base = parseProject({
    version: 1,
    source: { kind: 'svg', text: svg },
    asset: { kind: 'svg', source: svg },
    motion: { ...emptyMotion(), previewDuration: 3 },
  })
  const reach = bakeProjectedReach(base, p.cache, binding)
  const clock = compileMotion(reach.project.motion)
  const arm = rows.map((_, i) =>
    clock
      .sample(i / 24)
      .filter((s) => s.property === 'rotation')
      .reduce((sum, s) => sum + s.value, 0),
  )
  function socket(id: string) {
    const j = points.findIndex((p) => p.id === id)
    if (j < 0) throw Error('Missing study point ' + id)
    return rows.map((r) => r.samples[j]!)
  }
  const handle = socket('handle'),
    rim = socket('rim'),
    sign = socket('sign'),
    window = socket('window'),
    lamp = socket('lamp')
  const tracks: PropertyTrack[] = []
  const add = (
    target: string,
    property: PropertyTrack['property'],
    fn: (i: number) => number,
    pivot?: [number, number],
  ) => {
    tracks.push({
      id: 'study:' + target + ':' + property,
      target,
      property,
      steps: 0,
      ...(pivot
        ? {
            pivot: {
              kind: 'point' as const,
              x: pivot[0],
              y: pivot[1],
              space: 'document' as const,
            },
          }
        : {}),
      keys: rows.map((_, i) => ({ time: i / 24, value: fn(i), ease: 'hold' })),
    })
  }
  const move = (
    name: string,
    x: (i: number) => number,
    y: (i: number) => number,
  ) => {
    add(name, 'x', x)
    add(name, 'y', (i) => -y(i))
  }
  const lift = (i: number) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / 71)
  add('hand', 'rotation', (i) => -arm[i]!, [876, 350])
  // Project both ends of the cup. Scaling around the handle keeps the
  // near fingers registered as the far rim rotates away from the lens.
  add(
    'mug',
    'scaleX',
    (i) => (rim[i]!.point[0] - handle[i]!.point[0]) / 100,
    [843, 478],
  )
  add(
    'mug',
    'scaleY',
    (i) => (handle[i]!.point[1] - rim[i]!.point[1]) / 57,
    [843, 478],
  )
  move(
    'shade',
    (i) => rim[i]!.point[0] - 943,
    () => 0,
  )
  add('shade', 'opacity', (i) => 1 - 0.77 * lift(i))
  add('shade', 'scaleX', (i) => 1 - 0.26 * lift(i), [943, 560])
  move(
    'vista',
    (i) => window[i]!.point[0] - 640,
    (i) => window[i]!.point[1] - 360,
  )
  move(
    'pendant',
    (i) => lamp[i]!.point[0],
    (i) => lamp[i]!.point[1],
  )
  move(
    'medallion',
    (i) => sign[i]!.point[0],
    (i) => sign[i]!.point[1],
  )
  for (const axis of ['scaleX', 'scaleY'] as const)
    add(
      'medallion',
      axis,
      (i) =>
        (intrinsics(meta, rows[i]!.lens).focal * 0.155) / sign[i]!.depth / 44,
      [0, 0],
    )
  add(
    'head',
    'rotation',
    (i) => 5 - 11 * lift(i) + 2 * Math.sin(i * 0.19),
    [419, 323],
  )
  move(
    'eyes',
    (i) => 12 - 5 * lift(i),
    (i) => 9 - 14 * lift(i),
  )
  const lid = (i: number) =>
    i === 25 || i === 38 || i === 59 || i === 62
      ? 'lid'
      : (i > 25 && i < 38) || (i > 59 && i < 62)
        ? 'happy'
        : 'eyes'
  for (const name of ['eyes', 'lid', 'happy'])
    add(name, 'visible', (i) => Number(lid(i) === name))
  for (let j = 0; j < 3; j++) {
    const phase = (i: number) => ((i + j * 9) % 29) / 29
    move(
      'steam-' + j,
      (i) => rim[i]!.point[0] + (j - 1) * 31 + Math.sin(0.24 * i + j) * 10,
      (i) => rim[i]!.point[1] - 8 - phase(i) * 55,
    )
    add(
      'steam-' + j,
      'opacity',
      (i) => 0.78 * Math.sin(phase(i) * Math.PI) ** 2,
    )
  }
  const project = parseProject({
    ...reach.project,
    motion: {
      ...reach.project.motion,
      tracks: [...reach.project.motion.tracks, ...tracks],
    },
  })
  compileMotion(project.motion)
  return {
    cache: p.cache,
    binding,
    base,
    reach,
    project,
    film: filmFor(project),
  }
}
