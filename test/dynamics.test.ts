import { describe, it, expect } from 'vitest'
import {
  compileDynamics,
  reviseDynamics,
  dynamicsSchema,
} from '../src/motion/secondary'
import {
  emptyMotion,
  sampleTrack,
  type StudioProject,
} from '../src/motion/core'
import { simulate } from '../src/motion/dynamics/solver'
import { hz, pinAt } from '../src/motion/dynamics/recipe'
import lake from '../examples/dynamics/lake.dynamics.json'

const r = dynamicsSchema.parse(lake)
r.chains[0]!.pins = [
  { time: 0, point: [605, 240] },
  { time: 1, point: [618, 244] },
  { time: 2, point: [605, 240] },
]
const text =
  '<svg xmlns="http://www.w3.org/2000/svg">' +
  [...r.chains, ...r.water]
    .flatMap((c) =>
      c.targets.map((t) => '<g id="' + t + '" data-motion-units="document"/>'),
    )
    .join('') +
  '</svg>'
const project: StudioProject = {
  version: 1,
  source: { kind: 'svg', text },
  asset: { kind: 'svg', source: text },
  motion: { ...emptyMotion(), previewDuration: r.duration },
}
describe('Material dynamics', () => {
  it('preserves physical times, pins and seams on four materials at three frame rates', () => {
    const bake = compileDynamics(project, r)
    const { keys, rawKeys, maxPinDrift, maxLengthError } = bake.report
    expect(keys).toBeLessThan(rawKeys)
    expect(maxPinDrift).toBeLessThan(0.5)
    expect(maxLengthError).toBeLessThan(0.02)
    expect(compileDynamics(bake.project, r).project).toEqual(bake.project)
    expect(new Set([...r.chains.map((c) => c.family), 'water']).size).toBe(4)
    const reference = simulate(r, 0, r.duration * hz).samples
    const tracks = bake.project.motion.tracks
    const common = new Map<number, number[]>()
    for (const fps of [24, 30, 60]) {
      let gap = 0,
        drift = 0,
        error = 0
      for (let f = 0; f <= fps * r.duration; f++) {
        const time = f / fps,
          t = f * (hz / fps)
        const values = tracks.map((track) => sampleTrack(track, time)!)
        if (!values.every(Number.isFinite)) throw Error('Non-finite bake')
        if (common.has(t)) expect(values).toEqual(common.get(t))
        common.set(t, values)
        values.forEach((v, i) => {
          error = Math.max(error, Math.abs(v - reference[t]!.values[i]!))
        })
        let channel = 0
        for (const c of r.chains) {
          let [x, y] = pinAt(c, time)
          c.targets.forEach((_, i) => {
            const [a, b] = c.rest[i]!,
              [u, v] = c.rest[i + 1]!
            const px = a + values[channel++]!,
              py = b - values[channel++]!,
              theta = (values[channel++]! * Math.PI) / 180
            const length = Math.hypot(u - a, v - b)
            if (i === 0) drift = Math.max(drift, Math.hypot(x - px, y - py))
            else gap = Math.max(gap, Math.hypot(x - px, y - py) / length)
            x = px + (u - a) * Math.cos(theta) - (v - b) * Math.sin(theta)
            y = py + (u - a) * Math.sin(theta) + (v - b) * Math.cos(theta)
          })
        }
      }
      expect(error).toBeLessThanOrEqual(0.01000001)
      expect(drift).toBeLessThan(0.5)
      expect(gap).toBeLessThan(0.02)
    }
  })
  it('round trips velocities and unwrapped angles through three independent cut checkpoints', () => {
    const whole = simulate(r, 0, 960)
    let checkpoint
    const split = []
    for (const [first, last] of [
      [0, 93],
      [94, 397],
      [398, 666],
      [667, 960],
    ] as const) {
      const part = simulate(r, first, last, checkpoint)
      split.push(...part.samples)
      checkpoint = JSON.parse(JSON.stringify(part.checkpoint))
    }
    expect(JSON.stringify(split)).toBe(JSON.stringify(whole.samples))
    expect(JSON.stringify(checkpoint)).toBe(JSON.stringify(whole.checkpoint))
  })
  it('reuses valid blocks and stops at a warmed reset, including delayed wind', () => {
    const plan = { ...r, resets: [{ time: 7, warmup: 1 }] }
    const first = compileDynamics(project, plan)
    const next = structuredClone(plan)
    next.gusts[1]!.force[1] = -600
    const revised = compileDynamics(project, next, first.cache)
    expect(revised.report.intervals).toEqual([{ first: 360, last: 839 }])
    expect(revised.cache.blocks[5]).toBe(first.cache.blocks[5])
    expect(revised.cache.blocks[14]).toBe(first.cache.blocks[14])
    expect(revised.project).toEqual(compileDynamics(project, next).project)
    expect(
      compileDynamics(project, next, revised.cache).report.computedTicks,
    ).toBe(0)
    next.chains[0]!.pins[2]!.point[0] += 2
    const pin = compileDynamics(project, next, revised.cache)
    expect(pin.report.intervals[0]!.first).toBe(120)
    expect(pin.project).toEqual(compileDynamics(project, next).project)
    const cold = compileDynamics(project, {
      ...plan,
      resets: [{ time: 7, warmup: 0 }],
    })
    expect(cold.cache.blocks[14]!.checkpoint).not.toEqual(
      first.cache.blocks[14]!.checkpoint,
    )
  })
  it('resolves node collisions and keeps the previous bake on invalid or divergent edits', () => {
    const plan = dynamicsSchema.parse({
      ...r,
      gravity: [0, 0],
      chains: [
        {
          ...r.chains[0],
          targets: ['silk1'],
          rest: [
            [0, 0],
            [10, 0],
          ],
          pins: [],
          lag: 0,
        },
      ],
      water: [],
      warmup: 0,
      gusts: [],
      collisions: [{ kind: 'circle', center: [10, 1], radius: 2 }],
    })
    const state = simulate(plan, 0, 1).checkpoint.chains[0]![1]!
    expect(Math.hypot(state.x - 10, state.y - 1)).toBeGreaterThanOrEqual(
      2 - 1e-7,
    )
    const bake = compileDynamics(project, plan)
    for (const patch of [
      { collisions: [{ kind: 'polygon' }] },
      { gravity: [NaN, 0] },
      {
        chains: [
          {
            ...plan.chains[0],
            stiffness: 0,
            pins: [
              { time: 0, point: [0, 0] },
              { time: 1 / 120, point: [10, 0] },
            ],
          },
        ],
        collisions: [],
      },
    ]) {
      const result = reviseDynamics(project, { ...plan, ...patch }, bake)
      expect(result.warning).toMatch(/Kept the last bake/)
      expect(result.bake).toBe(bake)
    }
  })
  it('handles impulses exactly once and rejects channel conflicts and bad inputs', () => {
    const force = {
      ...r,
      impulses: [{ time: 1, velocity: [100, -50] as [number, number] }],
    }
    const a = simulate(r, 0, 120),
      b = simulate(force, 0, 120)
    expect(a.samples[119]).toEqual(b.samples[119])
    expect(a.samples[120]).not.toEqual(b.samples[120])
    expect(() => compileDynamics(project, { ...r, solver: 'pbd-2' })).toThrow()
    expect(() => compileDynamics(project, { ...r, duration: 8.001 })).toThrow()
    const edited = structuredClone(project)
    edited.motion.tracks.push({
      id: 'hand',
      target: 'curl1',
      property: 'x',
      keys: [{ time: 0, value: 5 }],
    })
    expect(() => compileDynamics(edited, r)).toThrow(/conflict/)
  })
})
