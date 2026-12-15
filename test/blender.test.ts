import { readFileSync } from 'node:fs'
import { it, expect } from 'vitest'
import {
  bakeProjectedReach,
  inspectProjection,
  projectedKeys,
  projectionRequest,
  intrinsics,
} from '../src/spatial/blender'
import { emptyMotion, compileMotion } from '../src/motion/core'
import { actionSchema } from '../src/motion/ik'

const read = (file: string) =>
  JSON.parse(readFileSync('examples/' + file, 'utf8')) as unknown
const source = readFileSync('examples/pickup/cafe.svg', 'utf8')
const base = {
  version: 1,
  asset: { kind: 'svg', source },
  source: { kind: 'svg', text: source },
  motion: emptyMotion(),
}
const p = inspectProjection(read('blender/cafe.json'))
const { keys: _keys, ...action } = actionSchema.parse(
  read('pickup/action.json'),
)
const binding = {
  expected: p.expected,
  point: 'handle',
  action: { ...action, grip: { ...action.grip!, start: 0, end: 72 } },
}

it('checks Blender points on all 72 frames without a Blender installation', () => {
  expect(p.report).toMatchObject({ samples: 360, frames: 72 })
  expect(p.report.maxPixelError).toBeLessThan(0.001)
  expect(p.report.maxDepthError).toBeLessThan(0.00001)
  expect(p.report.points[0]!.occluded).toEqual([52, 53, 54, 55, 56])
  expect(projectedKeys(p, 'handle')[0]!.point[0]).toBeCloseTo(843, 3)
  expect(projectedKeys(p, 'window')[71]!.point[0]).toBeGreaterThan(740)
  const m = p.cache.rows[71]!.lens.matrix
  expect((Math.atan2(m[0][2], m[2][2]) * 180) / Math.PI).toBeCloseTo(30, 4)
})
it('bakes a complete moving grip with zero-based reach keys, including hidden frames', () => {
  const { action, report, project } = bakeProjectedReach(base, p.cache, binding)
  expect(action.keys.map((k) => k.frame)).toEqual(
    Array.from({ length: 72 }, (_, i) => i),
  )
  expect(report.failures).toEqual([])
  expect(report.maxError).toBeLessThan(0.001)
  const clock = compileMotion(project.motion)
  for (let i = 71; i >= 0; i--) {
    const x = clock
      .sample(i / 24)
      .find((t) => t.target === 'mug' && t.property === 'x')!.value
    expect(x + 843).toBeCloseTo(action.keys[i]!.point[0], 3)
  }
  expect(base.motion.tracks).toEqual([])
})
it('rejects stale shot bindings, even if the cache can project by itself', () => {
  for (const change of [
    { camera: 'Another' },
    { width: 720 },
    { fps: 25 },
    { start: 0 },
    { frames: 71 },
    { units: { system: 'METRIC', metersPerUnit: 0.01 } },
    { cameraHash: '0'.repeat(64) },
  ]) {
    expect(() =>
      inspectProjection(p.cache, { ...p.expected, ...change }),
    ).toThrow(/Camera mismatch/)
  }
  const revised = structuredClone(p.cache)
  revised.rows[38]!.lens.far = 200
  expect(() => inspectProjection(revised, p.expected)).toThrow(/cameraHash/)
  expect(inspectProjection(revised).report.revision).not.toEqual(
    p.report.revision,
  )
})
it('rejects corrupted coordinates, wrong depth, false hit ranges and malformed camera transforms', () => {
  for (const change of [
    'depth',
    'point',
    'hit',
    'matrix',
    'near',
    'missing',
    'order',
    'duplicate',
  ]) {
    const a = structuredClone(p.cache)
    const r = a.rows[54]!,
      s = r.samples[0]!
    if (change === 'point') s.point[0] += 2
    if (change === 'hit') s.hit!.depth = s.depth + 1
    if (change === 'depth') s.depth += 1
    if (change === 'matrix') r.lens.matrix[2][1] = 0.5
    if (change === 'near') s.depth = r.lens.near
    if (change === 'missing') r.samples.pop()
    if (change === 'order') r.frame++
    if (change === 'duplicate') a.points.push(a.points[0]!)
    expect(() => inspectProjection(a)).toThrow()
  }
})
it('validates the export request, reach bindings, frame clock, canvas and reach envelope', () => {
  const request = projectionRequest.parse(read('blender/points.json'))
  expect(() =>
    projectionRequest.parse({ ...request, end: request.start }),
  ).toThrow()
  expect(() =>
    projectionRequest.parse({
      ...request,
      points: [...request.points, request.points[0]],
    }),
  ).toThrow()
  expect(() =>
    bakeProjectedReach(base, p.cache, { ...binding, point: 'missing' }),
  ).toThrow(/Unknown Blender point/)
  expect(() =>
    bakeProjectedReach(base, p.cache, {
      ...binding,
      action: { ...binding.action, fps: 30 },
    }),
  ).toThrow(/fps/)
  const small = source.replace('0 0 1280 720', '0 0 640 360')
  expect(() =>
    bakeProjectedReach(
      {
        ...base,
        asset: { kind: 'svg', source: small },
        source: { kind: 'svg', text: small },
      },
      p.cache,
      binding,
    ),
  ).toThrow(/viewBox/)
  const miss = structuredClone(p.cache)
  const s = miss.rows[30]!.samples[0]!,
    dx = 5
  s.world[0] += dx * miss.rows[30]!.lens.matrix[0][0]
  s.world[2] += dx * miss.rows[30]!.lens.matrix[2][0]
  s.point[0] += (dx * 1280 * 50) / 36 / s.depth
  expect(inspectProjection(miss).report.points[0]!.offscreen).toEqual([30])
  expect(() => bakeProjectedReach(base, miss, binding)).toThrow(
    /Unreachable target at frame 30/,
  )
})
it('handles portrait auto-fit, explicit vertical sensor fit and independent principal shifts', () => {
  const meta = { ...p.cache.meta, width: 720, height: 1280 }
  const lens = structuredClone(p.cache.rows[0]!.lens)
  lens.fit = 'AUTO'
  lens.shift = [0.25, -0.125]
  expect(intrinsics(meta, lens)).toEqual({
    focal: (1280 * 50) / 36,
    cx: 40,
    cy: 480,
  })
  lens.fit = 'VERTICAL'
  expect(intrinsics(meta, lens).focal).toBeCloseTo((1280 * 50) / 24, 6)
})
