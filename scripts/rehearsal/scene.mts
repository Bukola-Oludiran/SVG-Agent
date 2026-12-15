import { readFileSync } from 'node:fs'
import { inspectSvg } from '../../src/project/artwork'
import { fingerprint } from '../../src/film/continuity/schema'
import { parseFilm } from '../../src/film/core'
import { importTake } from '../../src/film/voice'
import { courier } from '../hybrid/demo.mts'
import { compose } from '../hybrid/compose'
import { spatialExample } from '../spatial/demo.mts'
import { angles, turnArt } from '../turn/art.mts'

export const length = 552
export const beats = [16, 93, 143, 194, 237, 286, 350, 384, 448, 498]
export type Beat = { id: string; frame: number; take: string }
export const initial = beats.map((frame, i) => ({
  id: 'line' + i,
  frame,
  take: 'line' + i,
}))
const audioFile = (file: string) =>
  readFileSync(
    new URL('../../examples/rehearsal/audio/' + file, import.meta.url),
  )
const recordings = JSON.parse(audioFile('takes.json').toString())
export function dialogue(timeline: Beat[]) {
  if (!Array.isArray(timeline) || timeline.length !== initial.length)
    throw Error('Expected ten beats')
  return timeline.map(({ frame, id, take }, i) => {
    const original = initial[i]!
    const data = recordings.find((r: { id: string }) => r.id === take)
    if (!data || original.id !== id || data.speaker !== recordings[i].speaker)
      throw Error('Unknown take or incorrect speaker')
    if (take !== id && !(id === 'line7' && take === 'line10'))
      throw Error('Take not approved for this beat')
    const { source, words, speaker, tokens } = data
    const voice = importTake(
      {
        source,
        words,
        speaker,
        id: take,
        terms:
          'Original synthetic dialogue. ' +
          source +
          '. See examples/rehearsal/BRIEF.md.',
      },
      audioFile(take + '.wav'),
      24,
      { kind: 'kokoro', tokens },
    )
    if (
      !Number.isInteger(frame) ||
      Math.abs(frame - original.frame) > 8 ||
      frame + voice.frames > (timeline[i + 1]?.frame ?? length)
    )
      throw Error('Outside hold or overlaps the next line')
    return { frame, voice }
  })
}

export function setupScene() {
  const { timing, ...setup } = courier()
  const { turn, plan, stage, rig } = setup
  const base = (setup.base = spatialExample(
    turnArt(angles, [19, 83, 136, 221, 278, 334, 376, 434, 485, 539]),
  ).base)
  if (base.asset.kind !== 'svg') throw Error('Expected SVG')
  const { root, byId, serialize } = inspectSvg(base.asset.source)
  for (const [id, el] of byId)
    if (el.parentNode === root && id.startsWith('sol-')) root.removeChild(el)
  base.motion.tracks = base.motion.tracks.filter(
    (t) => !t.target.startsWith('sol-'),
  )
  base.motion.previewDuration = length / 24
  for (const t of base.motion.tracks) {
    if (
      ['box-blink', 'box-awake', 'box-beacon', 'box-sprout'].includes(t.target)
    ) {
      const cycle = t.keys.filter((k) => k.time < 9)
      for (const n of [9, 18])
        for (const k of cycle)
          if (k.time + n < 23) t.keys.push({ ...k, time: k.time + n })
      t.keys = [...new Map(t.keys.map((k) => [k.time, k])).values()]
    }
  }
  base.asset.source = base.source.text = serialize()
  rig.artHash = turn.artHash = fingerprint(base.asset.source)
  for (const a of [rig, stage, plan]) a.actors.splice(1)
  turn.frames = plan.frames = length
  const m = plan.actors[0]!,
    box = plan.props[0]!,
    depth = stage.props[0]!
  const intro = (k: { frame: number }) => k.frame <= 113
  m.root = m.root.filter(intro)
  box.keys = box.keys.filter(intro)
  depth.depth = depth.depth.filter(intro)
  box.owners.splice(1)
  Object.assign(m.hands[0]!.grips[0]!, { end: length, release: 0 })
  const ease = 'sine.inOut' as const
  // Body lean, chin, parcel lift, pitch and depth turn. Holds bracket the short reply.
  for (const [frame, angle, head, x, y, tilt, yaw] of [
    [133, -3, -6, 501, 222, -5, 16],
    [157, -1, -2, 509, 227, 0, 12],
    [179, 4, 6, 495, 220, -4, 11],
    [187, 3, 7, 495, 220, -4, 11],
    [215, 3, 7, 495, 220, -4, 11],
    [227, 7, 10, 497, 213, -6, 16],
    [258, 3, 4, 505, 224, -2, 17],
    [276, 1, 6, 499, 219, -3, 15],
    [301, 0, 4, 505, 232, -1, 10],
    [325, 2, 7, 500, 241, 2, 9],
    [341, 4, 9, 497, 239, 1, 12],
    [353, 6, 4, 497, 223, -4, 15],
    [364, 4, 6, 498, 228, -3, 14],
    [384, 2, 7, 491, 240, 1, 9],
    [410, 1, 9, 487, 252, 4, 6],
    [426, 1, 8, 487, 252, 4, 6],
    [442, 5, 5, 493, 209, -6, 18],
    [457, 4, 7, 493, 215, -5, 16],
    [473, 6, 6, 495, 207, -6, 17],
    [486, 4, 5, 496, 211, -4, 15],
    [502, 0, -2, 511, 203, 1, 7],
    [523, -2, -7, 506, 212, 4, 6],
    [534, 5, 1, 503, 229, -2, 11],
    [551, 7, -3, 514, 210, 0, 17],
  ] as const) {
    m.root.push({ frame, angle, head, point: [370, 299], ease })
    box.keys.push({ frame, point: [x, y], angle: tilt, ease })
    depth.depth.push({ frame, ease, z: 887, yaw })
  }
  stage.camera = stage.camera.slice(0, 2)
  for (const [frame, x, z] of [
    [110, 444, 48],
    [220, 456, 75],
    [350, 460, 92],
    [422, 469, 103],
    [486, 459, 88],
    [551, 448, 36],
  ] as const)
    stage.camera.push({
      ...stage.camera[0]!,
      frame,
      position: [x, 202, z],
      principal: [480, 215],
      focal: 900,
    })
  for (const axis of turn.axes) {
    if (!['head', 'shoulders'].includes(axis.id)) continue
    axis.keys = (
      [
        [0, 45],
        [30, 3],
        [55, 30],
        [77, 54],
        [92, 90],
        [115, 90],
        [134, 33],
        [161, 21],
        [183, 76],
        [214, 76],
        [233, 90],
        [268, 68],
        [294, 84],
        [335, 86],
        [354, 65],
        [375, 78],
        [424, 88],
        [449, 72],
        [476, 88],
        [498, 54],
        [527, 12],
        [551, 50],
      ] as const
    ).map(([frame, yaw]) => ({
      frame,
      yaw: axis.id === 'head' ? yaw : Math.round(34 + yaw * 0.39),
      ease,
    }))
  }
  return { setup, timing }
}

