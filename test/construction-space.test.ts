import { describe, it, expect } from 'vitest'
import { lengthenLens } from '../src/construction/alignment'
import { registerUnderlay, matchConstruction, type Underlay } from '../src/construction/registration'
import {
  camera,
  type V,
  type P,
  dot,
  norm,
  sub,
  dist,
  turn,
  mirror,
  hinge,
  X,
  Y,
  O,
  distance2,
  det,
} from '../src/construction/space'
import {
  ellipseInSquare,
  planeMap,
  divideRectangle,
  matchUnderlay,
  brewer,
  transferHeight,
  planeSquare,
  station,
  intersection,
  type Quad,
} from '../src/construction/draft'
import {
  Visibility,
  substantial,
  hiddenInterval,
  face,
  viewport,
  type Tri,
} from '../src/construction/visibility'
import { fillet } from '../src/construction/forms'
import { condition, castPoint } from '../src/construction/media'

describe('Construction | independent projection checks', () => {
  const corners: V[] = [
    [-1, 0, -1],
    [1, 0, -1],
    [1, 0, 1],
    [-1, 0, 1],
  ]
  for (const projection of ['perspective', 'orthographic', 'curvilinear'] as const) {
    it('round-trips tilted, shifted ' + projection + ' cameras and ground picks', () => {
      for (const azimuth of [-120, -24, 0, 69, 130]) {
        const c = camera({
          projection,
          azimuth,
          roll: 12,
          elevation: 18,
          shift: [0.13, -0.25],
          target: [0.3, 0.2, 0.4],
        })
        for (const p of corners) {
          const q = c.project(p)
          expect(dist(c.atDepth(q.p, q.depth), p)).toBeLessThan(1e-9)
          expect(dist(c.planePoint(q.p, O, Y), p)).toBeLessThan(1e-9)
        }
      }
    })
  }
  it('reduces depth exaggeration without moving any mark on the target plane', () => {
    const a = camera({
      azimuth: 45,
      elevation: -6,
      roll: 13,
      distance: 7,
      fov: 48,
      shift: [-0.13, 0.07],
      target: [0.38, 0.41, -0.16],
    })
    const b = camera(lengthenLens(a.view, 2.25))
    expect(b.view.distance).toBeCloseTo(15.75)
    expect(b.view.fov).toBeLessThan(a.view.fov)
    const p = a.atDepth([0.72, 0.35], 7)
    expect(distance2(a.plot(p), b.plot(p))).toBeLessThan(1e-9)
    for (const x of [-0.98, 0.13, 0.95])
      for (const y of [-0.62, 0.49, 0.87]) {
        const mark = a.atDepth([x, y], a.view.distance)
        expect(distance2(b.plot(mark), [x, y])).toBeLessThan(1e-9)
      }
    const near = a.atDepth([0.67, 0.12], 4)
    expect(distance2(b.plot(near), b.view.shift)).toBeLessThan(distance2(a.plot(near), a.view.shift))
    expect(() => lengthenLens(a.view, 1)).toThrow(/factor/)
    expect(() => lengthenLens({ ...a.view, projection: 'orthographic' })).toThrow(/perspective/)
    expect(() => lengthenLens(a.view, 1000)).toThrow(/range/)
  })
  it('recovers an oblique photo underlay and the height on a second ground point', () => {
    const c = camera({ elevation: 21, azimuth: 56, roll: -17, fov: 58, shift: [0.15, -0.1] })
    const [a, b, d, e] = corners.map(c.plot) as Quad
    const match = matchUnderlay(
      [
        [a, b],
        [e, d],
      ],
      [
        [a, e],
        [b, d],
      ],
      c.view.shift,
    )
    expect(match.elevation).toBeCloseTo(21, 8)
    expect(match.roll).toBeCloseTo(-17, 8)
    expect(match.fov).toBeCloseTo(58, 8)
    const scale = transferHeight(c, a, c.plot([-1, 2.6, -1]), d)
    expect(distance2(scale.point, c.plot([1, 2.6, 1]))).toBeLessThan(1e-9)
    expect(scale.height).toBeCloseTo(2.6, 7)
    const square = planeSquare(c, a, b, O, Y, -1)
    expect(distance2(square[2], d)).toBeLessThan(1e-8)
  })
  it('keeps a true diagonal, odd divisions, repeats and reflections in world units', () => {
    const c = camera({ elevation: 19, azimuth: 11 })
    const q = corners.map(c.plot) as Quad
    const f = planeMap(q),
      d = divideRectangle(q, 7, 5, 2)
    expect(distance2(f.center, c.plot(O))).toBeLessThan(1e-9)
    d.across.forEach(([a, b], i) => {
      expect(distance2(a, c.plot([-1 + (i * 2) / 7, 0, -1]))).toBeLessThan(1e-8)
      expect(distance2(b, c.plot([-1 + (i * 2) / 7, 0, 1]))).toBeLessThan(1e-8)
    })
    const pt = c.plot([0.43, 0, -0.28])
    expect(distance2(f.reflect(pt, 'u', 0.5), c.plot([-0.43, 0, -0.28]))).toBeLessThan(1e-9)
    expect(distance2(f.reflect(f.reflect(pt, 'v'), 'v'), pt)).toBeLessThan(1e-9)
    expect(station(camera({ azimuth: 0, elevation: 0 })).axes[0]!.kind).toBe('parallel')
    expect(
      planeMap([
        [0, 0],
        [1, 0],
        [1, 1],
        [0, 1],
      ]).v.kind,
    ).toBe('parallel')
    expect(() => planeMap([q[0], q[2], q[1], q[3]])).toThrow(/convex/)
  })
  it('builds both off-page fans using just local ratios', () => {
    const grid = brewer(
      [
        [0, -0.7],
        [0, 0.15],
      ],
      [
        [0.72, -0.5],
        [0.72, 0.18],
      ],
      [-0.6, -0.55],
      7,
    )
    expect(grid.horizon).toBeCloseTo(0.3)
    for (const [i, j] of [
      [0, 1],
      [1, 2],
    ] as const) {
      const ray = (k: number): [P, P] => [grid.rays[k]![i], grid.rays[k]![j]]
      const vp = intersection(ray(0), ray(7))
      expect(vp.kind).toBe('finite')
      if (vp.kind === 'finite') {
        expect(Math.abs(vp.point[0])).toBeGreaterThan(1)
        for (let k = 1; k < 7; k++) expect(det(...ray(k), vp.point)).toBeCloseTo(0, 8)
      }
    }
  })
  it('fits the conic and separates hub from ellipse center at all 4 tangencies', () => {
    const c = camera({ elevation: 31, azimuth: -46, distance: 4 })
    const q = corners.map(c.plot) as Quad,
      e = ellipseInSquare(q)
    expect(e.offset).toBeGreaterThan(0.01)
    expect(distance2(e.hub, c.plot(O))).toBeLessThan(1e-8)
    const angle = (e.angle * Math.PI) / 180,
      u = Math.cos(angle),
      v = Math.sin(angle)
    for (let i = 0; i < 100; i++) {
      const theta = (i * Math.PI) / 50,
        p = c.plot([Math.cos(theta), 0, Math.sin(theta)])
      const [x, y] = [p[0] - e.center[0], p[1] - e.center[1]]
      expect(((u * x + v * y) / e.major) ** 2 + ((u * y - v * x) / e.minor) ** 2).toBeCloseTo(1, 7)
      expect(distance2(e.at(i / 100), p)).toBeLessThan(1e-7)
    }
    e.touch.forEach((p, i) => expect(det(q[(i + 3) % 4]!, q[i]!, p)).toBeCloseTo(0, 8))
  })
  it('keeps hinge radii, mirrored depth and a tangent circular fillet', () => {
    const normal = turn(X, Y, 37),
      a: V = [1, 2, 3],
      b: V = [2, 4, 6]
    expect(dist(a, hinge(b, a, normal, 47))).toBeCloseTo(dist(a, b), 9)
    expect(dist(mirror(mirror(a, b, normal), b, normal), a)).toBeLessThan(1e-8)
    const f = fillet(X, O, [0, 1, 1], 0.45)
    expect(dot(sub(f.start, f.center), X)).toBeCloseTo(0)
    for (const p of f.points) expect(dist(p, f.center)).toBeCloseTo(0.45, 9)
    expect(() => fillet(X, O, Y, 2)).toThrow(/fit/)
  })
})
describe('Construction | vector occlusion and tone', () => {
  const c = camera({ projection: 'orthographic', span: 2, azimuth: 0, elevation: 0 })
  const occluder = ([a, b, d]: [V, V, V]) =>
    face(c, a, b, d, [a, b, d].map(c.project) as Tri, 'test', 'face', '#ffffff')!
  it('clips exactly to the front half of a line crossing an occluder', () => {
    const f = occluder([
      [-0.5, -0.5, 0],
      [0.5, -0.5, 0],
      [0, 0.5, 0],
    ])
    const a = c.project([-1, 0, -1]),
      b = c.project([1, 0, 1])
    expect(hiddenInterval(a, b, f)).toEqual([0.375, 0.5])
    expect(new Visibility([f]).visible(a, b, 0)).toEqual([
      [0, 0.375],
      [0.5, 1],
    ])
    expect(viewport([-3, 0], [9, 0])).toEqual([
      [-1, 0],
      [1, 0],
    ])
  })
  it('keeps the same visible intervals and painted cuts on both sides of dense grid boundaries', () => {
    const tri = (x: number, y: number, z: number, r = 0.0015) =>
      occluder([
        [x - r, y - r, z],
        [x + r, y - r, z],
        [x, y + r, z],
      ])
    const cluster = Array.from({ length: 512 }, (_, k) =>
      tri(0.004 + 0.002 * (k % 16), 0.003 + 0.002 * (Math.floor(k / 16) % 16), -2),
    )
    const front = tri(1 / 48, 1 / 48, 0.15, 0.0043)
    const sparse = new Visibility([front]),
      dense = new Visibility([front, ...cluster])
    for (const shift of [-0.00001, 0, 0.00001]) {
      const y = 1 / 48 + shift
      const a = c.project([0.012, y, 0]),
        b = c.project([0.031, y, 0])
      expect(dense.visible(a, b, 0)).toEqual(sparse.visible(a, b, 0))
      const base = tri(0.022, y, 0, 0.006)
      expect(dense.patches(base)).toEqual(sparse.patches(base))
      const crossing = occluder([
        [0.015, y - 0.003, -0.2],
        [0.028, y - 0.003, 0.4],
        [0.022, y + 0.004, 0],
      ])
      expect(dense.contacts(crossing, true)).toEqual(sparse.contacts(crossing, true))
    }
  })
  it('preserves analytically known hole areas when many foreground cuts share one large face', () => {
    // The base covers the page. A regular field of disjoint triangles
    // should remove exactly their combined area, including on bin edges.
    const base = occluder([
      [-4, -4, 0],
      [4, -4, 0],
      [0, 6, 0],
    ])
    const masks = Array.from({ length: 120 }, (_, i) => {
      const x = ((i % 12) - 5.5) / 6,
        y = (Math.floor(i / 12) - 4.5) / 5
      return occluder([
        [x - 0.04, y - 0.06, 1],
        [x + 0.04, y - 0.06, 1],
        [x, y + 0.06, 1],
      ])
    })
    const area = (poly: P[]) =>
      Math.abs(poly.reduce((a, p, j) => a + det([0, 0], p, poly[(j + 1) % poly.length]!), 0)) * 0.5
    const behind = occluder([
      [-1, -1, -1],
      [1, -1, -1],
      [0, 1, -1],
    ])
    for (const order of [
      masks,
      [...masks].reverse(),
      [...masks, ...Array.from({ length: 420 }, () => behind)],
    ]) {
      const parts = new Visibility([base, behind, ...order]).patches(base)
      expect(parts.length).toBeGreaterThan(32)
      expect(parts.reduce((n, p) => n + area(p), 0)).toBeCloseTo(4 - (120 * 0.08 * 0.12) / 2, 8)
    }
  })
  it('removes fully hidden faces and zero-area remnants before any stroke', () => {
    const t = (z: number) =>
      occluder([
        [-0.4, -0.4, z],
        [0.6, -0.4, z],
        [0, 0.6, z],
      ])
    const a = t(0),
      b = t(0.2),
      v = new Visibility([a, b])
    expect(v.patches(a)).toHaveLength(0)
    expect(v.patches(b)).toHaveLength(1)
    expect(
      substantial([
        [-0.2, -0.2],
        [0.4, 0.4],
        [0.400000001, 0.4],
      ]),
    ).toBe(false)
  })
  it('respects key, core, contact, reflected light and planar shadow projection', () => {
    expect(condition(Y, Y, Y)).toBe('highlight')
    expect(condition(X, Y, Y)).toBe('core')
    expect(condition(norm([0, -1, 0.1]), Y, Y)).toBe('reflected')
    expect(condition(Y, Y, Y, true)).toBe('accent')
    expect(castPoint([1, 3, 1], [-1, 1, 0], 0)).toEqual([4, 0, 1])
    expect(() => castPoint(O, X, 0)).toThrow(/above/)
  })
})

