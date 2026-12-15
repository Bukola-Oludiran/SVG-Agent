import { describe, it, expect } from 'vitest'
import { sampleKeys } from '../src/motion/core'
import {
  control,
  switchTakes,
  channel,
  contacts,
  lows,
  root,
  wrist,
  joint,
  pad,
  mark,
  knuckle,
} from '../scripts/performance/switch.mts'
import { parcel, holds, sole } from '../scripts/performance/takes.mts'
import { scoreSwitch } from '../scripts/performance/capture.mts'
import type { Point } from '../src/motion/spaces'
import { keyTrack } from '../scripts/performance/switch.mts'

function rotate(p: Point, o: Point, degrees: number): Point {
  const a = (degrees * Math.PI) / 180,
    x = p[0] - o[0],
    y = p[1] - o[1]
  return [
    o[0] + x * Math.cos(a) - y * Math.sin(a),
    o[1] + x * Math.sin(a) + y * Math.cos(a),
  ]
}
describe('M84 performance comparisons', () => {
  const a = control(),
    before = JSON.stringify(a)
  const { b, c, report } = switchTakes(a)
  it('keeps A, the camera, the button and the split drawing locked', () => {
    expect(JSON.stringify(a)).toBe(before)
    expect(b.shots).toEqual(a.shots)
    expect(c.shots).toEqual(a.shots)
    expect(sole(c).asset).toEqual(sole(b).asset)
    expect(sole(b).motion.tracks).toEqual(sole(a).motion.tracks)
    expect(channel(sole(c), 'skipSwitch', 'y')).toEqual(
      channel(sole(a), 'skipSwitch', 'y'),
    )
    expect(sole(c).motion.tracks.some((t) => t.target === 'reach')).toBe(false)
    expect(report.maxError).toBeLessThan(0.01)
  })
  it('preserves all three lows and reaches the moving face after the nested rotations', () => {
    const p = sole(c),
      sample = (id: string, f: number) =>
        sampleKeys(channel(p, id, 'rotation').keys, f / 24)
    const bottoms: number[] = []
    for (let f = 459; f < 486; f++) {
      const depth = -sampleKeys(channel(p, 'skipSwitch', 'y').keys, f / 24)
      if (depth === 14) bottoms.push(f)
      if (!contacts.includes(f)) continue
      let tip: Point = pad
      for (const [id, o] of [
        ['finger', knuckle],
        ['palm', wrist],
        ['forearm', joint],
        ['sleeve', root],
      ] as const)
        tip = rotate(tip, o, sample(id, f))
      expect(tip[0]).toBeCloseTo(mark[0], 4)
      expect(tip[1]).toBeCloseTo(mark[1] + depth, 4)
    }
    expect(bottoms).toEqual(lows)
  })
  it('fails early movement, drift and incomplete evidence', () => {
    const rows = Array.from({ length: 27 }, (_, i) => {
      const frame = 459 + i,
        y = lows.includes(frame) ? 14 : 0
      return {
        frame,
        points: {
          surface: [5, y] as Point,
          tip: [5, y] as Point,
          shoulder: [0, 0] as Point,
        },
      }
    })
    expect(scoreSwitch(rows).ok).toBe(true)
    rows[1]!.points.surface[1] = 5
    rows[2]!.points.shoulder[0] = 4
    expect(scoreSwitch(rows).early).toEqual([460])
    expect(scoreSwitch(rows).ok).toBe(false)
    expect(() => scoreSwitch(rows.slice(1))).toThrow(/Incomplete/)
  })
  it('retains the deliberate listening hold but identifies the missing release', () => {
    const p = sole(control())
    p.motion.tracks.push(
      keyTrack('otherChin', 'rotation', [
        [680, 11],
        [729, 11],
        [736, 52],
      ]),
    )
    expect(holds(p)).toMatchObject({ still: true, released: true })
    channel(p, 'otherChin', 'rotation').keys.pop()
    expect(holds(p)).toMatchObject({ still: true, released: false })
  })
  it('keeps both handoffs feasible and rejects the unreachable box', () => {
    const a = parcel('control'),
      b = parcel('heavy')
    expect(a.report.ok && b.report.ok).toBe(true)
    expect(b.report.maxGrip).toBeLessThan(0.05)
    expect(b.report.maxPlant).toBeLessThan(0.05)
    const prop = (p: typeof a) => p.plan.props[0]!
    expect(prop(b).keys.at(-1)).toEqual(prop(a).keys.at(-1))
    expect(prop(b).keys).not.toEqual(prop(a).keys)
    const bad = parcel('miss')
    expect(bad.report.ok).toBe(false)
    expect(bad.film).toBeUndefined()
  })
})
