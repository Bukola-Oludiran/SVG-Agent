import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { parseFilm } from '../../src/film/core'
import {
  compilePerformance,
  type ActingBeat,
} from '../../src/characters/performance'
import { designs, drawing } from './drawings.mts'

const dir = process.argv[2]
if (!dir) throw Error('Expected a new study directory')
mkdirSync(dir)
const save = (name: string, data: unknown) =>
  writeFileSync(join(dir, name), JSON.stringify(data), { flag: 'wx' })
function beat(
  frame: number,
  pose: ActingBeat['pose'],
  expression: ActingBeat['expression'],
  gaze = 'bell',
  view: ActingBeat['view'] = 'right',
  params: Partial<ActingBeat> = {},
) {
  return { id: 'beat-' + frame, frame, pose, expression, gaze, view, ...params }
}
const opening = [
  beat(0, 'rest', 'neutral', 'trail', 'left'),
  beat(12, 'recovery', 'neutral', 'trail', 'left', {
    transition: 12,
    override: { lift: 0.22 },
  }),
  beat(20, 'attention', 'alert', 'bell', 'right', {
    recognition: true,
    headDelay: 4,
    shoulderDelay: 7,
    transition: 4,
  }),
]
const actions = {
  follow: [
    ...opening,
    beat(38, 'pursuit', 'alert', 'bell', 'right', { x: 0.08, transition: 10 }),
    beat(51, 'hesitation', 'doubt', 'trail', 'front', {
      x: 0.05,
      headDelay: 3,
      shoulderDelay: 6,
      transition: 8,
    }),
    beat(72, 'attention', 'doubt', 'bell', 'right', {
      x: 0.03,
      transition: 5,
      headDelay: 3,
      shoulderDelay: 6,
    }),
    beat(85, 'preparation', 'joy', 'bell', 'right', {
      x: -0.02,
      transition: 9,
    }),
    beat(103, 'pursuit', 'joy', 'bell', 'right', {
      x: 0.36,
      transition: 18,
      override: { lift: 0.8 },
    }),
    beat(123, 'pursuit', 'joy', 'bell', 'right', {
      x: 0.75,
      transition: 20,
      override: { lift: -0.1 },
    }),
    beat(143, 'recovery', 'joy', 'bell', 'right', {
      x: 0.99,
      transition: 20,
      override: { lift: 0.48 },
    }),
  ],
  flee: [
    ...opening,
    beat(35, 'reaction', 'alarm', 'bell', 'right', { x: -0.09, transition: 6 }),
    beat(45, 'hesitation', 'doubt', 'bell', 'right', {
      x: -0.06,
      transition: 8,
    }),
    beat(57, 'reaction', 'alarm', 'bell', 'right', { x: -0.12, transition: 5 }),
    beat(76, 'preparation', 'alarm', 'trail', 'left', {
      headDelay: 3,
      shoulderDelay: 5,
      x: -0.06,
    }),
    beat(100, 'reaction', 'alarm', 'trail', 'left', {
      x: -0.29,
      transition: 21,
      override: { head: 0.23, lift: 0.9, right: -0.22 },
    }),
    beat(118, 'reaction', 'alarm', 'trail', 'left', {
      x: -0.35,
      transition: 18,
      override: { lift: -0.35, head: 0 },
    }),
    beat(143, 'reaction', 'doubt', 'bell', 'front', {
      x: -0.36,
      transition: 14,
      override: { lean: -0.22 },
    }),
  ],
  wave: [
    ...opening,
    beat(36, 'preparation', 'joy'),
    beat(49, 'greeting', 'joy', 'bell', 'right', {
      transition: 11,
      override: { right: -0.72, head: -0.45, lean: -0.17 },
    }),
    ...[61, 73, 85, 97, 109].map((f, i) =>
      beat(f, 'greeting', 'joy', 'bell', 'right', {
        transition: 10,
        override: {
          right: i % 2 ? -0.72 : -0.36,
          lift: i % 2 ? 0.1 : 0.46,
          head: i % 2 ? -0.45 : -0.27,
          lean: -0.17,
        },
      }),
    ),
    beat(124, 'recovery', 'joy', 'bell', 'right', { transition: 12 }),
    beat(143, 'attention', 'joy', 'bell', 'right', { transition: 17 }),
  ],
  wake: [
    beat(0, 'rest', 'neutral', 'low', 'front'),
    beat(16, 'hesitation', 'tired', 'low', 'front', { transition: 16 }),
    beat(33, 'sleep', 'sleepy', 'low', 'front', { transition: 17 }),
    beat(51, 'sleep', 'sleepy', 'low', 'front', {
      transition: 18,
      override: { lift: -0.37, head: 0.56 },
    }),
    beat(72, 'sleep', 'sleepy', 'low', 'front', {
      transition: 21,
      override: { lift: -0.9, head: 0.92 },
    }),
    beat(80, 'reaction', 'alarm', 'bell', 'right', {
      headDelay: 2,
      shoulderDelay: 3,
      recognition: true,
      transition: 4,
    }),
    beat(94, 'preparation', 'alert', 'bell', 'right', { transition: 10 }),
    beat(109, 'attention', 'doubt', 'trail', 'left', {
      headDelay: 3,
      transition: 9,
    }),
    beat(122, 'attention', 'alert', 'bell', 'right', {
      headDelay: 4,
      transition: 6,
    }),
    beat(143, 'recovery', 'doubt', 'bell', 'right', { transition: 17 }),
  ],
}
const cases = []
for (const kind of designs) {
  const { profile, svg } = drawing(kind)
  for (const [action, beats] of Object.entries(actions)) {
    const name = kind + '-' + action
    const strike = action === 'wake' ? 78 : 18
    function track(target: string, property: string, keys: number[][]) {
      return {
        id: target + '-' + property,
        target,
        property,
        keys: keys.map(([f, value]) => ({
          time: f! / 24,
          value,
          ease: 'sine.inOut',
        })),
        ...(property === 'rotation'
          ? { pivot: { kind: 'point', space: 'document', x: 607, y: 145 } }
          : {}),
      }
    }
    const tracks = [
      track('chime', 'rotation', [
        [0, 0],
        [strike - 6, 0],
        [strike, -28],
        [strike + 7, 31],
        [strike + 14, -20],
        [strike + 21, 11],
        [strike + 28, -6],
        [strike + 39, 0],
      ]),
      track('ring', 'opacity', [
        [0, 0],
        [strike - 1, 0],
        [strike + 1, 1],
        [strike + 6, 0.2],
        [strike + 10, 1],
        [strike + 20, 0],
      ]),
      track('bell', 'y', [
        [0, -8],
        [strike, 4],
        [strike + 20, 17],
        [strike + 38, -5],
        [126, 25],
        [143, 18],
      ]),
      track(
        'bell',
        'x',
        action === 'follow'
          ? [
              [0, 0],
              [65, 0],
              [103, 140],
              [143, 243],
            ]
          : action === 'flee'
            ? [
                [0, 0],
                [36, -70],
                [49, -45],
                [78, -110],
                [143, -172],
              ]
            : [
                [0, 0],
                [143, 18],
              ],
      ),
    ]
    const scene = {
      version: 1,
      source: { kind: 'svg', text: svg },
      asset: { kind: 'svg', source: svg },
      motion: { version: 1, tracks, previewDuration: 6 },
    }
    const shots = ['opening', 'wide'].map((id, i) => ({
      id,
      project: 'scene',
      durationFrames: i ? 80 : 64,
      motionStartFrame: i ? 64 : 0,
      camera: [
        { frame: 0, x: i ? 480 : 440, y: i ? 270 : 274, scale: i ? 1 : 1.1 },
      ],
    }))
    const base = parseFilm({
      version: 1,
      id: name,
      title: 'Lantern Vale',
      width: 960,
      height: 540,
      fps: 24,
      background: '#241b40',
      shots,
      projects: { scene },
    })
    const sheet = {
      version: 1,
      compiler: 3,
      profile,
      filmId: name,
      beats,
      targets: [
        { id: 'bell', x: 1, y: 0.52 },
        { id: 'trail', x: -1, y: -0.18 },
        { id: 'low', x: 0.13, y: -1 },
      ],
      shots: shots.map((s) => s.id),
      blinks:
        action === 'wake'
          ? [80, 101, 134]
          : [
              8,
              20,
              43,
              action === 'wave'
                ? { frame: 91, eye: 'right', holdFrames: 4, openFrames: 5 }
                : 91,
              132,
            ],
    }
    const blocked = compilePerformance(base, { ...sheet, blocking: true })
    const take = compilePerformance(base, sheet)
    save(name + '.base.json', base)
    save(name + '.blocking.json', blocked.film)
    save(name + '.film.json', take.film)
    save(name + '.sheet.json', take.sheet)
    save(name + '.input.json', sheet)
    save(name + '.motion.json', take.film.projects.scene!.motion)
    cases.push({ name, kind, action, ...take.impact })
  }
}
save('cases.json', cases)
console.log(cases.length, 'silent takes')
