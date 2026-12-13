import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { learnAction, retargetAction } from '../src/characters/actions'
import { parseFilm, exportShot } from '../src/film/core'
import {
  continuityReport,
  holdAction,
  portableFilm,
} from '../src/film/revisions'
import { importData } from '../src/project/schema'
import { ProjectStore } from '../src/project/store'
import { sampleKeys } from '../src/motion/core'

const out = resolve(process.argv[2] ?? 'repertoire-demo')
mkdirSync(out)
const read = (p: string) =>
  readFileSync(new URL('../examples/' + p, import.meta.url), 'utf8')
const json = (p: string) => JSON.parse(read(p))
function write(file: string, data: unknown) {
  writeFileSync(resolve(out, file + '.json'), JSON.stringify(data, null, 2), {
    flag: 'wx',
  })
}
const pickup = learnAction(
  json('pickup/action.json'),
  json('repertoire/robot.json'),
  { limb: 'arm.right', hand: 'grasp', prop: 'drink', face: 'smile' },
)
write('pickup.recipe', pickup)
for (const id of ['robot', 'fox']) {
  const fox = id === 'fox',
    character = json('repertoire/' + id + '.json')
  const rest = importData(read(fox ? 'repertoire/fox.svg' : 'pickup/cafe.svg'))
  if (!('motion' in rest)) throw Error('Expected an SVG')
  for (const name of ['idle', 'wave']) {
    const result = retargetAction(
      rest,
      character,
      json('repertoire/' + name + '.json'),
    )
    write(id + '.' + name + '.action', result.action)
  }
  const keys = (rows: number[][]) =>
    rows.map(([frame, value]) => ({
      time: frame! / 24,
      value: value!,
      ease: 'sine.inOut',
    }))
  const shadow = keys([
    [48, 1],
    [61, 0.22],
    [102, 0.22],
    [116, 1],
  ])
  rest.motion.tracks.push(
    {
      id: 'look',
      target: fox ? 'mask' : 'head',
      property: 'rotation',
      pivot: {
        kind: 'point',
        space: 'document',
        x: fox ? 440 : 420,
        y: fox ? 320 : 318,
      },
      keys: keys([
        [0, 0],
        [16, 5],
        [44, 6],
        [72, -4],
        [96, -4],
        [113, 4],
        [143, 0],
      ]),
    },
    {
      id: 'blink',
      target: fox ? 'peepers' : 'eyes',
      property: 'scaleY',
      keys: keys([
        [0, 1],
        [16, 1],
        [18, 0.1],
        [20, 1],
        [84, 1],
        [86, 0.09],
        [88, 1],
        [125, 1],
        [127, 0.12],
        [129, 1],
      ]),
    },
    {
      id: 'shadow',
      target: fox ? 'shade' : 'shadow',
      property: 'opacity',
      keys: Array.from({ length: 144 }, (_, i) => ({
        time: i / 24,
        value: sampleKeys(shadow, i / 24),
      })),
    },
  )
  const { project, action, performance, report } = retargetAction(
    rest,
    character,
    pickup,
  )
  write(id + '.rest.project', rest)
  write(id + '.action', action)
  write(id + '.solve', report)
  const take = {
    ...performance,
    tracks: [...performance.tracks, 'shadow'],
    gaze: 'cup',
  }
  const film = parseFilm({
    id,
    version: 1,
    title: fox ? 'Moonlight tea' : 'A little toast',
    width: 1280,
    height: 720,
    fps: 24,
    background: fox ? '#253350' : '#f4e3c5',
    projects: { main: project },
    shots: [
      {
        id: 'reach',
        project: 'main',
        performance: take,
        durationFrames: 60,
        camera: [{ frame: 0, x: 640, y: 360, scale: 1 }],
        notes: 'Reach for the handle. Cut on the lift.',
      },
      {
        id: 'toast',
        project: 'main',
        performance: take,
        motionStartFrame: 60,
        durationFrames: 84,
        camera: [
          { frame: 0, x: 630, y: 328, scale: 1.24 },
          { frame: 36, x: 630, y: 328, scale: 1.24, ease: 'sine.inOut' },
          { frame: 83, x: 640, y: 360, scale: 1 },
        ],
        notes:
          'Continue the lift in close-up. Return the drink to the counter.',
      },
    ],
  })
  write(id + '.original.film', film)
  const store = new ProjectStore(resolve(out, id + '-revisions'))
  const { revision } = store.init(JSON.stringify(film))
  const edited = await store.stage({
    revision,
    requestId: 'cuff',
    target: 'cuff',
    fill: fox ? '#fc8660' : '#ef6743',
    backend: process.env.VECTORCRAFT_CLI ? 'vectorcraft' : 'native',
  })
  store.commit(edited.revision)
  const colored = parseFilm(store.export())
  write(id + '.color.film', colored)
  const delayed = holdAction(colored, 'toast', 24, 6)
  write(id + '.film', delayed)
  write(id + '.portable.film', portableFilm(delayed))
  write(id + '.toast.project', exportShot(delayed, 1))
  write(id + '.continuity', continuityReport(delayed))
  console.log({
    id,
    engine: edited.engine,
    frames: report.frames,
    peakError: report.maxError,
  })
}
