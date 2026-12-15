import { parseBodyPlan, parseBodyRig } from '../../src/characters/body'
import { parseStage } from '../../src/spatial/schema'
import { bakeTurn } from '../../src/characters/turn'
import {
  bakeActing,
  compareActing,
  type ActingRecipe,
} from '../../src/characters/expressive'
import { emptyMotion, parseProject } from '../../src/motion/core'
import { fingerprint } from '../../src/film/continuity/schema'
import { artwork } from './art.mts'

export const fps = 24,
  frames = 108,
  impact = 44
type Triple = [number, number, number]
type Drawing = [number, number, number, number, Triple, Triple]
type Beat = [
  string,
  number,
  ActingRecipe['poses'][number]['kind'],
  Drawing,
  Drawing?,
  number?,
  ActingRecipe['poses'][number]['spacing']?,
  [number, number]?,
]
const down: Triple = [21, 105, 68],
  loose: Triple = [25, 104, 78]
const ready: Drawing = [378, 309, 3, 5, down, loose]
const stand: Drawing = [380, 310, 2, 2, [36, 98, 61], [23, 106, 88]]
// Both performances use the same contact drawing, sole sockets and rigid
// parcel trajectory. The acting choices affect the free wrist and weight.
const beats: Beat[] = [
  ['start', 0, 'key', ready],
  ['listen', 12, 'key', stand, [387, 312, 9, 4, [43, 96, 60], [19, 100, 88]]],
  [
    'signal',
    20,
    'key',
    [376, 311, -2, -4, [48, 82, 48], loose],
    [368, 307, -7, -11, [64, 42, 22], [32, 92, 68]],
  ],
  [
    'windup',
    28,
    'anticipation',
    [370, 323, -3, -9, [38, 75, 38], [16, 95, 71]],
    [348, 345, -18, -21, [-19, 95, 78], [-21, 95, 115]],
    2,
    'late',
    [-4, 7],
  ],
  [
    'pass',
    38,
    'passing',
    [376, 316, 2, -9, [77, 37, 12], [10, 99, 75]],
    [365, 338, 0, -23, [54, 70, 55], [4, 110, 87]],
    0,
    'late',
  ],
  [
    'whip',
    41,
    'passing',
    [380, 313, 6, -8, [96, 11, 3], [3, 101, 91]],
    [386, 319, 14, -15, [109, 12, 5], [-22, 108, 120]],
    0,
    'early',
  ],
  [
    'reach',
    43,
    'stretch',
    [388, 309, 10, -8, [115, -5, -5], [-4, 106, 90]],
    [397, 310, 16, -10, [126, -14, -10], [-32, 108, 121]],
  ],
  [
    'impact',
    impact,
    'impact',
    [391, 308, 12, -5, [119, -13, -7], [-13, 102, 105]],
  ],
  [
    'absorb',
    50,
    'recovery',
    [379, 326, 5, 10, down, [4, 96, 94]],
    [358, 347, 12, 21, down, [13, 82, 79]],
    1,
    'early',
    [-2, -5],
  ],
  [
    'spring',
    58,
    'passing',
    [378, 311, 1, 5, down, loose],
    [368, 306, -9, -8, down, [39, 97, 63]],
  ],
  [
    'settle',
    68,
    'recovery',
    [378, 314, 2, 9, down, loose],
    [386, 321, 7, 13, down, [20, 100, 78]],
  ],
  [
    'peek',
    78,
    'key',
    [383, 312, 6, 8, down, loose],
    [391, 315, 11, 15, down, [14, 103, 91]],
  ],
  [
    'chirp',
    86,
    'recovery',
    [378, 312, 0, 4, down, loose],
    [368, 310, -6, -6, down, [31, 100, 72]],
  ],
  ['smile', 98, 'key', [381, 312, 3, 6, down, loose]],
  ['end', 107, 'key', [379, 312, 1, 4, down, loose]],
]
const pose = ([x, y, angle]: Triple) => ({
  point: [x, y] as [number, number],
  angle,
})
const root = (v: Drawing) => ({ ...pose([v[0], v[1], v[2]]), head: v[3] })
const cargo = (frame: number, x: number, y: number, angle: number) => ({
  frame,
  point: [x, y],
  angle,
  ease: 'sine.inOut',
})
function flight() {
  const keys = [
    cargo(0, 807, 249, 0),
    cargo(16, 807, 249, 0),
    cargo(20, 807, 255, 5),
  ]
  // A constant horizontal velocity and fixed vertical acceleration over
  // the airborne interval. Last two frames turn the handle into the palm.
  for (let frame = 21; frame <= impact; frame++) {
    const t = (frame - 20) / (impact - 20)
    keys.push({
      ...cargo(
        frame,
        807 - 242 * t,
        255 - 61 * t - 580 * t * (1 - t),
        5 + 17 * Math.sin(2 * Math.PI * t) - 12 * t,
      ),
      ease: frame === impact ? 'sine.inOut' : 'linear',
    })
  }
  return keys.concat([
    cargo(47, 531, 239, -14),
    cargo(51, 506, 260, -6),
    cargo(59, 520, 208, 6),
    cargo(68, 526, 235, -4),
    cargo(78, 518, 228, 1),
    cargo(86, 523, 216, 5),
    cargo(98, 519, 235, -4),
    cargo(107, 520, 230, -2),
  ])
}
export function catchSource() {
  const plan = parseBodyPlan({
    version: 1,
    fps,
    frames,
    tolerance: 0.04,
    actors: [
      {
        id: 'mira',
        root: beats.map(([, frame, , v]) => ({ frame, ...root(v) })),
        feet: [
          { socket: 'near', plant: [335, 470], steps: [] },
          { socket: 'far', plant: [422, 470], steps: [] },
        ],
        hands: ['carry', 'free'].map((socket, i) => ({
          socket,
          free: beats.map(([, frame, , v]) => ({
            frame,
            ...pose(i ? v[5] : v[4]),
          })),
          grips: i
            ? []
            : [
                {
                  prop: 'crate',
                  handle: 'bar',
                  start: impact,
                  end: frames,
                  reach: 14,
                  release: 0,
                },
              ],
        })),
      },
    ],
    props: [
      {
        target: 'crate',
        keys: flight(),
        airborneUntil: impact,
        owners: [{ frame: impact, actor: 'mira', socket: 'carry' }],
      },
    ],
  })
  const { svg, model, layers, tracks, turn } = artwork(plan)
  const artHash = fingerprint(svg)
  const rig = parseBodyRig({
    version: 1,
    artHash,
    actors: [model],
    props: [{ target: 'crate', handles: [{ socket: 'bar', point: [-60, 0] }] }],
  })
  const raw = parseProject({
    version: 1,
    source: { kind: 'svg', text: svg },
    asset: { kind: 'svg', source: svg },
    motion: { ...emptyMotion(), tracks, previewDuration: frames / fps },
  })
  const { project: base } = bakeTurn(raw, {
    version: 1,
    frames,
    fps,
    artHash,
    axes: [
      {
        id: 'head',
        keys: turn.angles.map(([frame, yaw]) => ({ frame, yaw })),
        views: turn.views.map((yaw) => ({ target: 'look-' + yaw, yaw })),
      },
    ],
    exposures: [
      { id: 'mouth', axis: 'head', keys: turn.mouth, drawings: turn.drawings },
    ],
  })
  const cam = (
    frame: number,
    x: number,
    y: number,
    z: number,
    focal = 900,
  ) => ({
    frame,
    position: [x, y, z],
    principal: [480, 250],
    focal,
    near: 2,
    yaw: 0,
    pitch: 0,
    roll: 0,
  })
  const { stage } = parseStage(
    {
      version: 1,
      groundY: 470,
      camera: [
        cam(0, 517, 250, -15),
        cam(20, 517, 250, -15),
        cam(44, 456, 250, 18),
        cam(51, 443, 250, 22),
        cam(78, 427, 205, 168, 973),
        cam(107, 425, 202, 178, 980),
      ],
      layers,
      actors: [
        {
          id: 'mira',
          shadow: 'mira-shadow',
          depth: [{ frame: 0, z: 900 }],
          feet: ['near', 'far'].map((socket, i) => ({
            socket,
            plant: i ? 908 : 892,
            landings: [],
            shadow: 'mira-shadow-' + socket,
          })),
          hands: [
            {
              socket: 'carry',
              turn: 'mira-near-hand-turn',
              back: 'mira-near-hand-back',
              freeZ: [
                { frame: 0, z: -12 },
                { frame: 43, z: -17 },
              ],
            },
            { socket: 'free' },
          ],
        },
      ],
      props: [
        {
          target: 'crate',
          depth: [
            { frame: 0, z: 920, yaw: 0 },
            { frame: 20, z: 920, yaw: 0 },
            { frame: 33, z: 905, yaw: 22 },
            { frame: 44, z: 879, yaw: 5 },
            { frame: 51, z: 872, yaw: 9 },
            { frame: 80, z: 873, yaw: 15 },
            { frame: 107, z: 878, yaw: 3 },
          ],
          handles: [
            {
              socket: 'bar',
              normal: [1, 0, 0],
              approach: [1, 0, 0],
              clearance: 15,
              style: 'wrap',
              occlusion: 'split',
            },
          ],
        },
      ],
    },
    rig,
    plan,
  )
  const recipe: ActingRecipe = {
    version: 1,
    actor: 'mira',
    poses: beats.map(
      ([id, frame, kind, , v, hold = 0, spacing = 'smooth', arc]) => ({
        id,
        frame,
        kind,
        hold,
        spacing,
        arc,
        protected: id === 'smile',
        root: v ? root(v) : undefined,
        hands: v
          ? [
              { socket: 'carry', ...pose(v[4]) },
              { socket: 'free', ...pose(v[5]) },
            ]
          : [],
      }),
    ),
    banks: [
      {
        normal: 'cuff-clean',
        drawings: [
          {
            at: 'whip',
            offset: 0,
            kind: 'smear',
            duration: 2,
            target: 'cuff-streak',
            minStrength: 0.5,
          },
        ],
      },
    ],
  }
  return { base, rig, plan, stage, recipe }
}
export function take(source: ReturnType<typeof catchSource>, edit: unknown) {
  const { base, rig, plan, stage, recipe } = source
  return bakeActing(base, rig, plan, stage, recipe, edit)
}
export const exaggerated = { strength: 1, moves: [{ id: 'windup', frame: 34 }] }
export function pair() {
  const source = catchSource()
  const quiet = take(source, { strength: 0 }),
    bold = take(source, exaggerated)
  const checks = compareActing(quiet.report, bold.report)
  return { source, quiet, bold, checks }
}