export function makeFilm(timeline: Beat[], socket: [number, number]) {
  const lines = dialogue(timeline)
  const { setup, timing } = setupScene()
  setup.rig.props[0]!.handles[0]!.point = socket
  const audio = timing.audio!
  const original = audio.clips.slice(0, 7)
  audio.clips = []
  audio.cues = audio.cues
    .slice(0, 7)
    .map(({ id, frame }) => ({ id, frame, followAction: false }))
  for (const c of original)
    audio.clips.push({
      ...c,
      gain: c.gain * (c.id === 'aurelia' ? 0.53 : 0.8),
      fadeOut: 6,
      stopAtCut: false,
    })
  for (const frame of [216, 432]) {
    const id = 'music' + frame
    audio.cues.push({ id, frame, followAction: false })
    audio.clips.push({
      ...audio.clips[0]!,
      id,
      cue: id,
      fadeIn: 7,
      fadeOut: 18,
      ...(frame === 432 ? { trimEnd: 120 } : {}),
    })
  }
  for (const { frame, voice } of lines) {
    const { id, hash, wav, terms } = voice
    audio.media.push({ hash, wav })
    audio.sources.push({ id, hash, terms })
    audio.cues.push({ id, frame, followAction: false })
    audio.clips.push({
      id,
      cue: id,
      source: id,
      gain: 0.92,
      pan: voice.speaker === 'Mira' ? -0.16 : 0.12,
      offsetFrames: 0,
      trimStart: 0,
      mute: false,
      fadeIn: 0,
      fadeOut: 0,
      stopAtCut: false,
    })
  }
  audio.sources = audio.sources.filter((s) =>
    audio.clips.some((c) => c.source === s.id),
  )
  audio.media = audio.media.filter((m) =>
    audio.sources.some((s) => s.hash === m.hash),
  )
  for (const e of setup.turn.exposures) {
    const keys = new Map<number, string>([[0, 'rest']])
    if (e.id === 'mira')
      for (const [f, s] of [
        [89, 'gasp'],
        [107, 'rest'],
        [205, 'round'],
        [224, 'rest'],
        [322, 'soft'],
        [421, 'soft'],
        [489, 'smile'],
      ] as const)
        keys.set(f, s)
    for (const { frame, voice } of lines)
      if (e.id === voice.speaker.toLowerCase()) {
        for (const c of voice.cues) keys.set(frame + c.frame, c.shape)
        keys.set(frame + voice.frames, 'rest')
      }
    e.keys = Array.from(keys, ([frame, value]) => ({ frame, value })).sort(
      (a, b) => a.frame - b.frame,
    )
  }
  const { project, report } = compose(setup)
  const shots = [
    [0, 480, 270, 1],
    [86, 456, 218, 1.52],
    [127, 399, 162, 1.88],
    [183, 536, 236, 3.65],
    [218, 437, 190, 1.58],
    [281, 515, 253, 3.25],
    [335, 404, 153, 2.34],
    [373, 512, 264, 3.88],
    [427, 451, 180, 1.65],
    [490, 531, 220, 3.1],
    [527, 480, 270, 1],
  ] as const
  const film = parseFilm({
    ...timing,
    id: 'long-way',
    title: 'Orbital Post · The Long Way',
    projects: { stage: project },
    shots: shots.map(([start, x, y, scale], i) => ({
      id: 'cut' + i,
      project: 'stage',
      motionStartFrame: start,
      durationFrames: (shots[i + 1]?.[0] ?? length) - start,
      camera: [{ frame: 0, x: x * 2, y: y * 2, scale, ease: 'sine.inOut' }],
    })),
  })
  return { film, setup, lines, report }
}
