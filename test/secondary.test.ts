import { it, expect, describe, afterAll } from 'vitest'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { mkdtempSync, rmSync } from 'node:fs'
import {
  compileMotion,
  emptyMotion,
  parseProject,
  sampleKeys,
} from '../src/motion/core'
import { compileSecondary, secondarySchema } from '../src/motion/secondary'
import { analyzePrinciples } from '../src/motion/principles'
import { ProjectStore } from '../src/project/store'
import breeze from '../examples/secondary/breeze.json'
import flight from '../examples/secondary/flight.json'
import { projectServer } from '../src/tools/server'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js'

const source =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200"><g id="root" data-motion-units="document"><g id="lamp"><g id="silk"/></g><g id="surface"><g id="arm"><g id="elbow"><g id="tip"/></g></g></g></g></svg>'
function fixture() {
  return parseProject({
    version: 1,
    source: { kind: 'svg', text: source },
    asset: { kind: 'svg', source },
    motion: {
      ...emptyMotion(),
      previewDuration: 8,
      tracks: [
        {
          id: 'travel',
          target: 'root',
          property: 'x',
          keys: [
            { time: 0, value: 0, ease: 'sine.inOut' },
            { time: 2, value: 150 },
          ],
        },
      ],
    },
  })
}
const swing = {
  target: 'lamp',
  root: 'root',
  pivot: [21, 23],
  sign: 1,
  parents: [],
  frequency: 1.5,
  damping: 0.52,
  windage: 1,
  limit: 40,
}
const plan = () => secondarySchema.parse({ ...breeze, swings: [swing] })
const bake = (p: unknown) => compileSecondary(fixture(), p).project.motion
const wing = {
  shoulder: 'arm',
  elbow: 'elbow',
  tip: 'tip',
  fold: 'surface',
  pivots: [
    [10, 10],
    [11, 11],
    [12, 12],
  ],
  offset: 0.276,
}
const birds = () =>
  secondarySchema.parse({ ...breeze, flight: { ...flight, wings: [wing] } })
const tmp = mkdtempSync(join(tmpdir(), 'secondary-'))
afterAll(() => rmSync(tmp, { force: true, recursive: true }))
describe('secondary motion', () => {
  it('bakes reproducible wind, independent of seek history', () => {
    const p = plan()
    const original = bake(p)
    expect(bake(p)).toEqual(original)
    p.seed++
    expect(bake(p).tracks[1]!.keys).not.toEqual(original.tracks[1]!.keys)
    const motion = compileMotion(original)
    const forward = Array.from({ length: 192 }, (_, i) => motion.sample(i / 24))
    for (let i = 191; i >= 0; i--)
      expect(motion.sample(i / 24)).toEqual(forward[i])
    expect(
      compileSecondary({ ...fixture(), motion: original }, plan()).project
        .motion,
    ).toEqual(original)
  })
  it('responds to acceleration alone, settles under rotated gravity and honors an exact override', () => {
    const p = plan()
    p.wind.keys = [{ time: 0, value: 0 }]
    const sample = (t: number) => sampleKeys(bake(p).tracks[1]!.keys, t)
    expect(Math.abs(sample(0.4))).toBeGreaterThan(1)
    expect(Math.abs(sample(7))).toBeLessThan(0.01)
    p.gravity.degrees = 18
    expect(sample(7)).toBeCloseTo(-18, 2)
    p.swings[0]!.overrides = [{ time: 3.127, radius: 0.2, angle: 27 }]
    expect(sample(3.127)).toBe(27)
    expect(sample(3.6)).toBeCloseTo(-18, 1)
    p.swings[0]!.limit = 9
    expect(() => bake(p)).toThrow(/limits/)
    p.swings[0]!.overrides = []
    const result = compileSecondary(fixture(), p)
    expect(result.report.warnings.some((w) => w.includes('limit'))).toBe(true)
    expect(
      result.project.motion.tracks[1]!.keys.every(
        (k) => Math.abs(k.value) <= 9,
      ),
    ).toBe(true)
  })
  it('fails closed on missing parents, bad times, unrelated groups and competing owners', () => {
    const invalid = plan()
    invalid.swings[0]!.parents = [{ target: 'missing', sign: 1 }]
    expect(() => bake(invalid)).toThrow(/driver/)
    expect(() =>
      bake({
        ...plan(),
        wind: { ...breeze.wind, keys: [{ time: 1, value: 0 }] },
      }),
    ).toThrow(/zero/)
    expect(() =>
      bake({ ...plan(), swings: [{ ...swing, root: 'tip' }] }),
    ).toThrow(/inside/)
    const f = fixture()
    f.motion.tracks.push({
      id: 'manual',
      target: 'lamp',
      property: 'rotation',
      keys: [{ time: 0, value: 1 }],
    })
    expect(() => compileSecondary(f, plan())).toThrow(/Conflicting/)
    expect(f.motion.tracks).toHaveLength(2)
  })
  it('preserves offsets and labels only the authored wing surface', () => {
    const p = birds()
    const spec = bake(p),
      m = compileMotion(spec)
    const value = (time: number) =>
      m.sample(time).find((s) => s.target === 'arm')!.value
    expect(value(0.276)).toBeCloseTo(flight.poses.up.shoulder)
    expect(value(0.276 + flight.downstroke)).toBeCloseTo(
      flight.poses.down.shoulder,
    )
    expect(
      value(0.276 + flight.downstroke + flight.recovery + 0.2),
    ).toBeCloseTo(flight.poses.glide.shoulder)
    const report = analyzePrinciples(spec)
    expect(report.volume[0]!.projection).toEqual({
      reason: 'wing-fold',
      inRange: true,
    })
    expect(report.warnings).toEqual([])
    spec.tracks.push({
      id: 'other',
      property: 'scaleY',
      target: 'lamp',
      keys: [{ time: 0, value: 0.2 }],
    })
    const fold = spec.tracks.find((t) => t.target === 'surface')!
    fold.keys[1]!.value = 0.08
    spec.tracks.find((t) => t.target === 'elbow')!.keys[1]!.value = 99
    const warnings = analyzePrinciples(spec).warnings.join(' ')
    expect(warnings).toMatch(/surface outside/)
    expect(warnings).toMatch(/lamp: area/)
    expect(warnings).toMatch(/elbow exceeds/)
  })
  it('stages over MCP with retry, stale revision protection and undo', async () => {
    const store = new ProjectStore(join(tmp, 'history'))
    const { revision } = store.init(JSON.stringify(fixture()))
    const request = {
      plan: plan(),
      revision,
      requestId: 'breeze',
      asset: 'main',
    }
    const server = projectServer(store),
      client = new Client({ name: 'test', version: '1' })
    const [a, b] = InMemoryTransport.createLinkedPair()
    await Promise.all([server.connect(a), client.connect(b)])
    try {
      const reply = await client.callTool({
        name: 'motion.secondary',
        arguments: request,
      })
      expect(reply.isError).not.toBe(true)
      const staged = JSON.parse((reply.content as { text: string }[])[0]!.text)
      expect(store.inspect().revision).toBe(revision)
      expect(staged.comparison.targets).toEqual(['lamp'])
      store.commit(staged.revision)
      expect(store.stageSecondary(request).revision).toBe(staged.revision)
      expect(() =>
        store.stageSecondary({ ...request, requestId: 'changed' }),
      ).toThrow(/Stale/)
      expect(store.move(staged.revision, 'undo').revision).toBe(revision)
    } finally {
      await client.close()
      await server.close()
    }
  })
})
