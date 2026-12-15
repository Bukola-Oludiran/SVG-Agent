import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import assert from 'node:assert/strict'
import { relay } from '../examples/illustration/phase-6/relay'
import { inspectDrawings, bakeDrawings, reviseDrawing } from '../src/characters/drawing-interval'
import { compileMotion } from '../src/motion/core'
import { fingerprint } from '../src/film/continuity/schema'

const out = process.argv[2] ?? 'drawing-trial'
mkdirSync(out)
function save(name: string, data: unknown) {
  const file = join(out, name + '.json')
  writeFileSync(file, JSON.stringify(data, null, 2))
  return JSON.parse(readFileSync(file, 'utf8'))
}
const bad = structuredClone(relay)
bad.parts.find((p) => p.id === 'face')!.keys.find((k) => k.frame === 34)!.swap = false
const blocked = inspectDrawings(save('incompatible', bad))
assert.equal(blocked.issues[0]?.code, 'drawing-required')
assert.throws(() => bakeDrawings(blocked))
const original = reviseDrawing(blocked, blocked.revision, { op: 'swap', part: 'face', frame: 34 })
assert.equal(original.revision, fingerprint(relay))
const alternate = reviseDrawing(original, original.revision, { op: 'retime', name: 'pass', frame: 29 })
const renamed = structuredClone(original.plan)
renamed.parts.find((p) => p.id === 'face')!.keys[0]!.nodes[0]!.id = 'templeStart'
const uncertain = inspectDrawings(save('match', renamed))
assert.equal(uncertain.issues[0]?.code, 'confirm')
const blocking = structuredClone(original.plan)
for (const p of blocking.parts) for (const k of p.keys) k.swap = true
const proof = []
for (const [name, review] of [
  ['blocking', inspectDrawings(blocking)],
  ['A', original],
  ['B', alternate],
] as const) {
  const restored = inspectDrawings(save(name + '.drawings', review.plan))
  assert.equal(restored.revision, review.revision)
  const { project, book, rows } = bakeDrawings(restored)
  save(name + '.exposures', book)
  const clock = compileMotion(save(name + '.project', project).motion)
  for (const p of restored.plan.parts)
    for (const k of p.keys) {
      const s = restored.poses.get(p.id)![k.frame]!
      assert.deepEqual(s.nodes, k.nodes)
      assert.equal(s.width, k.width)
      assert.equal(s.angle, k.angle)
    }
  const samples = Array.from({ length: 72 }, (_, frame) => {
    const live = clock.sample(frame / 24)
    const lids =
      frame < 10
        ? 'open'
        : frame < 12
          ? 'half'
          : frame < 15
            ? 'closed'
            : frame < 17
              ? 'half'
              : frame < 19
                ? 'open'
                : 'look'
    for (const side of ['near', 'far']) {
      const target = side === 'far' && frame >= 35 ? null : side + '-' + lids
      assert.equal(rows.get(side)![frame]!.drawing, target)
      assert.deepEqual(
        live
          .filter((s) => s.property === 'visible' && s.target.startsWith(side + '-') && s.value)
          .map((s) => s.target),
        target ? [target] : [],
      )
    }
    assert.deepEqual(restored.poses.get('glove')![frame]!.nodes[0]!.p, [1060, 475])
    return {
      frame,
      pose: fingerprint(live),
      jaw: restored.poses.get('face')![frame]!.area,
      eyes: ['near', 'far'].map((s) => rows.get(s)![frame]!.drawing),
    }
  })
  for (const s of samples.slice().reverse()) assert.equal(fingerprint(clock.sample(s.frame / 24)), s.pose)
  proof.push({
    name,
    revision: review.revision,
    issues: review.issues,
    rebuilt: review.rebuilt,
    project: fingerprint(project),
    samples,
  })
}
save('report', { blocked: blocked.issues, match: uncertain.issues, proof })
console.log(
  'Verified 3 x 72 frames, ' + alternate.rebuilt.length + ' spans rebuilt. ' + blocked.issues[0]!.message,
)
