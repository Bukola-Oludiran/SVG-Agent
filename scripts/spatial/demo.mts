import { parseBodyRig } from '../../src/characters/body'
import { parseStage } from '../../src/spatial/schema'
import {
  emptyMotion,
  parseProject,
  type PropertyTrack,
} from '../../src/motion/core'
import { fingerprint } from '../../src/film/continuity/schema'
import { character, planExample } from '../body/demo.mts'
import { accents, shadows } from '../body/acting.mts'
import { parcel, stationArt } from '../body/depot.mts'
import { handArt } from './hands.mts'
import { turnHead } from './turn.mts'
import { depot } from './depot.mts'

const parts = ['relax', 'open', 'turn', 'grip', 'release'] as const
export function bank(actor: 'mira' | 'sol', scale: number) {
  const tip = actor + '-near-hand'
  const art = parts.map((pose) => ({ pose, ...handArt(actor, pose) }))
  const half = (back: boolean) => {
    const suffix = back ? '-back' : ''
    const drawings = art
      .map(
        (a) =>
          `<g id="${tip}-${a.pose}${suffix}" opacity="${a.pose === 'relax' ? 1 : 0}">${back ? a.behind : a.front}</g>`,
      )
      .join('')
    return `<g id="${tip}${suffix}" data-motion-units="document" transform="scale(${scale} ${Math.abs(scale)})">${drawings}</g>`
  }
  return half(true) + half(false)
}
function casing(i: number) {
  const { layer, rect, line } = stationArt
  return layer(
    rect(-51, -34, 102, 68, i === 4 ? '#382857' : '#434578', 10, 3) +
      rect(-45, -29, 90, 57, i % 2 ? '#ee743d' : '#f99847', 7, 1.5) +
      line('-48 -16,-48 15', '#5983ab', 2) +
      line('48 -16,48 15', '#5983ab', 2),
  )
}
function camera(
  frame: number,
  x: number,
  y: number,
  z: number,
  focal = 900,
  cy = 222,
) {
  return {
    frame,
    position: [x, y, z],
    principal: [483, cy],
    focal,
    near: 2,
    yaw: 0,
    pitch: 0,
    roll: 0,
  }
}
const at = (frame: number, z: number, yaw = 0) => ({ frame, z, yaw })
const depth = (frame: number, z: number) => ({ frame, z })

