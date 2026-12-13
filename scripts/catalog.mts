import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
import assert from 'node:assert/strict'
import { AssetCatalog } from '../src/project/catalog'
import { ProjectStore } from '../src/project/store'
import { emptyMotion } from '../src/motion/core'
import { xmlToDocument } from '../src/ir/xml'
import { compileToSvg } from '../src/compile/resolve'
import { projects } from '../src/project/schema'
import { applyFill } from '../src/project/exchange'

const dir = process.argv[2]
if (!dir) throw Error('Supply a new output directory')
mkdirSync(dir)
const store = new ProjectStore(join(dir, 'edit'))
const source =
  '<svg xmlns="http://www.w3.org/2000/svg" width="480" height="400" viewBox="0 0 480 400"><rect width="480" height="400" fill="#17283E"/><circle cx="235" cy="188" r="150" fill="#F59C59"/><path d="M0 372 Q240 318 480 372V400H0Z" fill="#102538"/></svg>'
const scene = {
  version: 1,
  asset: { kind: 'svg', source },
  source: { kind: 'svg', text: source },
  motion: { ...emptyMotion(), previewDuration: 6 },
}
let state = store.init(
  JSON.stringify({
    version: 1,
    id: 'temples',
    title: 'Two temples',
    width: 480,
    height: 400,
    fps: 24,
    background: '#17283E',
    projects: { shared: scene },
    shots: ['east', 'west'].map((id) => ({
      id,
      project: 'shared',
      camera: [{ frame: 0, x: 240, y: 200, scale: 1 }],
      durationFrames: 144,
    })),
  }),
)
const catalog = new AssetCatalog(join(store.dir, 'catalog'))
const read = (path: string) =>
  readFileSync(new URL('../examples/' + path, import.meta.url), 'utf8')
const meta = {
  version: 1,
  style: 'lacquer',
  provenance:
    'The Wandering Bell, original SVG-Agent production. Cropped and named for reuse.',
  reuse: 'Project examples. Retain the source attribution. No external assets.',
  tags: ['wandering-bell'],
  controls: ['position', 'scale'],
}
function artwork(
  id: string,
  width: number,
  height: number,
  role: string,
  rig: string[],
) {
  return {
    ...meta,
    id,
    kind: 'svg' as const,
    source: read('catalog/' + id + '.svg'),
    bounds: { x: 0, y: 0, width, height },
    role,
    rig,
    anchors: rig.map((target) => ({
      target,
      x: 0.5,
      y: target === 'bonsho' ? 0.07 : 0.5,
    })),
    palette: [],
  }
}
const temple = {
  ...artwork('temple', 264, 330, 'architecture', ['bonsho', 'banner']),
  controls: [...meta.controls, 'lantern', 'swing'],
  palette: [
    { slot: 'lamps', target: 'lantern' },
    { slot: 'lamps', target: 'lantern-right' },
  ],
}
const art = catalog.register(temple).pin
catalog.register(artwork('bell', 62, 62, 'prop', ['bonsho']))
catalog.register(
  artwork('crane', 87, 85, 'character', [
    'crane0',
    'crane0wing0',
    'crane0wing1',
  ]),
)
catalog.register(
  artwork('whale', 1640, 700, 'character', [
    'leviathan',
    'wing',
    'peduncle',
    'flukes',
  ]),
)
const scenery = compileToSvg(xmlToDocument(read('scenery/afterglow.xml'))).svg
catalog.register({
  ...meta,
  id: 'afterglow',
  kind: 'svg',
  role: 'scenery',
  source: scenery,
  provenance: 'SVG-Agent Afterglow, examples/scenery/afterglow.xml',
  style: 'sunset',
  tags: ['landscape'],
  bounds: { x: 0, y: 0, width: 1200, height: 1200 },
  anchors: [],
  palette: [],
  rig: [],
})
const material = catalog.register({
  ...meta,
  id: 'amber',
  role: 'finish',
  kind: 'material',
  controls: ['lamps'],
  source: [{ slot: 'lamps', fill: '#FFAE38' }],
}).pin
const motion = catalog.register({
  ...meta,
  id: 'ring',
  role: 'action',
  kind: 'motion',
  controls: ['swing'],
  rig: ['bonsho'],
  source: {
    ...emptyMotion(),
    previewDuration: 6,
    tracks: [
      {
        id: 'ring',
        target: 'bonsho',
        property: 'rotation',
        pivot: { kind: 'box', x: 0.5, y: 0.07 },
        keys: [
          [0, -8],
          [0.68, 17],
          [1.42, -15],
          [2.24, 11],
          [3.1, -8],
          [4.2, 4],
          [5.5, -1],
          [6, 0],
        ].map(([time, value]) => ({ time, value, ease: 'sine.inOut' })),
      },
    ],
  },
}).pin
for (const shot of ['east', 'west']) {
  const staged = store.stageAsset({
    action: 'place',
    requestId: shot,
    revision: state.revision,
    instance: shot,
    shot,
    art,
    material,
    motion,
    x: 108,
    y: 30,
  })
  state = store.commit(staged.revision)
}
const left = state.links!.find((l) => l.instance === 'east')!.asset
const right = state.links!.find((l) => l.instance === 'west')!.asset
const original = projects(store.export())[right]
state = store.commit(
  (
    await store.stage({
      asset: left,
      requestId: 'paint',
      revision: state.revision,
      target: 'east--lantern',
      fill: '#04EFFF',
    })
  ).revision,
)
const v2 = catalog.register({
  ...temple,
  version: 2,
  source: applyFill(temple.source, { target: 'flag', fill: '#43FFD5' }),
}).pin
const upgrade = {
  action: 'upgrade',
  instance: 'east',
  art: v2,
  revision: state.revision,
  requestId: 'v2',
}
const staged = store.stageAsset(upgrade)
assert.equal(store.inspect().revision, state.revision)
writeFileSync(join(dir, 'before.png'), store.preview(left))
writeFileSync(join(dir, 'after.png'), store.preview(left, staged.revision))
writeFileSync(join(dir, 'other.png'), store.preview(right))
state = store.commit(staged.revision)
const incompatible = new AssetCatalog(join(dir, 'incompatible'))
const broken = incompatible.register({ ...temple, version: 3, anchors: [] }).pin
assert.throws(
  () =>
    store.stageAsset(
      {
        ...upgrade,
        art: broken,
        requestId: 'invalid',
        revision: state.revision,
      },
      incompatible,
    ),
  /Missing anchor/,
)
assert.equal(store.inspect().revision, state.revision)
const undone = store.move(state.revision, 'undo')
assert.equal(undone.revision, upgrade.revision)
const redo = store.move(undone.revision, 'redo')
assert.equal(redo.revision, state.revision)
assert.deepEqual(projects(store.export())[right], original)
store.pack(join(dir, 'offline'))
const reopened = new ProjectStore(join(dir, 'offline'))
assert.deepEqual(reopened.export(), store.export())
assert.deepEqual(reopened.preview(left), store.preview(left))
const report = {
  comparison: staged.comparison,
  links: reopened.inspect().links,
  entries: catalog.search().map((e) => e.pin),
  rejectedMissingAnchor: true,
  undoRedo: true,
  otherShotUnchanged: true,
  reopened: true,
}
writeFileSync(join(dir, 'report.json'), JSON.stringify(report, null, 2))
console.log('Verified both shots and the offline package in ' + dir)
