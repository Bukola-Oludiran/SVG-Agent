import post from '../examples/construction/workshop/post-van.json'
import { sidePoint } from '../src/construction/coachwork'
import { surfacePoint } from '../src/construction/sections'
import { it, describe, expect } from 'vitest'
import { constructDrawing, prepareDrawing, wheelEnvelope, example } from '../src/construction'
import { dist, rad, type V, dot } from '../src/construction/space'

describe('Construction | wheel envelopes and body design', () => {
  it('bounds the entire steered and compressed tire with a tight radius', () => {
    for (const [r, w, t, degrees] of [
      [0.56, 0.34, 0.08, 13],
      [0.89, 0.66, 0.21, 44],
      [0.52, 0.12, 0.02, -36],
      [0.28, 0.6, 0, -23],
      [0.46, 0.21, 0.1, 0],
      [0.73, 0.28, 0.05, 90],
    ] as [number, number, number, number][]) {
      const result = wheelEnvelope(r, w, t, degrees)
      let maximum = 0,
        side = 0,
        along = 0
      for (let a = 0; a <= 160; a++) {
        const q = (degrees * rad * a) / 160,
          c = Math.cos(q),
          s = Math.sin(q)
        for (let i = 0; i <= 512; i++) {
          const u = (i * Math.PI) / 256,
            h = r * Math.cos(u),
            y = r * Math.sin(u)
          for (const z of [-w / 2, w / 2]) {
            const x = h * c + z * s
            maximum = Math.max(maximum, Math.hypot(x, y + t), Math.hypot(x, y - t))
            along = Math.max(along, Math.abs(x))
            side = Math.max(side, Math.abs(z * c - h * s))
          }
        }
      }
      for (const [calculated, measured] of [
        [result.radius, maximum],
        [result.lateral, side],
        [result.horizontal, along],
      ] as const) {
        expect(calculated).toBeGreaterThanOrEqual(measured - 1e-9)
        expect(calculated - measured).toBeLessThan(0.00005)
      }
      expect(result).toEqual(wheelEnvelope(r, w, t, -degrees))
    }
    expect(wheelEnvelope(0.56, 0.48, 0.12, 20).radius).toBeGreaterThan(0.56 + 0.12)
    expect(() => wheelEnvelope(0.56, 0.34, -0.08, 13)).toThrow()
    expect(() => wheelEnvelope(0, 0.34, 0.08, 13)).toThrow()
  })
  it('solves side details on the same superelliptic sections as the body', () => {
    for (const power of [0.35, 0.54, 0.7, 1, 1.5])
      for (const sign of [1, -1])
        for (const t of [-0.23, -0.07, 0, 0.025, 0.18, 0.241]) {
          const f = { x: -0.16, low: 0.22, high: 1.6, halfWidth: 1.04, offset: 0, power }
          const known = surfacePoint(f, sign > 0 ? t : 0.5 - t)
          const body = { height: () => f.high, floor: () => f.low, breadth: () => f.halfWidth, power }
          const q = sidePoint(body, f.x, known[1], sign)
          expect(dist(q, known)).toBeLessThan(1e-7)
        }
  })
  it('carries emblems, roof and parcels with the changing panel normal and warns about a narrow roof', () => {
    const alternative = (tumblehome: number, exploded = 0) =>
      prepareDrawing({
        ...post,
        layers: ['landmarks'],
        items: post.items.map((i) => (i.type === 'vehicle' ? { ...i, tumblehome, exploded } : i)),
      }).board
    const normal = alternative(8),
      moved = alternative(18, 0.72),
      tooNarrow = alternative(25)
    const mount = (b: typeof normal, id: string) => b.attachments.get(id)!.get('origin')!
    for (const name of ['near', 'far']) {
      const source = mount(normal, name + '-stamp'),
        next = mount(moved, name + '-stamp')
      expect(dist(source.vector([0, 0, 1]), next.vector([0, 0, 1]))).toBeGreaterThan(0.06)
      expect(dot(next.vector([0, 0, 1]), next.vector([1, 0, 0]))).toBeCloseTo(0)
      expect(
        dist(next.at, moved.attachments.get('courier')!.get('greenhouse-' + name + '-panel')!.at),
      ).toBeCloseTo(0, 9)
    }
    expect(mount(moved, 'satchel').at[1] - mount(normal, 'satchel').at[1]).toBeCloseTo(0.72 * 0.8, 8)
    for (const b of [normal, moved]) expect(b.report.checks.every((c) => c.within)).toBe(true)
    expect(tooNarrow.report.checks.find((c) => c.id === 'rack-width')!.within).toBe(false)
  })
  it('keeps the contact and the hub in the moving wheel frame and shows the combined clearance', () => {
    const p = example('utility').plan
    const { board } = prepareDrawing({ ...p, layers: ['landmarks'] })
    const pin = (id: string): V => board.attachments.get('racer')!.get(id)!.at
    const hub = pin('front-near-center'),
      foot = pin('front-near-contact')
    expect(dist(hub, foot)).toBeCloseTo(0.7, 8)
    expect(foot[1]).toBeCloseTo(0, 8)
    expect(dist(hub, pin('front-near-spring-top'))).toBeCloseTo(0.08, 8)
    const { report } = constructDrawing({ ...p, layers: ['forms'] })
    const measures = report.controls.racer!
    const r = measures['wheel-envelope'] as { front: { radius: number }; clearance: number }
    expect((measures.package as { wellRadius: number }).wellRadius - r.front.radius).toBeCloseTo(
      r.clearance,
      8,
    )
    expect(report.evidence.some((e) => e.method === 'wheel-well' && e.state === 'measured')).toBe(true)
  })
})
