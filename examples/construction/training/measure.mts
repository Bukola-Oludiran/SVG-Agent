/** Deterministic synthetic exercise set and independent, surface-based teacher.
 * From the SVG Agent root, run
 * node --import tsx examples/construction/training/measure.mts train ./work/views
 * Repeat with "validation". Only run "test" AFTER trainer writes freeze.json.
 * Raster labels below are strictly for evaluation. SVG export stays vector.
 */
import { mkdirSync, writeFileSync, existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { prepareDrawing, camera } from '../../../src/construction/index'
import { figureItem } from '../../../src/construction/pose'
import { envelope, fitView } from '../../../src/construction/framing'
import {
  candidates,
  viewWeights,
  rankViews,
  baselineView,
  trainedView,
} from '../../../src/construction/staging'
import type { Face } from '../../../src/construction/visibility'
import { createHash } from 'node:crypto'

const [split, root] = process.argv.slice(2) as ['train' | 'validation' | 'test', string]
const seeds = { train: 3112020, validation: 57123, test: 718940 }
if (!Object.hasOwn(seeds, split) || !root) throw Error('Use train|validation|test and an output folder')
const frozen = join(root, 'freeze.json')
if (split === 'test' && !existsSync(frozen)) throw Error('Freeze the policy before measuring the test set')
if (split !== 'test' && existsSync(frozen)) throw Error('Use a new run folder')
mkdirSync(root, { recursive: true })
const save = (key: string, data: unknown) => writeFileSync(join(root, key + '.json'), JSON.stringify(data))
if (split === 'train') save('rules', { weights: viewWeights, seed: baselineView })
let seed = seeds[split]
const jitter = (width: number) => {
  seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
  return Math.round(width * ((2 * seed) / 4294967296 - 1))
}
const mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length
// Presets are gestures in the character's own frame. Right-left changes,
// joint angles and counter-tilt vary independently. Two activities are new at test.
const patterns = {
  run: [[10, 38, 71, -27], [34, -40, 60, -32], [6, -24, 51], [5, 44, 62], 21],
  signal: [[115, 11, 52, 22], [14, -12, 22, -35], [14, 3, 6], [4, -8, 12], 0],
  cross: [[5, 16, 93, -65], [7, 8, 54, -14], [9, 6, 38], [16, -21, 35], 12],
  stride: [[10, -30, 28, 22], [8, 21, 38, -21], [9, 38, 19], [0, -23, 11], 12],
  throw: [[79, 19, 19, 35], [85, -59, 83, 24], [14, 33, 61], [22, -11, 20], 4],
  grasp: [[38, 38, 31, -32], [11, 58, 48, -70], [6, -12, 33], [8, 41, 73], 26],
  dance: [[98, 7, 26, 35], [76, -2, 21, -21], [56, 33, 56], [0, 1, 6], -5],
  guard: [[18, 15, 119, -16], [25, 8, 96, -35], [16, 4, 36], [22, 34, 28], 8],
  leap: [[83, 40, 26, 25], [27, -56, 14, -46], [27, -38, 79], [25, 52, 44], 11],
  carry: [[9, 4, 74, -38], [20, 22, 82, -57], [15, -25, 24], [3, 12, 27], 5],
} as const
function pose(name: keyof typeof patterns, i: number) {
  const [a, b, c, d, fwd] = patterns[name]
  const swap = i % 2 === 1
  const bend = (x: number) => Math.min(145, Math.max(2, x + jitter(16)))
  const arm = ([spread, swing, b, swivel]: readonly [number, number, number, number]) => ({
    spread: spread + jitter(7),
    swing: swing + jitter(12),
    bend: bend(b),
    swivel: swivel + jitter(15),
    pronation: 54 + jitter(44),
  })
  const leg = ([stance, swing, b]: readonly [number, number, number]) => ({
    stance: stance + jitter(6),
    swing: swing + jitter(9),
    bend: bend(b),
    swivel: jitter(13),
    foot: [jitter(13), jitter(22) + Math.max(0, -swing), 0],
  })
  const hipTilt = jitter(9),
    twist = jitter(24)
  return figureItem.parse({
    type: 'figure',
    id: 'actor',
    story: name,
    phase: 'travel',
    garment: 'unitard',
    hipTilt,
    lean: jitter(12),
    twist,
    forward: fwd + jitter(8),
    head: [jitter(36) - twist * 0.6, jitter(10) - fwd * 0.7, jitter(9)],
    ribTilt: -hipTilt + jitter(7),
    leftArm: arm(swap ? b : a),
    rightArm: arm(swap ? a : b),
    leftLeg: leg(swap ? d : c),
    rightLeg: leg(swap ? c : d),
  })
}
const N = 336
const region = (id: string) => {
  const side = id.includes('-right-') ? 1 : 0
  if (id.includes('-hand-')) return side
  if (id.includes('-foot-')) return side + 2
  if (id.includes('-arm-')) return side + 4
  if (id.includes('-leg-')) return side + 6
  if (id.includes('-head-')) return /-(white|iris|pupil)$/.test(id) ? side + 9 : 8
  return 11
}
function measure(faces: Face[]) {
  const all = new Uint32Array(12),
    seen = new Uint32Array(12)
  const nearest = new Uint8Array(N * N).fill(255),
    depth = new Float64Array(N * N),
    cover = new Uint16Array(N * N)
  for (const { tri, id } of faces) {
    const label = region(id),
      bit = 1 << label
    const [a, b, c] = tri
    const ax = ((a.p[0] + 1) * N) / 2 - 0.5,
      ay = ((a.p[1] + 1) * N) / 2 - 0.5,
      bx = ((b.p[0] + 1) * N) / 2 - 0.5,
      by = ((b.p[1] + 1) * N) / 2 - 0.5,
      cx = ((c.p[0] + 1) * N) / 2 - 0.5,
      cy = ((c.p[1] + 1) * N) / 2 - 0.5
    const loX = Math.max(0, Math.ceil(Math.min(ax, bx, cx))),
      loY = Math.max(0, Math.ceil(Math.min(ay, by, cy))),
      hiX = Math.min(N - 1, Math.floor(Math.max(ax, bx, cx))),
      hiY = Math.min(N - 1, Math.floor(Math.max(ay, by, cy)))
    const d = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay)
    for (let y = loY; y <= hiY; y++)
      for (let x = loX; x <= hiX; x++) {
        const u = ((x - ax) * (cy - ay) - (cx - ax) * (y - ay)) / d,
          v = ((bx - ax) * (y - ay) - (x - ax) * (by - ay)) / d
        if (u < 0 || v < 0 || u + v > 1) continue
        const q = (1 - u - v) * a.q + u * b.q + v * c.q,
          ix = y * N + x
        // The pixel loop is clipped to the buffer. Region IDs are 0 through 11.
        if (!(cover[ix]! & bit)) {
          cover[ix] = cover[ix]! | bit
          all[label] = all[label]! + 1
        }
        if (q > depth[ix]!) {
          nearest[ix] = label
          depth[ix] = q
        }
      }
  }
  for (const id of nearest) if (id < 12) seen[id] = seen[id]! + 1
  const r = Array.from(all, (total, i) => seen[i]! / Math.max(1, total))
  const extremities = r.slice(0, 4),
    legsArms = r.slice(4, 8)
  const parts = {
    handsFeet: mean(extremities),
    limbs: mean(legsArms),
    head: r[8]!,
    worst: Math.min(...extremities),
    eyes: mean(r.slice(9, 11)),
  }
  const soft =
    0.36 * parts.handsFeet + 0.2 * parts.limbs + 0.14 * parts.head + 0.16 * parts.worst + 0.14 * parts.eyes
  return { parts, soft }
}
const list = []
for (const name of Object.keys(patterns) as (keyof typeof patterns)[]) {
  if (split !== 'test' && (name === 'leap' || name === 'carry')) continue
  for (let i = 0; i < (split === 'train' ? 6 : split === 'validation' ? 3 : 4); i++) {
    const actor = pose(name, i),
      plan = { items: [actor] },
      cloud = envelope(plan)
    const options = candidates(actor).map((option) => {
      const cam = fitView(camera({ azimuth: option.azimuth, elevation: option.elevation }), cloud)
      const { board } = prepareDrawing({ ...plan, camera: cam })
      return { ...option, ...measure(board.faces) }
    })
    const record = {
      id: split + '-' + name + '-' + i,
      hash: createHash('sha256').update(JSON.stringify(actor)).digest('hex'),
      actor,
      options,
    }
    list.push(record)
    console.log(record.id)
  }
}
save(split, list)
if (split === 'test') {
  const { policy } = JSON.parse(readFileSync(frozen, 'utf8'))
  if (JSON.stringify(policy) !== JSON.stringify(trainedView))
    throw Error('Install the frozen view policy before testing')
  save(
    'engine',
    list.map(({ id, options }) => ({
      id,
      first: rankViews(options, baselineView)[0],
      selected: rankViews(options)[0],
    })),
  )
}
