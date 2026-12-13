import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { cpus, platform, release, arch } from 'node:os'
import { createRequire } from 'node:module'
import { ProjectStore } from '../src/project/store'
import { inspectSvg } from '../src/project/exchange'
import { previewDetails } from '../src/project/measure'
import { rasterizeDetailed } from '../src/raster/rasterize'
import { createRenderer, PreviewFailure } from '../src/raster/isolated'
import { film, hash, scenes } from './preview-fixtures.mjs'

const output = process.argv[2]
if (!output) throw Error('Expected a new report directory')
const out = resolve(output)
mkdirSync(out)
const save = (file: string, data: string | Buffer) =>
  writeFileSync(join(out, file), data, { flag: 'wx' })
const require = createRequire(import.meta.url)
const environment = {
  node: process.version,
  resvg: require('@resvg/resvg-js/package.json').version,
  playwright: require('@playwright/test/package.json').version,
  cpu: cpus()[0]?.model,
  platform: platform(),
  release: release(),
  arch: arch(),
  fonts: 'no system fonts',
  width: 640,
}
const fixture = JSON.parse(
  readFileSync(
    new URL('../examples/preview/reference.json', import.meta.url),
    'utf8',
  ),
)
assert.equal(hash(film), fixture.film)
const cases = Object.entries(scenes)
const inputs = cases.map(([id, src]) => ({
  id,
  sha256: hash(src),
  bytes: Buffer.byteLength(src),
  shapes: src.match(/<(path|ellipse|rect)\s/g)?.length,
}))
const requests: Record<string, unknown>[] = []
const fault = createRenderer(
  fileURLToPath(new URL('./preview-fault.cjs', import.meta.url)),
  500,
)
const images = new Map<string, string>()
save('film.project.json', film)
save(
  'inputs.json',
  JSON.stringify({ environment, inputs, film: hash(film) }, null, 2),
)

// 96 ordinary requests across two entry points. Four disruptive probes are
// interleaved to exercise recovery in the same process.
for (let i = 0, count = 0; i < 100; i++) {
  const t = performance.now()
  if (i === 8 || i === 24 || i === 48 || i === 80) {
    const scenario =
      i === 8
        ? 'abort'
        : i === 24
          ? 'timeout'
          : i === 48
            ? 'oversize'
            : 'measurement'
    if (i < 48) {
      const svg =
        i === 8
          ? scenes.lantern
          : scenes.lantern.replace('id="lamp"', 'id="stall"')
      const { bytes, ...result } = fault(svg, { width: 640 })
      assert.equal(result.renderer, 'chromium')
      assert.match(result.fallback, new RegExp(scenario))
      assert.equal(bytes.readUInt32BE(16), 640)
      assert.equal(bytes.readUInt32BE(20), 360)
      save(scenario + '.png', bytes)
      requests.push({ i, scenario, ...result, sha256: hash(bytes) })
    } else {
      const code = i === 48 ? 'limit' : 'abort'
      let failure: unknown
      try {
        if (i === 48) rasterizeDetailed(scenes.bell, { width: 4097 })
        else fault(scenes.lantern, { raw: true })
      } catch (e) {
        failure = e
      }
      assert(failure instanceof PreviewFailure)
      assert.equal(failure.code, code)
      requests.push({
        i,
        scenario,
        error: failure.message,
        elapsedMs: performance.now() - t,
      })
    }
    continue
  }
  const [name, svg] = cases[count % cases.length]!
  const project = Math.floor(count++ / cases.length) % 2 === 1
  const { bytes, ...result } = project
    ? previewDetails(svg)
    : rasterizeDetailed(svg, { width: 640, fonts: { loadSystemFonts: false } })
  assert.equal(result.renderer, 'resvg')
  assert.equal(result.width, 640)
  const sha256 = hash(bytes)
  if (images.has(name)) assert.equal(sha256, images.get(name))
  else {
    images.set(name, sha256)
    save(name + '.png', bytes)
  }
  requests.push({
    i,
    fixture: name,
    entry: project ? 'renderPreview' : 'rasterize',
    ...result,
    sha256,
  })
}
save('requests.json', JSON.stringify(requests, null, 2))

// Give one existing, unnamed paint leaf an identity in a derivative fixture.
// The canonical production film and the motion targets stay unchanged.
const data = JSON.parse(film),
  project = data.projects.valley
const scene = inspectSvg(project.asset.source)
const paint = Array.from(
  scene.byId.get('lamp4818')!.getElementsByTagName('ellipse'),
).find((e) => e.getAttribute('fill') === '#FF712C')!
paint.setAttribute('id', 'test-lantern')
project.asset.source = project.source.text = scene.serialize()
const store = new ProjectStore(join(out, 'project'))
const base = store.init(JSON.stringify(data))
const preview = store.preview('valley')
assert.equal(hash(preview), images.get('bell'))
const edits = []
for (let i = 0; i < 3; i++) {
  const start = performance.now()
  const next = await store.stage({
    target: 'test-lantern',
    asset: 'valley',
    revision: base.revision,
    requestId: 'test-' + i,
    fill: '#44bbcc',
    backend: 'native',
  })
  assert.equal(next.comparison?.protectedChanges, 0)
  assert(Number(next.comparison?.changedPixels) > 0)
  assert.equal(next.assets[0]!.motionHash, base.assets[0]!.motionHash)
  const image = store.preview('valley', next.revision)
  const ms = performance.now() - start
  assert.notEqual(hash(image), hash(preview))
  if (i === 0) save('edited.png', image)
  store.commit(next.revision)
  const reopened = new ProjectStore(store.dir)
  assert.equal(reopened.inspect().revision, next.revision)
  assert.equal(reopened.move(next.revision, 'undo').revision, base.revision)
  assert.equal(hash(reopened.preview('valley')), hash(preview))
  edits.push({
    ms,
    revision: next.revision,
    comparison: next.comparison,
    sha256: hash(image),
  })
}
const report = {
  environment,
  inputs,
  requests: requests.length,
  edits,
  base: base.revision,
  motionHash: base.assets[0]!.motionHash,
  restored: store.inspect().revision,
  hostPeakKiB: process.resourceUsage().maxRSS,
}
save('results.json', JSON.stringify(report, null, 2))
console.log(
  JSON.stringify({
    ok: true,
    requests: requests.length,
    editsMs: edits.map((e) => e.ms),
    restored: report.restored === report.base,
  }),
)