describe('Construction | recover a measured scene', () => {
  function scene(angle: number) {
    const c = camera({
      azimuth: angle,
      roll: -10,
      elevation: 16,
      distance: 12,
      target: [0.5, 0.3, -0.7],
      shift: [0.1, 0.04],
      fov: 58,
    })
    const [a, b, d, e] = [O, [2, 0, 0] as V, [2, 0, 2] as V, [0, 0, 2] as V].map(c.plot) as Quad
    const item: Underlay = {
      type: 'underlay',
      id: 'view',
      familyX: [
        [a, b],
        [e, d],
      ],
      familyZ: [
        [a, e],
        [b, d],
      ],
      principal: c.view.shift,
      reference: { image: [a, b], from: O, to: [2, 0, 0] },
      verify: [{ line: [c.plot([0.5, 0, 0.5]), c.plot([0.5, 1, 0.5])], axis: 'y' }],
    }
    return { item, c }
  }
  it('resolves both possible turns from an oriented edge and places the eye at scale', () => {
    for (const turn of [-165, -69, -31, 44, 71, 113, 167]) {
      const { item, c } = scene(turn)
      const m = registerUnderlay(item)
      expect(m.ambiguous).toBe(false)
      expect(m.view.azimuth).toBeCloseTo(turn, 8)
      expect(dist(m.position!.eye, c.eye)).toBeLessThan(1e-7)
      expect(m.verification[0]!.degrees).toBeLessThan(1e-7)
      const plan = { camera: { projection: 'orthographic' as const, azimuth: 1 }, items: [item] }
      const matched = matchConstruction(plan)
      expect(matched.camera?.projection).toBe('perspective')
      expect(plan.camera.azimuth).toBe(1)
      const p: V = [0.2, 2, -0.6]
      expect(distance2(camera(matched.camera).plot(p), c.plot(p))).toBeLessThan(1e-7)
    }
  })
  it('does not use a verification line during fitting and reveals a bad reference', () => {
    const { item } = scene(22)
    const expected = registerUnderlay(item)
    item.verify![0]!.line[0][0] += 0.04
    const noisy = registerUnderlay(item)
    expect(noisy.view).toEqual(expected.view)
    expect(noisy.verification[0]!.degrees).toBeGreaterThan(1)
    item.reference!.image = [item.familyX[0][0], [item.familyX[0][1][0], item.familyX[0][1][1] + 0.01]]
    expect(registerUnderlay(item).position!.reprojection).toBeGreaterThan(0.002)
  })
  it('retains the ambiguity without an oriented horizontal reference and rejects degenerate cases', () => {
    const { item, c } = scene(62)
    item.reference = { image: [c.plot(O), c.plot(Y)], from: O, to: Y }
    expect(registerUnderlay(item).ambiguous).toBe(true)
    item.reference = undefined
    expect(registerUnderlay(item).ambiguous).toBe(true)
    item.reference = { image: [c.plot(O), c.plot(O)], from: O, to: X }
    expect(() => registerUnderlay(item)).toThrow(/reference/)
    expect(() => matchConstruction({ items: [item, item] })).toThrow(/one underlay/)
    expect(() => matchConstruction({ items: [item] }, 'unknown')).toThrow(/one underlay/)
  })
})
