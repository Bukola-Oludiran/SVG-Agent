import { mkdirSync, writeFileSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import assert from 'node:assert/strict'
import { compileExposures, editExposures, exposureBook } from '../src/characters/exposures'
import { compileMotion, emptyMotion, parseProject, type Property } from '../src/motion/core'
import { artwork, poses, near, far, headIds, hairIds } from '../examples/illustration/phase-6/ember'
import { fingerprint } from '../src/film/continuity/schema'

const out = process.argv[2] ?? 'ember-trial'
mkdirSync(out)
const file = (name: string) => join(out, name + '.json')
const save = (name: string, value: unknown) => writeFileSync(file(name), JSON.stringify(value, null, 2))
const read = (name: string) => JSON.parse(readFileSync(file(name), 'utf8'))
const fps = 24,
  frames = 96
const motion = { ...emptyMotion(), previewDuration: frames / fps }
type Key = [number, number]
function track(target: string, property: Property, values: Key[], stepped = false) {
  motion.tracks.push({
    id: target + '-' + property,
    target,
    property,
    steps: 0,
    keys: values.map(([f, value]) => ({ time: f / fps, value, ease: stepped ? 'hold' : 'sine.inOut' })),
  })
}
const angles: Key[] = [
  [0, 0],
  [24, 1],
  [27, 2],
  [30, 3],
  [32, 4],
  [72, 3],
  [75, 2],
  [78, 1],
  [81, 0],
]
const locks: Key[] = [
  [0, 0],
  [26, 1],
  [29, 2],
  [32, 3],
  [34, 4],
  [74, 3],
  [77, 2],
  [80, 1],
  [83, 0],
]
track('skull', 'rotation', [
  [0, 0],
  [12, 1],
  [17, 3],
  [22, -4],
  [34, 6],
  [42, -1],
  [57, -2],
  [66, 0],
  [72, 3],
  [83, -3],
  [92, 0],
])
track('skull', 'x', [
  [0, 0],
  [21, -10],
  [35, 36],
  [44, 20],
  [66, 20],
  [81, -5],
  [92, 0],
])
track('skull', 'y', [
  [0, 0],
  [12, -2],
  [16, -14],
  [22, 0],
  [29, -12],
  [35, 19],
  [42, 1],
  [58, 5],
  [68, 2],
  [77, -12],
  [85, 5],
  [95, 0],
])
track('starlight', 'opacity', [
  [0, 1],
  [24, 0.21],
  [48, 0.87],
  [72, 0.32],
  [96, 1],
])
for (const side of ['near', 'far'] as const) {
  const holder = side + '-orbit'
  track(
    holder,
    'x',
    angles.map(([f, i]) => [f, poses[i]![side] - poses[0]![side]]),
    true,
  )
  track(
    holder,
    'scaleX',
    angles.map(([f, i]) => [f, (side === 'near' ? [1, 1, 0.99, 0.94, 0.86] : [1, 0.77, 0.48, 0.3, 0.3])[i]!]),
    true,
  )
  const looks: Key[] = [
    [0, 0],
    [17, 0],
    [20, 24],
    [25, 20],
    [34, 12],
    [64, 12],
    [69, -9],
    [76, -15],
    [86, 0],
  ]
  for (const pose of (side === 'near' ? near : far).rig.poses) if (pose.pupil) track(pose.pupil, 'x', looks)
}
track(
  'far-orbit',
  'opacity',
  [
    [0, 1],
    [30, 0],
    [75, 1],
  ],
  true,
)
const anchor = (x: number, y: number) => ({ kind: 'point', space: 'document', x, y })
const anchors = { skull: anchor(579, 496), 'near-orbit': anchor(467, 330), 'far-orbit': anchor(699, 330) }
const base = parseProject({
  version: 1,
  source: { kind: 'svg', text: artwork },
  asset: { kind: 'svg', source: artwork, anchors },
  motion,
})
function spans(table: Key[], drawings: string[]) {
  return table.map(([start, i], k) => ({
    start,
    end: table[k + 1]?.[0] ?? frames,
    drawing: i === -1 ? null : drawings[i],
  }))
}
const lids: Key[] = [
  [0, 0],
  [12, 1],
  [14, 2],
  [17, 1],
  [19, 0],
]
const sheet = {
  version: 1,
  fps,
  frames,
  anchors: [
    { id: 'head', target: 'skull', x: 579, y: 496 },
    { id: 'ear', target: 'skull', x: 358, y: 316 },
  ],
  layers: [
    { id: 'head', drawings: headIds, ranges: spans(angles, headIds) },
    ...[near, far].map((s, i) => ({
      id: i ? 'far' : 'near',
      drawings: s.targets,
      eye: s.rig,
      ranges: spans(i ? [...lids, [30, -1], [75, 0]] : lids, s.targets),
    })),
    { id: 'fringe', drawings: [...hairIds, 'hair-flick'], ranges: spans(locks, hairIds) },
    { id: 'accent', drawings: ['ping'], gap: 'blank', ranges: [{ start: 35, end: 37, drawing: 'ping' }] },
  ],
}
const operation = { kind: 'correct', layer: 'fringe', start: 35, end: 38, drawing: 'hair-flick' }
const source = exposureBook(base, sheet)
save('correction', operation)
save('original.exposures', source)
save('ember.exposures', editExposures(source, operation))
const compiled = compileExposures(read('ember.exposures'))
save('ember.project', compiled.project)
const project = parseProject(read('ember.project'))
const clock = compileMotion(project.motion)
const report = Array.from({ length: frames }, (_, frame) => {
  const samples = clock.sample(frame / fps)
  const live = samples.filter((s) => s.property === 'visible' && s.value === 1).map((s) => s.target)
  for (const layer of compiled.book.sheet.layers) {
    const drawing = compiled.rows.get(layer.id)![frame]!.drawing
    assert.deepEqual(
      live.filter((s) => layer.drawings.includes(s)),
      drawing ? [drawing] : [],
    )
  }
  return { frame, live, pose: fingerprint(samples) }
})
assert.deepEqual(
  report.filter((r) => r.live.includes('ping')).map((r) => r.frame),
  [35, 36],
)
assert.deepEqual(
  report
    .filter((r) => r.live.includes('near-open') && !report[r.frame - 1]?.live.includes('near-open'))
    .map((r) => r.frame),
  [0, 19],
)
assert.deepEqual(
  report.filter((r) => r.live.includes('near-closed')).map((r) => r.frame),
  [14, 15, 16],
)
for (const row of report.slice().reverse()) assert.equal(fingerprint(clock.sample(row.frame / fps)), row.pose)
assert.deepEqual(compileExposures(compiled.book).project, project)
save('evidence', {
  version: 1,
  fps,
  frames,
  revision: compiled.revision,
  source: fingerprint(artwork),
  export: fingerprint(project),
  report,
})
writeFileSync(join(out, 'ember.svg'), artwork)
console.log({ frames, revision: compiled.revision })
