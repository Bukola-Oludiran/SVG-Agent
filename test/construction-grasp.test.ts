import { describe, it, expect } from 'vitest'
import {
  prepareDrawing,
  example,
  comparisonSheet,
  applyVariation,
  type ConstructionPlan,
} from '../src/construction'
import { handStyle, handSkeleton } from '../src/construction/extremities'
import { cylinderContact } from '../src/construction/checks'
import { padGap } from '../src/construction/grasp'
import { type V, type P, type Pixel, O, X, Y, Z, dist, mul, frame } from '../src/construction/space'
import { Visibility, type Face } from '../src/construction/visibility'

describe('Construction | grip and handle', () => {
  it('finds the nearest point inside a facet edge and detects an axis crossing', () => {
    const strip: V[][] = [
      [
        [0, 2, -2],
        [0, 2, 1],
      ],
      [
        [1, 2, -2],
        [1, 2, 1],
      ],
    ]
    const c = { center: O, radius: 1 }
    const pad = padGap(c, strip, false)
    expect(pad.clearance).toBeCloseTo(1, 10)
    expect(pad.point[2]).toBeCloseTo(0, 10)
    const crossed = padGap(
      c,
      [
        [
          [0, -1, -1],
          [0, -1, 2],
        ],
        [
          [1, 2, -1],
          [1, 2, 2],
        ],
      ],
      false,
    )
    expect(crossed.clearance).toBeCloseTo(-1, 10)
    expect(crossed.point[0]).toBeCloseTo(1 / 3, 10)
  })
  it('keeps every bone and touches the ideal cylinder in both hands at both drawing resolutions', () => {
    for (const side of ['left', 'right'])
      for (const small of [true, false])
        for (const cup of [0, 1]) {
          const h = handStyle.parse({ side, cup })
          const open = handSkeleton(h, undefined, small)
          for (const radius of [0.055, 0.081, 0.11, 0.16]) {
            const g = handSkeleton({ ...h, grasp: { radius } }, undefined, small)
            const links = (chain: V[]) => chain.slice(1).map((p, i) => dist(p, chain[i]!))
            const compare = (a: V[], b: V[]) =>
              links(a).forEach((n, i) => expect(n).toBeCloseTo(links(b)[i]!, 10))
            for (const [j, part] of g.fingers.entries()) compare(part.joints, open.fingers[j]!.joints)
            compare([g.thumb.root, ...g.thumb.joints], [open.thumb.root, ...open.thumb.joints])
            expect(g.pads.length).toBe(5)
            for (const { point, clearance } of g.pads) {
              expect(Math.abs(clearance)).toBeLessThan(1e-6)
              const [, y, z] = g.handle!.center
              expect(Math.hypot(y - point[1], z - point[2])).toBeCloseTo(radius, 6)
            }
          }
        }
    expect(() => handSkeleton(handStyle.parse({ grasp: { radius: 0.09 }, touch: { thumb: X } }))).toThrow(
      /Choose/,
    )
    for (const radius of [-1, 0.025, 0.3])
      expect(handStyle.safeParse({ grasp: { radius } }).success).toBe(false)
  })
  it('measures distance to a finite side in a rotated frame, including ends and interior points', () => {
    const { point } = frame([3, -2, 4], [34, -13, 62], 2)
    const target = (p: V) => cylinderContact(point(p), point(O), point(mul(X, 3)), point(Y))
    const off = target([4, 0, -1.5])
    expect(off.overhang).toBeCloseTo(2, 10)
    expect(off.clearance).toBeCloseTo(1, 10)
    expect(off.distance).toBeCloseTo(Math.sqrt(5), 10)
    expect(dist(off.closest, point([3, 0, -1]))).toBeLessThan(1e-9)
    expect(target([1, 0, 0.25]).clearance).toBeCloseTo(-1.5, 10)
    expect(target([1, 0, 0]).distance).toBeCloseTo(2, 10)
    expect(target([-1, -1, 0]).distance).toBeCloseTo(2, 10)
    expect(() => cylinderContact(O, O, O, Z)).toThrow(/axis/)
    expect(() => cylinderContact(O, O, X, mul(X, 3))).toThrow(/rim/)
  })
  it('keeps five pads registered to a mounted prop through size, rotation and layer changes', () => {
    const p = example('bell').plan
    const sheet = comparisonSheet(p, 'grips')
    if (sheet.sheet?.kind !== 'compare') throw Error('Missing grip comparison')
    for (const v of [p, ...sheet.sheet.choices.map((c) => applyVariation(p, c))]) {
      const first = v.items[0]!
      if (first.type !== 'hand') throw Error('Expected a hand')
      first.scale = 1.22
      first.rotate = [53, 42, -17]
      first.at = [0.2, -0.1, 0]
      first.side = 'left'
      const { board: b } = prepareDrawing({ ...v, layers: ['landmarks'] })
      expect(b.report.checks.length).toBe(5)
      expect(b.report.checks.every((c) => c.cylinder && c.within)).toBe(true)
      expect(b.attachments.get('rod')!.get('origin')!.scale).toBeCloseTo(1.22 * first.grasp!.radius, 10)
    }
    expect(() => comparisonSheet(example('portrait').plan, 'grips')).toThrow(/grasp/)
  })
  it('checks the mounted item independently and fails after moving, shortening or rescaling it', () => {
    const p = example('bell').plan
    for (const change of [{ at: [0, 0, 0.25] }, { at: [21, 0, 0] }, { scale: 1.25 }]) {
      const { board: b } = prepareDrawing({
        ...p,
        layers: ['landmarks'],
        checks: p.checks!.map((c) => ({ ...c, show: true })),
        items: p.items.map((i) => (i.id === 'rod' ? { ...i, ...change } : i)),
      })
      const tests = b.report.checks
      expect(tests.every((c) => c.within === false)).toBe(true)
      if (change.scale) expect(tests.every((c) => c.cylinder!.clearance < 0)).toBe(true)
      else if (change.at![0]) expect(tests.every((c) => c.cylinder!.overhang > 0)).toBe(true)
      expect(b.marks.some((m) => m.id === 'check-grip-middle')).toBe(true)
    }
  })
  it('carries a level tube, keeps two feet down and reports a wrist rotation without losing contact', () => {
    const p: ConstructionPlan = example('carry').plan
    const first = p.items[0]!
    if (first.type !== 'figure') throw Error('Expected Oru')
    const read = () => prepareDrawing({ ...p, layers: ['gesture'] }).board.report
    const posed = read()
    expect(posed.checks.length).toBe(14)
    expect(posed.checks.every((c) => c.within)).toBe(true)
    expect(posed.controls['left-uniform']!.construction).toMatchObject({ fittedSections: 57 })
    expect(posed.controls['right-uniform']!.construction).toMatchObject({ fittedSections: 57 })
    first.rightArm!.wrist![2] += 18
    const turn = read()
    expect(turn.checks.filter((c) => !c.within).map((c) => c.id)).toEqual(['level'])
    expect(turn.checks.filter((c) => c.cylinder).length).toBe(5)
  })
})

