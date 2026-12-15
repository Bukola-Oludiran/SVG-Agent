import {
  parseBodyPlan,
  parseBodyRig,
  type BodyRig,
} from '../../src/characters/body'
import {
  bodyKey as key,
  stand,
  step,
  reach,
  release,
} from '../../src/characters/body-actions'
import {
  parseProject,
  emptyMotion,
  type PropertyTrack,
} from '../../src/motion/core'
import { fingerprint } from '../../src/film/continuity/schema'
import type { Point } from '../../src/motion/spaces'
import { actor } from './actors.mts'
import { room, chair, parcel } from './depot.mts'
import { accents, shadows } from './acting.mts'

const fps = 24,
  frames = 216
export function character(
  id: 'mira' | 'sol',
  origin: Point,
  facing: 1 | -1,
  scale: number,
  drawHead: (ink: string) => string = (ink) => ink,
  views: Partial<
    Pick<
      ReturnType<typeof actor>,
      'torso' | 'boot' | 'farBoot' | 'pelvis' | 'forearm'
    >
  > = {},
) {
  const art = { ...actor(id), ...views }
  const model: BodyRig['actors'][number] = {
    id,
    facing,
    scale,
    neck: [0, -101],
    head: id + '-head',
    torso: id + '-torso',
    pelvis: id + '-pelvis',
    limbs: [],
  }
  const layer = (target: string, inner: string, x = 0, y = 0) =>
    `<g id="${target}" data-motion-units="document" transform="translate(${origin[0] + x * scale * facing} ${origin[1] + y * scale}) scale(${scale * facing} ${scale})">${inner}</g>`
  function arm(near: boolean) {
    const prefix = id + (near ? '-near' : '-far'),
      socket = near ? 'carry' : 'free',
      x = near ? -22 : 23
    const upper = prefix + '-arm',
      lower = prefix + '-fore',
      tip = prefix + '-hand'
    const drawings = {
      grip: tip + '-grip',
      open: tip + '-open',
      relax: tip + '-relax',
      release: tip + '-release',
    }
    model.limbs.push({
      kind: 'arm',
      socket,
      base: [x, -91],
      upper,
      lower,
      tip,
      lengths: [60, 58],
      bend: -1,
      offset: [18, 0],
      drawings,
    })
    const glove = (Object.keys(drawings) as Array<keyof typeof drawings>)
      .map(
        (name) =>
          `<g id="${drawings[name]}" opacity="${name === 'relax' ? 1 : 0}">${name === 'relax' && !near ? art.farRelax : art[name]}</g>`,
      )
      .join('')
    return {
      arm:
        layer(upper, near ? art.upperArm : art.farUpperArm, x, -91) +
        layer(lower, near ? art.forearm : art.farForearm, x, -31),
      glove: layer(tip, glove, x, 27),
    }
  }
  function leg(near: boolean) {
    const prefix = id + (near ? '-near' : '-far'),
      socket = near ? 'near' : 'far',
      x = near ? -13 : 13
    const upper = prefix + '-thigh',
      lower = prefix + '-shin',
      tip = prefix + '-boot'
    model.limbs.push({
      kind: 'leg',
      socket,
      base: [x, 0],
      upper,
      lower,
      tip,
      lengths: [79, 76],
      bend: 1,
      offset: [0, 20],
    })
    return (
      layer(upper, near ? art.thigh : art.farThigh, x) +
      layer(lower, near ? art.shin : art.farShin, x, 79) +
      layer(tip, near ? art.boot : art.farBoot, x, 155)
    )
  }
  const far = arm(false),
    near = arm(true)
  const body =
    far.arm +
    far.glove +
    leg(false) +
    layer(model.pelvis, art.pelvis) +
    leg(true) +
    layer(model.torso, art.torso) +
    layer(model.head, drawHead(art.head), 0, -101) +
    near.arm
  return { model, body, glove: near.glove }
}

