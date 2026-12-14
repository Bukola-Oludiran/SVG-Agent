import assert from 'node:assert/strict'
import { particleSchema } from '../src/film/particles'
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { FilmPreviewSession } from '../src/film/preview'
import { type PreviewEdit } from '../src/compile/preview'
import { type FilmProject } from '../src/film/core'
import { inspectSvg } from '../src/project/exchange'
import { emptyMotion } from '../src/motion/core'
import { film, scenes } from './preview-fixtures.mjs'

const out = process.argv[2]
if (!out) throw Error('Choose a new output directory')
mkdirSync(out)
const save = (name: string, data: Buffer | string) =>
  writeFileSync(join(out, name), data, { flag: 'wx' })
function fixture(name: string): FilmProject {
  if (name === 'bell') {
    const data = JSON.parse(film)
    const p = data.projects.valley
    const scene = inspectSvg(p.asset.source)
    const el = Array.from(
      scene.byId.get('lamp5541')!.getElementsByTagName('ellipse'),
    ).find((e) => e.getAttribute('fill') === '#FF712C')!
    el.setAttribute('id', 'lantern')
    p.asset.source = p.source.text = scene.serialize()
    return data
  }
  const source =
    name === 'grid'
      ? scenes.grid.replace(
          '<rect x="600" y="320"',
          '<rect id="lantern" x="600" y="320"',
        )
      : scenes.lantern
  const motion = emptyMotion()
  motion.tracks.push({
    id: 'lift',
    target: 'lantern',
    property: 'y',
    keys: [
      { time: 0, value: 0 },
      { time: 3, value: 10 },
      { time: 4, value: 0 },
    ],
  })
  return {
    version: 1,
    id: name,
    title: name,
    notes: '',
    width: 1920,
    height: 1080,
    fps: 24,
    background: '#163139',
    projects: {
      valley: {
        version: 1,
        source: { kind: 'svg', text: source },
        asset: { kind: 'svg', source },
        motion,
      },
    },
    shots: [
      {
        id: 'take',
        project: 'valley',
        durationFrames: 96,
        motionStartFrame: 0,
        visibility: [],
        notes: '',
        camera: [
          { frame: 0, x: 960, y: 540, scale: 1 },
          { frame: 66, x: 960, y: 540, scale: 1 },
        ],
      },
    ],
  }
}
function quantile(list: number[], p: number) {
  const sorted = [...list].sort((a, b) => a - b)
  return p === 0.5 && list.length % 2 === 0
    ? (sorted[list.length / 2]! + sorted[list.length / 2 - 1]!) / 2
    : sorted[Math.ceil(p * list.length) - 1]!
}
const rows: {
  name: string
  kind: string
  ms: number
  cleanMs: number
  sha256: string
}[] = []
const trials = []
const additionalPaint: {
  ms: number
  fill: string
  sha256: string
  cleanMs: number
}[] = []
for (const name of ['lantern', 'bell', 'grid']) {
  const data = fixture(name)
  const shot = data.shots[0]!
  // Keep retained and clean renders at identical density for the M22 comparison.
  if (process.argv[3]) {
    shot.particles = particleSchema.parse(JSON.parse(readFileSync(process.argv[3], 'utf8')))
    shot.particles.previewDensity = 1
  }
  const frame = 66
  const key = shot.camera.findIndex((c) => c.frame === frame)
  const camera = shot.camera[key]!
  const edits: PreviewEdit[] = [
    '#00e2ff',
    '#fc0070',
    '#21265a',
    '#38ae43',
    '#0080fe',
    '#bd7fff',
  ].map((fill) => ({
    kind: 'fill',
    target: 'lantern',
    project: 'valley',
    fill,
  }))
  for (const delta of [-16, 21]) {
    edits.push({
      kind: 'motion',
      project: 'valley',
      track: name === 'bell' ? 'leviathan-y' : 'lift',
      key: 1,
      value: delta,
    })
    edits.push({
      kind: 'camera',
      shot: shot.id,
      key,
      axis: 'x',
      value: camera.x + delta,
    })
  }
  const cold = performance.now()
  const session = await FilmPreviewSession.open(data)
  try {
    if (name === 'bell') {
      save('lantern-film.json', JSON.stringify(data))
      save(
        'requests.json',
        JSON.stringify(
          {
            width: 960,
            requests: [
              { frame },
              { frame, edit: edits[0], mode: 'verify' },
              { frame, edit: edits[6], mode: 'verify' },
              { frame, edit: edits[7], mode: 'verify' },
              { frame },
            ],
          },
          null,
          2,
        ),
      )
    }
    const original = await session.render(frame)
    const coldMs = performance.now() - cold
    save(name + '-before.png', original.bytes)
    const cleanBase = await session.render(frame, null, 'final')
    assert.equal(cleanBase.sha256, original.sha256)
    for (const [index, edit] of edits.entries()) {
      const { bytes, ...draft } = await session.render(frame, edit)
      assert.equal(draft.source, 'retained')
      assert.notEqual(
        draft.sha256,
        original.sha256,
        name + ': invisible edit ' + index,
      )
      if (index === 0) save(name + '-after.png', bytes)
      const clean = await session.render(frame, edit, 'final')
      assert.equal(
        draft.sha256,
        clean.sha256,
        name + ': draft mismatch ' + index,
      )
      rows.push({ name, kind: edit!.kind, ...draft, cleanMs: clean.ms })
      if (name === 'bell' && index === 0) {
        // Lose the live preview after approving an edit. The next uncached
        // request must retry cleanly, then rebuild without stale renderer state.
        await session['draft']!.close()
        const recovered = await session.render(frame + 1, edit)
        assert.equal(recovered.source, 'clean-retry')
        assert.equal(
          recovered.sha256,
          (await session.render(frame + 1, edit, 'final')).sha256,
        )
        assert.equal((await session.render(frame, edit)).sha256, draft.sha256)
      }
      const undo = await session.render(frame)
      assert.equal(undo.sha256, original.sha256)
      if (name === 'bell' && index === 0) assert.equal(undo.source, 'retained')
      else assert.equal(undo.source, 'cache')
    }
    // Check neighboring frames, out-of-order seeks and a camera edit outside
    // its interpolation range. No stale DOM after a cache hit is permissible.
    for (const f of [67, 65, 0, 66]) {
      const index = f === 0 ? 7 : f === 66 ? 0 : f === 65 ? 6 : 7
      const result = await session.render(f, edits[index], 'verify')
      assert.equal(result.disabled, false)
    }
    // Supplement the six colors in the cross-fixture trial for a 20-sample
    // nearest-rank p95. Do not give this scene extra weight in the median.
    if (name === 'bell') {
      for (let n = 0; n < 14; n++) {
        const fill = '#' + (0x128032 + n * 0x0e0305).toString(16)
        const result = await session.render(
          frame,
          { kind: 'fill', project: 'valley', target: 'lantern', fill },
          'verify',
        )
        assert.equal(result.source, 'retained')
        assert('cleanMs' in result)
        additionalPaint.push({
          ms: result.ms,
          fill,
          sha256: result.sha256,
          cleanMs: result.cleanMs,
        })
      }
    }
    assert.ok(
      session.stats.cacheBytes <= 16 * 1024 * 1024 &&
        session.stats.entries <= 12,
    )
    // Deliberately corrupt a cached copy. Verify must fail and retire the cache.
    const pinned = await session.render(frame)
    const retained = session.stats
    const cache = session['cache']
    const last = Array.from(cache.keys()).at(-1)!
    cache.set(last, Buffer.from('invalid'))
    await assert.rejects(
      session.render(frame, null, 'verify'),
      /Cache disabled/,
    )
    assert(session.stats.disabled)
    const fallback = await session.render(frame)
    assert.equal(fallback.source, 'clean')
    assert.equal(fallback.sha256, pinned.sha256)
    trials.push({
      name,
      coldMs,
      base: original.sha256,
      ...retained,
      mismatchDisabledCache: session.stats.disabled,
      recoveredClosedPage: name === 'bell',
    })
    console.log(
      name,
      rows
        .filter((r) => r.name === name)
        .map((r) => [Math.round(r.ms), Math.round(r.cleanMs)]),
    )
  } finally {
    await session.close()
  }
}
const medianMs = quantile(
    rows.map((r) => r.ms),
    0.5,
  ),
  cleanMedianMs = quantile(
    rows.map((r) => r.cleanMs),
    0.5,
  )
const lantern = rows.filter((r) => r.name === 'bell' && r.kind === 'fill')
const lanternP95 = quantile(
  [...lantern, ...additionalPaint].map((r) => r.ms),
  0.95,
)
const report = {
  trials,
  additionalPaint,
  rows,
  medianMs,
  cleanMedianMs,
  speedup: cleanMedianMs / medianMs,
  lanternP95,
  hostPeakKiB: process.resourceUsage().maxRSS,
}
save('speed.json', JSON.stringify(report, null, 2))
console.log(
  JSON.stringify({ edits: rows.length, speedup: report.speedup, lanternP95 }),
)
assert.equal(rows.length, 30)
assert.equal(lantern.length + additionalPaint.length, 20)
assert.ok(lanternP95 < 1000 && report.speedup >= 2, 'Performance budget missed')
