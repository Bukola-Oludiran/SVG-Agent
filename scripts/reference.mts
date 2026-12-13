import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { importReference } from '../src/characters/reference'
import { learnAction, retargetAction } from '../src/characters/actions'
import { inspectReach, bakeReach, type ReachPose } from '../src/motion/ik'
import { importData } from '../src/project/schema'
import { parseFilm } from '../src/film/core'

const out = resolve(process.argv[2] ?? 'reference-demo')
mkdirSync(out)
function write(name: string, value: unknown) {
  writeFileSync(
    resolve(out, name + '.json'),
    JSON.stringify(value, null, 2) + '\n',
    { flag: 'wx' },
  )
}
const read = (name: string) =>
  readFileSync(new URL('../examples/' + name, import.meta.url), 'utf8')
function rest(name: string) {
  const result = importData(read(name))
  if (!('motion' in result)) throw Error('Expected an SVG')
  return result
}
const pickup = JSON.parse(read('pickup/action.json'))
const roles = { limb: 'arm.right', hand: 'grasp', prop: 'drink' }
const recipe = learnAction(
  pickup,
  JSON.parse(read('repertoire/robot.json')),
  roles,
)
const poses = inspectReach(rest('pickup/cafe.svg'), pickup).poses
const grip = {
  start: pickup.grip.start as number,
  end: pickup.grip.end as number,
}
const settings = { grip, smoothing: 2 }
const reference = {
  version: 1,
  id: 'measured-toast',
  source: {
    method: 'synthetic',
    label:
      'SVG-Agent hand-keyed toast with camera motion, jitter and one dropout',
  },
  facing: 'right',
  ...roles,
  armSpan: 396,
  fps: 24,
  samples: poses.map(({ frame: f, tip }) => {
    const scale = 1 + 0.15 * Math.sin(f / 32)
    const mark = ([x, y]: number[], confidence = 1) => ({
      point: [scale * x! + f, scale * y! - f / 3],
      confidence,
    })
    const error = (f >= 46 && f <= 52) || (f >= 116 && f <= 121) ? 0 : 3
    return {
      time: f / 24,
      armSpan: 396 * scale,
      shoulder: mark([480, 350]),
      wrist:
        f >= 27 && f < 31
          ? mark([10, 10], 0.05)
          : mark(
              [
                tip[0] + error * Math.sin(f * 2),
                tip[1] + error * Math.cos(f * 2),
              ],
              0.95,
            ),
      handle: mark(f >= grip.start && f < grip.end ? tip : pickup.grip.handle),
    }
  }),
}
write('reference', reference)
write('settings', settings)
write('study', {
  version: 1,
  study: 'synthetic-toast',
  independent: false,
  minReviewers: 3,
  cases: ['robot', 'fox'].map((id) => ({
    id,
    reference: 'reference',
    settings: 'settings',
  })),
})
function error(a: ReachPose[], b: ReachPose[]) {
  const sum = a.reduce(
    (n, p, i) =>
      n + (p.tip[0] - b[i]!.tip[0]) ** 2 + (p.tip[1] - b[i]!.tip[1]) ** 2,
    0,
  )
  return +Math.sqrt(sum / a.length).toFixed(3)
}
const comparison = []
for (const id of ['robot', 'fox']) {
  const project = rest(
    id === 'robot' ? 'pickup/cafe.svg' : 'repertoire/fox.svg',
  )
  const profile = JSON.parse(read('repertoire/' + id + '.json'))
  const baseline = retargetAction(project, profile, recipe)
  const truth = inspectReach(project, baseline.action).poses
  const raw = importReference(project, profile, reference, {
    ...settings,
    smoothing: 0,
  })
  const mapped = importReference(project, profile, reference, settings)
  const solved = bakeReach(project, mapped.action)
  const check = retargetAction(project, profile, mapped.recipe)
  if (!check.report.canBake) throw Error('Recipe failed')
  write(id + '.rest.project', project)
  write(id + '.character', profile)
  write(id + '.keyed.action', baseline.action)
  write(id + '.action', mapped.action)
  write(id + '.recipe', mapped.recipe)
  write(id + '.project', solved.project)
  write(id + '.solve', solved.report)
  if (id === 'robot') write('review', mapped.review)
  comparison.push({
    id,
    frames: truth.length,
    rawWristRMSEpx: error(truth, inspectReach(project, raw.action).poses),
    smoothedWristRMSEpx: error(
      truth,
      inspectReach(project, mapped.action).poses,
    ),
    pickupErrorPx: solved.report.pickupError,
    failures: solved.report.failures.length,
  })
  for (const [kind, animation] of [
    ['keyed', baseline],
    ['tracked', solved],
  ] as const) {
    const name = id + '-' + kind
    write(
      name + '.film',
      parseFilm({
        id: name,
        title: name,
        version: 1,
        width: 1280,
        height: 720,
        fps: 24,
        background: '#f4e3c5',
        projects: { main: animation.project },
        shots: [
          {
            id: 'toast',
            project: 'main',
            durationFrames: truth.length,
            camera: [{ frame: 0, x: 640, y: 360, scale: 1 }],
          },
        ],
      }),
    )
  }
}
write('comparison', { source: reference.source, settings, comparison })
console.table(comparison)