const pose = (frame: number, x: number, y: number, angle = 0) => ({
  frame,
  point: [x, y] as Point,
  angle,
  ease: 'sine.inOut' as const,
})
export function planExample() {
  const rise = stand({
    start: 14,
    end: 48,
    seat: [200, 340],
    standing: [265, 298],
    scale: 1,
    facing: 1,
  })
  const carry = release(reach('crate', 'left', 0, 0, frames), 153, 18)
  const receive = reach('crate', 'right', 140, 20, frames)
  return parseBodyPlan({
    version: 1,
    frames,
    fps,
    tolerance: 0.05,
    actors: [
      {
        id: 'mira',
        root: [
          key(0, [200, 340], -3, 6),
          key(8, [200, 340], -3, -5),
          ...rise,
          key(55, [265, 302], 3, 2),
          key(65, [287, 296], 5, -2),
          key(76, [307, 302], 4, 1),
          key(86, [331, 296], 4, -3),
          key(96, [357, 301], 3, 1),
          key(105, [371, 297], 1, 0),
          key(113, [370, 301], 2, 4),
          key(119, [367, 298], 0, -2),
          key(134, [373, 299], 9, 5),
          key(140, [374, 300], 10, 7),
          key(153, [374, 300], 10, 7),
          key(161, [373, 301], 7, 3),
          key(172, [367, 298], -2, -5),
          key(180, [368, 299], 1, 6),
          key(189, [367, 300], 3, 8),
          key(200, [365, 297], -3, -5),
          key(215, [367, 299], 0, 0),
        ],
        feet: [
          {
            socket: 'near',
            plant: [245, 466],
            steps: [
              step(55, 76, [332, 466], 22),
              step(97, 113, [346, 466], 12, 6),
            ],
          },
          {
            socket: 'far',
            plant: [291, 466],
            steps: [step(77, 96, [395, 466], 24)],
          },
        ],
        hands: [
          {
            socket: 'carry',
            free: [
              pose(0, 36, 121, 70),
              pose(154, 36, 121, 70),
              pose(168, 46, 103, 52),
              pose(181, 15, 128, 76),
              pose(215, 21, 126, 72),
            ],
            grips: [carry],
          },
          {
            socket: 'free',
            free: [
              pose(0, 26, 116, 75),
              pose(15, 25, 109, 77),
              pose(26, -8, 119, 90),
              pose(44, 33, 120, 74),
              pose(58, -5, 124, 78),
              pose(74, 49, 112, 64),
              pose(94, -12, 124, 95),
              pose(114, 25, 121, 78),
              pose(139, 22, 116, 75),
              pose(175, 37, 119, 69),
              pose(215, 21, 122, 76),
            ],
            grips: [],
          },
        ],
      },
      {
        id: 'sol',
        root: [
          key(0, [665, 332], 0, -4),
          key(30, [665, 331], -2, -6),
          key(54, [664, 333], 2, 1),
          key(94, [666, 332], 1, 4),
          key(115, [664, 332], 1, 0),
          key(122, [668, 333], -4, -4),
          key(137, [658, 334], 9, 4),
          key(148, [657, 334], 10, 1),
          key(157, [656, 336], 10, 6),
          key(175, [668, 331], -4, 0),
          key(184, [665, 334], 5, 12),
          key(192, [669, 332], -4, -7),
          key(207, [665, 333], 0, 3),
          key(215, [665, 333], 0, 3),
        ],
        feet: [
          { socket: 'near', plant: [688, 466], steps: [] },
          { socket: 'far', plant: [641, 466], steps: [] },
        ],
        hands: [
          {
            socket: 'carry',
            free: [
              pose(0, 8, 128, 84),
              pose(38, 22, 125, 74),
              pose(70, 19, 127, 75),
              pose(107, 12, 126, 79),
              pose(121, 29, 117, 67),
              pose(140, 40, 100, 55),
            ],
            grips: [receive],
          },
          {
            socket: 'free',
            free: [
              pose(0, 23, 124, 75),
              pose(106, 28, 123, 79),
              pose(137, 17, 118, 87),
              pose(179, 49, 107, 58),
              pose(215, 24, 125, 80),
            ],
            grips: [],
          },
        ],
      },
    ],
    props: [
      {
        target: 'crate',
        owners: [
          { frame: 0, actor: 'mira', socket: 'carry' },
          { frame: 146, actor: 'sol', socket: 'carry' },
        ],
        keys: [
          pose(0, 345, 267, -5),
          pose(14, 344, 265, -4),
          pose(19, 339, 273, -8),
          pose(26, 374, 249, 0),
          pose(33, 399, 235, 3),
          pose(43, 414, 217, -3),
          pose(48, 414, 228, 0),
          pose(55, 411, 232, 2),
          pose(65, 433, 215, -3),
          pose(76, 455, 232, 2),
          pose(86, 477, 217, -4),
          pose(96, 501, 229, 3),
          pose(105, 509, 216, 0),
          pose(113, 511, 246, 2),
          pose(120, 500, 232, -4),
          pose(134, 526, 277, 0),
          pose(140, 526, 281, 0),
          pose(146, 526, 287, 1),
          pose(153, 526, 284, 0),
          pose(160, 530, 290, 3),
          pose(176, 568, 287, -2),
          pose(185, 561, 298, 1),
          pose(193, 558, 281, -4),
          pose(202, 560, 292, 1),
          pose(215, 560, 289, 0),
        ],
      },
    ],
  })
}

export function example() {
  const mira = character('mira', [200, 298], 1, 1),
    sol = character('sol', [665, 332], -1, 0.8)
  const plan = planExample()
  const svg = `<svg width="960" height="540" viewBox="0 0 960 540" xmlns="http://www.w3.org/2000/svg">${room()}${chair()}${shadows(plan)}${mira.body}${sol.body}<g id="crate" data-motion-units="document" transform="translate(345 267)">${parcel()}</g>${mira.glove}${sol.glove}</svg>`
  const rig = parseBodyRig({
    version: 1,
    artHash: fingerprint(svg),
    actors: [mira.model, sol.model],
    props: [
      {
        target: 'crate',
        handles: [
          { socket: 'left', point: [-60, 0] },
          { socket: 'right', point: [60, 0] },
        ],
      },
    ],
  })
  const tracks: PropertyTrack[] = accents(plan)
  const base = parseProject({
    version: 1,
    source: { kind: 'svg', text: svg },
    asset: { kind: 'svg', source: svg },
    motion: { ...emptyMotion(), previewDuration: frames / fps, tracks },
  })
  return { base, rig, plan }
}