describe('Construction | weights inside a contour', () => {
  const pixel = (x: number, y: number, q: number): Pixel => ({ p: [x, y], q, depth: -q })
  const triangle = (x: number, q: number, id = 'face'): Face => ({
    id,
    owner: 'actor',
    paint: '#e17835',
    area: 1,
    normal: Z,
    depth: -q,
    lo: [x - 0.5, -0.5],
    hi: [x + 0.5, 0.5],
    tri: [pixel(x - 0.5, -0.5, q), pixel(x + 0.5, -0.5, q), pixel(x, 0.5, q)],
  })
  it('divides a line exactly at a second crossing of the same surface, independently of other parts', () => {
    const track = [pixel(-0.9, 0, -2), pixel(0.9, 0, -2)]
    const vis = new Visibility([triangle(0, -4), triangle(-0.5, -3, 'other')])
    const inside = { host: 'face', trails: [] as P[][] }
    const ends = vis.stroke(track, 0.001, true, undefined, inside)
    expect(ends.length).toBe(2)
    expect(ends[0]!.at(-1)![0]).toBeCloseTo(-0.25, 10)
    expect(ends[1]![0]![0]).toBeCloseTo(0.25, 10)
    expect(inside.trails.length).toBe(1)
    expect(inside.trails[0]![0]![0]).toBeCloseTo(-0.25, 10)
    expect(inside.trails[0]!.at(-1)![0]).toBeCloseTo(0.25, 10)
  })
  it('preserves front occlusion and never counts the contour’s own adjacent triangles as backing', () => {
    const inside = { host: 'face', trails: [] as P[][] }
    const vis = new Visibility([triangle(0, -2), triangle(0.21, -1, 'cover')])
    const runs = vis.stroke([pixel(-0.8, 0, -2), pixel(0.8, 0, -2)], 0.0002, true, undefined, inside)
    expect(inside.trails).toHaveLength(0)
    expect(runs[0]!.at(-1)![0]).toBeCloseTo(-0.04, 10)
    expect(runs[1]![0]![0]).toBeCloseTo(0.46, 10)
  })
  it('has no collar seam across the facings in a raised collar and no loose neck mark', () => {
    const p = example('carry').plan
    const { board: b } = prepareDrawing(p)
    const ink = b.marks.filter((m) => m.owner === 'oru' && m.layer === 'ink')
    const collars = ink.filter((m) => m.id === 'collar')
    expect(collars).toHaveLength(1)
    const seam = collars[0]!.space!
    const a = seam[0]!,
      z = seam.at(-1)!
    expect(dist(b.cam.atDepth(a.p, a.depth), b.cam.atDepth(z.p, z.depth))).toBeGreaterThan(0.65)
    const throat = ink.filter((m) => m.id === 'throat-scm')
    expect(throat.length).toBeGreaterThan(0)
    expect(ink.some((m) => m.id === 'scm')).toBe(false)
    const neck = b.faces.filter((f) => f.id === 'oru-neck')
    for (const m of throat)
      for (const pt of m.space!) {
        // One triangle on the neck must contain this exact stroke point
        // in projected position AND reciprocal depth.
        const edge = (p: P, q: P, r: P) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0])
        const attached = neck.some((f) => {
          const [a, b, c] = f.tri
          const x = edge(b.p, c.p, pt.p) / f.area
          const y = edge(c.p, a.p, pt.p) / f.area
          const z = 1 - x - y
          return Math.min(x, y, z) > -1e-7 && Math.abs(pt.q - x * a.q - y * b.q - z * c.q) < 1e-7
        })
        expect(attached).toBe(true)
      }
  }, 15000)
})
