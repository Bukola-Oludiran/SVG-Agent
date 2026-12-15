import { fileURLToPath } from 'node:url'
import { bakeTurn, parseTurn } from '../../src/characters/turn'
import { fingerprint } from '../../src/film/continuity/schema'
import { bakeStage } from '../../src/spatial/compile'
import { spatialExample } from '../spatial/demo.mts'
import { foley } from '../body/foley.mts'
import { voice } from '../dialogue/demo.mts'
import { shapes, type VoiceTake } from '../../src/film/voice'
import { parseFilm } from '../../src/film/core'
import { turnArt, angles, bodyAngles, shoulderAngles, lips } from './art.mts'
type Beats = [number, number][]
const axis = (
  id: string,
  prefix: string,
  beats: Beats,
  views = bodyAngles,
) => ({
  id,
  keys: beats.map(([frame, yaw]) => ({ frame, yaw })),
  views: views.map((yaw) => ({
    yaw,
    target: prefix + yaw,
    // The far arm stays behind the jacket. Trading its slot with the
    // torso also puts the hips and legs in front of the waist.
    stack: [],
  })),
})
function speech(t: VoiceTake, first: number) {
  return [
    ...t.cues.map((c) => ({ frame: first + c.frame, value: c.shape })),
    { frame: first + t.frames, value: 'rest' },
  ]
}
export function speakingTurn(edit?: unknown) {
  const source = spatialExample(turnArt())
  const { base, rig, plan, stage } = source
  // Keep the rim of the planet away from Mira's eye in profile.
  const planet = stage.layers.find((l) => l.target === 'bay-planet')!
  planet.point[0] += planet.scale * 54
  planet.point[1] -= planet.scale * 16
  const dir = fileURLToPath(
    new URL('../../examples/dialogue/voices/', import.meta.url),
  )
  const mira = voice(dir, 'long'),
    pip = voice(dir, 'reply')
  // Expose the short vowels in "definitely" and "hear" before rounding to frames.
  // The original token timestamps and voice recordings stay intact.
  mira.cues.push(
    { frame: 39, shape: 'open' },
    { frame: 41, shape: 'teeth' },
    { frame: 50, shape: 'open' },
    { frame: 52, shape: 'teeth' },
  )
  mira.cues.sort((a, b) => a.frame - b.frame)
  const line = 84,
    reply = 174
  const audio = foley()
  for (const clip of audio.clips)
    clip.gain *= clip.id.startsWith('sprout') ? 0.12 : 0.66
  for (const [take, frame, pan] of [
    [mira, line, -0.21],
    [pip, reply, 0.07],
  ] as const) {
    const { id, hash, wav, terms } = take
    audio.media.push({ hash, wav })
    audio.sources.push({ id, hash, terms })
    audio.cues.push({ id, frame, shot: 'pass', followAction: false })
    audio.clips.push({
      id,
      cue: id,
      source: id,
      gain: 1.08,
      pan,
      offsetFrames: 0,
      trimStart: 0,
      mute: false,
      fadeIn: 0,
      fadeOut: 0,
      stopAtCut: true,
    })
  }
  const template = parseTurn({
    version: 1,
    artHash: rig.artHash,
    frames: plan.frames,
    fps: plan.fps,
    axes: [
      axis(
        'head',
        'look-',
        [
          [0, 45],
          [10, 45],
          [14, 53],
          [28, 0],
          [58, 0],
          [80, 21],
          [97, 15],
          [106, 24],
          [111, 20],
          [126, 106],
          [129, 104],
          [139, 73],
          [151, 69],
          [166, 58],
          [177, 74],
          [192, 74],
          [206, 51],
          [215, 56],
        ],
        angles,
      ),
      axis(
        'shoulders',
        'coat-',
        [
          [0, 45],
          [18, 45],
          [43, 8],
          [61, 8],
          [80, 23],
          [98, 23],
          [106, 36],
          [129, 78],
          [147, 75],
          [168, 50],
          [215, 48],
        ],
        shoulderAngles,
      ),
      axis('hips', 'belt-', [
        [0, 45],
        [55, 45],
        [75, 15],
        [93, 24],
        [99, 28],
        [113, 65],
        [215, 65],
      ]),
      axis('leftFoot', 'heel-', [
        [0, 60],
        [77, 60],
        [96, 90],
        [215, 90],
      ]),
      axis('rightFoot', 'sole-', [
        [0, 60],
        [55, 60],
        [76, 15],
        [97, 15],
        [113, 75],
        [215, 75],
      ]),
    ],
    exposures: [
      {
        id: 'mira',
        axis: 'head',
        keys: [
          { frame: 0, value: 'smile' },
          { frame: 11, value: 'soft' },
          { frame: 14, value: 'seal' },
          { frame: 40, value: 'rest' },
          { frame: 55, value: 'soft' },
          { frame: 58, value: 'smile' },
          ...speech(mira, line),
          { frame: 147, value: 'soft' },
          { frame: 148, value: 'smile' },
          { frame: 174, value: 'round' },
          { frame: 177, value: 'gasp' },
          { frame: 212, value: 'seal' },
        ],
        drawings: lips.map((value) => ({
          value,
          targets: angles.map((a) => 'look-' + a + '-' + value),
        })),
      },
      {
        id: 'pip',
        keys: [{ frame: 0, value: 'rest' }, ...speech(pip, reply)],
        drawings: shapes.map((value) => ({
          value,
          targets: ['box-lip-' + value],
        })),
      },
    ],
  })
  let turn = edit === undefined ? template : parseTurn(edit)
  // A saved take can revise timings. Use the generic bake command to
  // substitute a different drawing bank or add a channel.
  const bindings = (p: typeof turn) =>
    fingerprint({
      axes: p.axes.map(({ id, views }) => ({ id, views })),
      exposures: p.exposures.map(({ id, axis, drawings }) => ({
        id,
        axis,
        drawings,
      })),
    })
  // Only migrate the two known demo inventories. Preserve timing edits
  // while replacing the old head or shoulder drawings and layer order.
  const previous = new Map([
    [
      '2450e775454e3fb70f0d6d3a63032cb772ca5f55e71636c9f7e12f8d0114c3c6',
      '177c6d12e80d288c50b2fd54ba01fc14893b6d0484058332d252389f26bcf774',
    ],
    [
      '25758220240ea41931c570d106e08f9a151c00d5f59e19d8f8ea132a6b11dea0',
      '4d9e7d6869373c6581cbd29f155c04d95da328a72697497b2ea578f226b15c1a',
    ],
  ])
  if (previous.get(turn.artHash) === bindings(turn)) {
    turn = parseTurn({
      ...turn,
      artHash: template.artHash,
      axes: template.axes.map((a, i) => ({ ...a, keys: turn.axes[i]!.keys })),
      exposures: template.exposures.map((e, i) => ({
        ...e,
        keys: turn.exposures[i]!.keys,
      })),
    })
  }
  if (bindings(turn) !== bindings(template))
    throw Error('The saved turn must use the demo drawings and layers')
  if (turn.fps !== plan.fps || turn.frames !== plan.frames)
    throw Error('Turn must match the body and audio clock')
  const spatial = bakeStage(base, rig, plan, stage)
  const result = bakeTurn(spatial.project, turn)
  // The lens is baked. Reframe the drawing for the line, then track the
  // passenger for its response. These keys remain editable in Film Studio.
  const width = 1920,
    height = 1080
  const cam = (frame: number, x: number, y: number, scale: number) => ({
    frame,
    x: x * 2,
    y: y * 2,
    scale,
    ease: 'sine.inOut',
  })
  const film = parseFilm({
    version: 1,
    id: 'whisper',
    title: 'Orbital Post · Just a Box',
    fps: 24,
    width,
    height,
    background: '#19162d',
    projects: { stage: result.project },
    shots: [
      {
        id: 'pass',
        project: 'stage',
        durationFrames: 216,
        camera: [
          cam(0, 480, 270, 1),
          cam(77, 480, 270, 1),
          cam(105, 424, 229, 1.29),
          cam(123, 407, 214, 1.44),
          cam(146, 467, 244, 1.08),
          cam(157, 480, 270, 1),
          cam(163, 480, 270, 1),
          cam(169, 538, 362, 2.35),
          cam(174, 550, 373, 3.8),
          cam(187, 554, 377, 3.87),
          cam(199, 547, 374, 3.94),
          cam(203, 540, 361, 2.41),
          cam(209, 480, 270, 1),
          cam(215, 480, 270, 1),
        ],
      },
    ],
    audio,
  })
  return {
    ...source,
    spatial,
    ...result,
    turn,
    plan,
    film,
    voices: { mira, pip },
  }
}
