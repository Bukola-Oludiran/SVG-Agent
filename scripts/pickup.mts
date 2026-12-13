// Reference performance for contact, color revisions and frame-seek regression tests.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { parseFilm } from '../src/film/core'
import { importData } from '../src/project/schema'
import { bakeReach } from '../src/motion/ik'
import { ProjectStore } from '../src/project/store'

const dir = resolve(process.argv[2] ?? 'pickup-demo')
mkdirSync(dir)
const write = (name: string, data: unknown) =>
  writeFileSync(resolve(dir, name), JSON.stringify(data, null, 2))
const root = new URL('../examples/pickup/', import.meta.url)
const source = importData(readFileSync(new URL('cafe.svg', root), 'utf8'))
if (!('motion' in source)) throw Error('Expected Studio artwork')
const action = JSON.parse(readFileSync(new URL('action.json', root), 'utf8'))
source.motion.tracks.push(
  {
    id: 'nod',
    target: 'head',
    property: 'rotation',
    pivot: { kind: 'point', x: 420, y: 318, space: 'document' },
    keys: [
      [0, 0],
      [16, 6],
      [44, 6],
      [72, -4],
      [96, -4],
      [113, 5],
      [143, 0],
    ].map(([frame, v]) => ({
      time: frame! / 24,
      value: v!,
      ease: 'sine.inOut',
    })),
  },
  {
    id: 'blink',
    target: 'eyes',
    property: 'scaleY',
    keys: [
      [0, 1],
      [16, 1],
      [18, 0.1],
      [20, 1],
      [84, 1],
      [86, 0.08],
      [88, 1],
      [125, 1],
      [127, 0.1],
      [129, 1],
    ].map(([frame, v]) => ({ time: frame! / 24, value: v! })),
  },
  {
    id: 'light',
    target: 'shadow',
    property: 'opacity',
    keys: [
      { time: 2, value: 1 },
      { time: 2.55, value: 0.22 },
      { time: 4.25, value: 0.22 },
      { time: 4.85, value: 1 },
    ],
  },
)
write('rest.project.json', source)
const { project, report } = bakeReach(source, action)
write('motion.json', project.motion)
write('action.project.json', project)
write('contact.json', report)
const film = parseFilm({
  version: 1,
  id: 'cafe',
  title: 'A little toast',
  width: 1280,
  height: 720,
  fps: 24,
  background: '#f4e3c5',
  projects: { main: project },
  shots: [
    {
      id: 'reach',
      project: 'main',
      durationFrames: 60,
      camera: [{ frame: 0, x: 640, y: 360, scale: 1 }],
      notes:
        'Wide. Look at the mug and grasp it. Cut on the upward movement at frame 60.',
    },
    {
      id: 'toast',
      project: 'main',
      motionStartFrame: 60,
      durationFrames: 84,
      camera: [
        { frame: 0, x: 637, y: 330, scale: 1.33 },
        { frame: 36, x: 637, y: 330, scale: 1.33, ease: 'sine.inOut' },
        { frame: 83, x: 640, y: 360, scale: 1 },
      ],
      notes:
        'Closer. Continue the lift, pause for a toast, then return the mug and release it.',
    },
  ],
})
write('before.film.json', film)
const store = new ProjectStore(resolve(dir, 'revisions'))
const initial = store.init(JSON.stringify(film))
const staged = await store.stage({
  revision: initial.revision,
  requestId: 'cuff-color',
  backend: process.env.VECTORCRAFT_CLI ? 'vectorcraft' : 'native',
  target: 'cuff',
  fill: '#f66c47',
})
store.commit(staged.revision)
write('after.film.json', store.export())
if (staged.engine !== 'native')
  writeFileSync(resolve(dir, 'cafe.vectorcraft'), store.master())
console.log({ engine: staged.engine, ...report })
