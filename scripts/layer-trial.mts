import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
import assert from 'node:assert/strict'
import { LayerSession, layerHash } from '../src/illustration/layers'
import { emptyMotion, type StudioProject } from '../src/motion/core'
import { compareSelection, previewDetails } from '../src/project/measure'
import { digest, isolateArtwork } from '../src/project/exchange'

const out = process.argv[2] ?? 'northstar-trial'
mkdirSync(out)
const save = (name: string, data: unknown) =>
  writeFileSync(join(out, name + '.json'), JSON.stringify(data, null, 2))
const source = readFileSync(
  new URL('../examples/illustration/phase-6/northstar.svg', import.meta.url),
  'utf8',
)
const point = (x: number, y: number) => ({ kind: 'point' as const, x, y, space: 'document' as const })
const anchors = {
  'left-arm': point(400, 548),
  'right-arm': point(560, 548),
  needle: point(480, 555),
  face: point(480, 392),
}
const motion = emptyMotion()
motion.previewDuration = 4
function track(target: string, values: number[], property: 'rotation' | 'opacity' = 'rotation') {
  motion.tracks.push({
    target,
    id: target + '-motion',
    property,
    keys: values.map((value, time) => ({ time, value, ease: 'sine.inOut' })),
    repeat: true,
  })
}
track('left-arm', [0, -2, 0, 1, 0])
track('right-arm', [0, 2, 0, -1, 0])
track('needle', [-27, 36, 13, 22, -27])
track('face', [0, -3, -2, 2, 0])
track('stars', [1, 0.45, 0.85, 0.3, 1], 'opacity')
const base: StudioProject = {
  version: 1,
  source: { kind: 'svg', text: source },
  asset: { kind: 'svg', source, anchors },
  motion,
}
save('northstar.project', base)
const s = new LayerSession(base)
function apply(session: LayerSession, ops: unknown) {
  const candidate = session.stage(session.inspect().revision, ops)
  session.accept(candidate.parent, candidate.operations, candidate.revision)
  return candidate
}
const setup = [
  { kind: 'lock', targets: ['face'], on: true },
  { kind: 'select', name: 'Left cuff', targets: ['left-stripe'] },
  { kind: 'select', name: 'Both cuffs', targets: ['left-stripe', 'right-stripe'] },
]
save('setup', setup)
apply(s, setup)
save('northstar.layers', s.save())
const render = (name: string, svg: string) => {
  const image = previewDetails(svg)
  writeFileSync(join(out, name + '.png'), image.bytes)
  return {
    renderer: image.renderer,
    warnings: image.fallback ? [image.fallback] : [],
    bytes: Buffer.byteLength(svg),
    source: layerHash(svg),
    png: digest(image.bytes),
  }
}
const initial = render('before', source)
const results = []
for (const scope of ['local', 'shared']) {
  const session = LayerSession.reopen(s.save())
  const ops = [{ kind: 'gradient', target: 'left-stripe', index: 1, fill: '#16f4db', scope }]
  save(scope, ops)
  const { impact, project, revision } = apply(session, ops)
  const after = project.source.text
  assert.deepEqual(impact.affected, scope === 'local' ? ['left-stripe'] : ['left-stripe', 'right-stripe'])
  assert.deepEqual(project.motion, s.project().motion)
  assert(project.asset.kind === 'svg')
  assert.deepEqual(project.asset.anchors, anchors)
  const pixels = compareSelection(source, after, impact.affected, true)
  assert(pixels.changedPixels > 0 && !pixels.protectedChanges)
  for (const part of ['face', 'left-hand', 'right-hand', 'right-arm']) {
    const same = isolateArtwork(source, [part]) === isolateArtwork(after, [part])
    assert.equal(same, part !== 'right-arm' || scope === 'local')
  }
  const frame = render(scope, after)
  save(scope + '.project', project)
  const reopened = LayerSession.reopen(session.save())
  const undo = reopened.move(revision, 'undo')
  assert.equal(undo.sourceHash, initial.source)
  const restored = render(scope + '-undo', reopened.project().source.text)
  assert.equal(restored.png, initial.png)
  const again = LayerSession.reopen(reopened.save())
  assert.equal(again.move(undo.revision, 'redo').sourceHash, frame.source)
  save(scope + '.layers', again.save())
  results.push({ scope, impact, pixels, frame, restored })
}
save('proof', { initial, tracks: motion.tracks.length, anchors, results })
console.log(JSON.stringify(results.map((r) => r.pixels)))