export function spatialExample(turn?: {
  head: string
  body: Parameters<typeof character>[5]
  speech: string
  tracks: PropertyTrack[]
}) {
  const plan = planExample()
  // The hips settle before each landing. Each ankle must reach the
  // ground while the trailing boot still carries the character.
  for (const k of plan.actors[0]!.root) {
    if (k.frame >= 55 && k.frame <= 96) k.point[1] += k.frame === 76 ? 6 : 4
  }
  plan.actors[0]!.feet[0]!.steps[0]!.lift = 30
  plan.actors[0]!.feet[1]!.steps[0]!.lift = 29
  // Change drawings during each fully closed blink to preserve the eye mask.
  const mira = character(
      'mira',
      [200, 298],
      1,
      1,
      (ink) =>
        turn?.head ??
        `<g id="turned" opacity="0">${turnHead()}</g><g id="three-quarter">${ink}</g>`,
      turn?.body,
    ),
    sol = character('sol', [665, 332], -1, 0.8)
  const layers = depot()
  layers.find((l) => l.kind === 'chair')!.point[2] = 1060
  const set = layers.map((l) => l.svg).join('')
  const sections = [1, 2, 3, 4].map((i) => ({
    target: 'case-' + i,
    offset: 6 * i,
  }))
  const box =
    sections
      .map(
        (s, i) =>
          `<g id="${s.target}" data-motion-units="document">${casing(i + 1)}</g>`,
      )
      .join('') +
    `<g id="crate" data-motion-units="document">${parcel(turn?.speech)}</g>`
  const shadow = shadows(plan, 0)
  const svg = `<svg width="960" height="540" viewBox="0 0 960 540" xmlns="http://www.w3.org/2000/svg">${set}${shadow}${mira.body}${sol.body}${box}${bank('mira', 1)}${bank('sol', -0.8)}</svg>`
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
  const tracks: PropertyTrack[] = accents(plan).filter(
    (t) => !t.target.includes('-shadow'),
  )
  // Keep the shuttle clear of Mira's face as she turns.
  const shuttle = tracks.find(
    (t) => t.target === 'set-shuttle' && t.property === 'x',
  )!
  shuttle.keys[0]!.value = 103
  shuttle.keys[1]!.value = 414
  // Leave air above Sol's hat during the close-up.
  const climb = tracks.find(
    (t) => t.target === 'set-shuttle' && t.property === 'y',
  )!
  climb.keys[1]!.value = 98
  if (turn) {
    for (let i = tracks.length - 1; i >= 0; i--)
      if (tracks[i]!.target.startsWith('mira-face-')) tracks.splice(i, 1)
    tracks.push(...turn.tracks)
  } else {
    for (const t of [...tracks])
      if (t.target.startsWith('mira-face-'))
        tracks.push({ ...t, id: 'turn-' + t.id, target: 'turn-' + t.target })
    for (const target of ['turned', 'three-quarter']) {
      const on = Number(target === 'turned')
      tracks.push({
        id: 'view-' + target,
        target,
        property: 'visible',
        steps: 0,
        keys: [0, 21, 102].map((frame, i) => ({
          time: frame / plan.fps,
          value: i === 1 ? on : 1 - on,
          ease: 'hold',
        })),
      })
    }
  }
  const base = parseProject({
    version: 1,
    source: { kind: 'svg', text: svg },
    asset: { kind: 'svg', source: svg },
    motion: {
      ...emptyMotion(),
      previewDuration: plan.frames / plan.fps,
      tracks,
    },
  })
  const cast = (
    id: string,
    depth: { frame: number; z: number }[],
    near: number[],
    far: number[],
  ) => ({
    id,
    depth,
    shadow: id + '-shadow',
    feet: [near, far].map(([plant, ...landings], i) => {
      const socket = i ? 'far' : 'near'
      return { socket, plant, landings, shadow: id + '-shadow-' + socket }
    }),
    hands: [
      {
        socket: 'carry',
        turn: id + '-near-hand-turn',
        back: id + '-near-hand-back',
      },
      { socket: 'free' },
    ],
  })
  const handle = (socket: string, side: number) => ({
    socket,
    normal: [side, 0, 0],
    approach: [side * 0.96, 0.28, 0],
    clearance: 18,
    occlusion: 'split',
    style: 'wrap',
  })
  const { stage } = parseStage(
    {
      version: 1,
      groundY: 466,
      camera: [
        camera(0, 445, 209, -30),
        camera(18, 445, 209, -30),
        camera(55, 463, 203, -12),
        camera(113, 514, 196, 39),
        camera(153, 527, 181, 211, 930, 229),
        camera(183, 515, 181, 211, 930, 229),
        camera(215, 506, 181, 218, 935, 229),
      ],
      layers: layers.map(({ svg: _, ...l }) => l),
      actors: [
        cast(
          'mira',
          [
            depth(0, 1050),
            depth(55, 1050),
            depth(65, 1032),
            depth(76, 996),
            depth(86, 955),
            depth(96, 925),
            depth(113, 900),
          ],
          [1038, 946, 888],
          [1058, 912],
        ),
        cast('sol', [depth(0, 914)], [902], [926]),
      ],
      props: [
        {
          target: 'crate',
          handles: [handle('left', 1), handle('right', -1)],
          sections,
          depth: [
            at(0, 1012, 24),
            at(18, 1016, 18),
            at(42, 1006, 33),
            at(55, 1002, 32),
            at(65, 986, 26),
            at(76, 951, 32),
            at(86, 915, 26),
            at(96, 889, 21),
            at(113, 877, 12),
            at(120, 870, 10),
            at(135, 883, -5),
            at(146, 886, -9),
            at(153, 883, -7),
            at(160, 880, -10),
            at(174, 880, -19),
            at(188, 873, -22),
            at(202, 885, -15),
            at(215, 881, -17),
          ],
        },
      ],
    },
    rig,
    plan,
  )
  return { base, rig, plan, stage }
}
