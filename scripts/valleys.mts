import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import assert from 'node:assert/strict'
import { xmlToDocument } from '../src/ir/xml'
import { compileToSvg } from '../src/compile/resolve'
import { parseMotion } from '../src/motion/core'
import { ProjectStore } from '../src/project/store'
import { AssetCatalog } from '../src/project/catalog'
import { inspectSvg, digest } from '../src/project/exchange'
import { projects } from '../src/project/schema'
import { capabilities } from '../src/backends/vectorcraft/client'

const out = process.argv[2]
if (!out) throw Error('Supply a new output directory')
const tools = await capabilities()
if (!tools.support.palette)
  throw Error('Requires the verified VectorCraft palette backend')
mkdirSync(out)
const read = (file: string) =>
  readFileSync(new URL('../examples/' + file, import.meta.url), 'utf8')
const motion = parseMotion(JSON.parse(read('catalog/whale.motion.json')))
const shots = ['afterglow', 'blue-hour']
function valley(name: string) {
  const terrain = compileToSvg(
    xmlToDocument(read('scenery/' + name + '.xml')),
  ).svg
  const body = read('catalog/whale.svg')
  // Reconstruct the original square stage and document-space pivots. The
  // temple and whale share a moving frame, with no duplicate motion keys.
  const inner = (svg: string) =>
    svg.slice(svg.indexOf('>') + 1, svg.lastIndexOf('</svg>'))
  // Preserve the original upward-positive rotation frame. Convert only
  // the saddle back to document units for catalog placement.
  const whale = inner(body)
    .replace('matrix(960 0 0 -960 865 265)', 'matrix(960 0 0 -960 960 960)')
    .replace(
      '<g data-motion-units="document" id="leviathan">',
      '<g id="leviathan"><g id="body">',
    )
    .replace(
      /<\/g>\s*<\/g>\s*$/,
      `</g>
      <g id="saddle" transform="matrix(${1 / 960} 0 0 ${-1 / 960} -1 1)">
        <path d="M842 838 Q960 817 1094 837 L1077 851 Q960 843 855 859 Z" fill="#102538" stroke="#F6B556" stroke-width="3"/>
        <path d="M879 826 H1056 L1070 842 H866 Z" fill="#842C32" stroke="#F6B556" stroke-width="3"/>
      </g></g></g>`,
    )
  const source = `<svg xmlns="http://www.w3.org/2000/svg" width="1920" height="1440" viewBox="0 240 1920 1440">
 <g transform="translate(0 ${name === 'blue-hour' ? 108 : 0}) scale(1.6)">${inner(terrain)}</g>
 ${whale}</svg>`
  return {
    version: 1,
    source: { kind: 'svg', text: source },
    asset: { kind: 'svg', source },
    motion,
  }
}
const store = new ProjectStore(join(out, 'edits'))
let state = store.init(
  JSON.stringify({
    version: 1,
    id: 'valleys',
    title: 'The Wandering Bell · Two Valleys',
    width: 1920,
    height: 1440,
    fps: 24,
    background: '#182944',
    projects: Object.fromEntries(shots.map((n) => [n, valley(n)])),
    shots: shots.map((id, i) => ({
      id,
      project: id,
      durationFrames: 192,
      motionStartFrame: i * 192,
      camera: [{ frame: 0, x: 960, y: 720, scale: 1 }],
    })),
  }),
)
const catalog = new AssetCatalog(join(store.dir, 'catalog'))
const art = catalog.register({
  kind: 'svg',
  id: 'temple',
  version: 1,
  source: read('catalog/temple.svg'),
  bounds: { x: 0, y: 0, width: 264, height: 330 },
  role: 'architecture',
  style: 'lacquer',
  tags: ['wandering-bell'],
  controls: ['position', 'scale', 'lantern', 'swing'],
  provenance:
    'The Wandering Bell, original SVG-Agent production. Cropped and named for reuse.',
  reuse: 'Project examples. Retain the source attribution. No external assets.',
  rig: ['bonsho', 'banner'],
  anchors: [
    { target: 'bonsho', x: 0.5, y: 0.07 },
    { target: 'banner', x: 0.5, y: 0.5 },
  ],
  palette: [
    { slot: 'lamps', target: 'lantern' },
    { slot: 'lamps', target: 'lantern-right' },
  ],
}).pin
for (const shot of shots) {
  const staged = store.stageAsset({
    action: 'place',
    instance: shot,
    shot,
    art,
    parentGroup: 'saddle',
    x: 835,
    y: 510,
    requestId: 'place-' + shot,
    revision: state.revision,
  })
  state = store.commit(staged.revision)
}
const original = projects(store.export())
const shot = shots[1]!
const operation = {
  kind: 'palette',
  changes: [
    { target: shot + '--lantern', fill: '#00F6FA' },
    { target: shot + '--lantern-right', fill: '#71FFEF' },
  ],
}
const candidate = await store.stage({
  asset: shot,
  revision: state.revision,
  requestId: 'night-palette',
  operation,
  backend: 'vectorcraft',
})
assert.equal(candidate.comparison?.protectedChanges, 0)
assert.ok(Number(candidate.comparison?.changedPixels) > 0)
writeFileSync(join(out, 'before.png'), store.preview(shot))
writeFileSync(join(out, 'night.png'), store.preview(shot, candidate.revision))
writeFileSync(join(out, 'sunset.png'), store.preview(shots[0]))
state = store.commit(candidate.revision)
const offline = join(out, 'offline')
store.pack(offline)
const restored = projects(new ProjectStore(offline).export())
assert.deepEqual(restored.afterglow, original.afterglow)
for (const [key, scene] of Object.entries(restored)) {
  const initial = original[key]!
  assert.deepEqual(scene.motion, motion)
  assert.ok(scene.asset.kind === 'svg' && initial.asset.kind === 'svg')
  assert.deepEqual(scene.asset.anchors, initial.asset.anchors)
  assert.equal(
    inspectSvg(scene.source.text).byId.get('body')!.toString(),
    inspectSvg(initial.source.text).byId.get('body')!.toString(),
  )
}
const evidence = {
  engine: state.engine,
  comparison: state.comparison,
  art,
  operation,
  revision: state.revision,
  whaleTracks: motion.tracks.length,
  motionSha256: digest(JSON.stringify(motion)),
  offline: true,
}
writeFileSync(join(out, 'report.json'), JSON.stringify(evidence, null, 2))
console.log(evidence)
