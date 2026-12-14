import { describe, expect, it } from 'vitest'
import { project, type Lens, type V3 } from '../src/film/projection'
import type { Point } from '../src/motion/spaces'
import {
  card,
  onCard,
  propFace,
  segment,
  solveSpatialChain,
} from '../src/spatial/geometry'

const lens: Lens = {
  position: [0, 0, 0],
  principal: [320, 180],
  focal: 800,
  near: 1,
  yaw: 0,
  pitch: 0,
  roll: 0,
}
function close(actual: number[], expected: number[]) {
  expect(actual.length).toBe(expected.length)
  expected.forEach((v, i) => expect(actual[i]).toBeCloseTo(v, 8))
}
const distance = (a: V3, b: V3) =>
  Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])

describe('Spatial artwork anchors', () => {
  it('aligns both handles through a 30 degree turn, including a second layer behind the front', () => {
    const center: V3 = [23, 42, 800]
    const pair: Point[] = [
      [-60, 0],
      [60, 0],
    ]
    for (const thickness of [0, 18]) {
      const face = propFace(lens, center, 30, 0, pair, thickness)
      const cos = Math.sqrt(3) / 2
      expect(face.order).toBeCloseTo(-(800 + thickness * cos))
      for (const p of pair) {
        // Compute each perspective divide independently of the drawing transform.
        const depth = 800 - p[0] / 2 + thickness * cos
        const x = 23 + p[0] * cos + thickness / 2
        close(onCard(face, p), [
          320 + (800 * x) / depth,
          180 + (800 * 42) / depth,
        ])
      }
    }
  })
  it('keeps a single off-center socket fixed when the prop and lens both turn', () => {
    const camera = { ...lens, yaw: 7, pitch: -3, roll: 12 }
    const anchor: Point = [-43, 17]
    const face = propFace(camera, [42, 35, 830], -30, 90, [anchor])
    const expected = project(camera, [
      42 - 17,
      35 - (43 * Math.sqrt(3)) / 2,
      830 - 43 / 2,
    ])
    close(onCard(face, anchor), expected.point)
  })
  it('maps diagonal and vertical pairs even when the footprint is off axis', () => {
    const handles: Point[][] = [
      [
        [17, -30],
        [17, 12],
      ],
      [
        [-51, 10],
        [39, -18],
      ],
      [
        [9, 35],
        [-39, 22],
      ],
    ]
    for (const pair of handles) {
      const face = propFace(lens, [-22, 81, 770], 45, 30, pair)
      for (const p of pair) {
        const depth = 770 - p[0] / Math.SQRT2
        const x = -22 + p[0] * Math.sqrt(3 / 8) - p[1] * 0.5
        const y = 81 + p[0] * Math.sqrt(1 / 8) + p[1] * Math.sqrt(3 / 4)
        close(onCard(face, p), [
          320 + (800 * x) / depth,
          180 + (800 * y) / depth,
        ])
      }
    }
  })
  it('preserves camera-facing art proportions across a lens roll', () => {
    const actor = card({ ...lens, roll: 20 }, [0, 0, 1000], 0.75, 50)
    expect(actor.rotation).toBe(30)
    expect(actor.sx).toBeCloseTo(0.6)
    expect(actor.sy).toBeCloseTo(0.6)
    close(onCard(actor, [10, 0]), [320 + 3 * Math.sqrt(3), 183])
  })
  it('rejects a handle crossing the near plane and an edge-on prop', () => {
    const pair: Point[] = [
      [-40, 0],
      [40, 0],
    ]
    expect(() => propFace(lens, [0, 0, 10], 30, 0, pair)).toThrow(/near plane/)
    expect(() => card(lens, [0, 0, 1])).toThrow(/near plane/)
    expect(() => propFace(lens, [0, 0, 800], 90, 0, pair)).toThrow(/edge on/)
  })
})

describe('Spatial limb geometry', () => {
  it('keeps both physical lengths during a reach in depth and a straight axial reach', () => {
    const root: V3 = [11, 19, 800]
    for (const goal of [
      [55, 70, 763],
      [-33, 8, 872],
      [11, 19, 880],
    ] as V3[]) {
      const { joint, tip, error } = solveSpatialChain(root, goal, [62, 50], 1)
      expect(distance(root, joint)).toBeCloseTo(62, 9)
      expect(distance(joint, tip)).toBeCloseTo(50, 9)
      close(tip, goal)
      expect(error).toBeLessThan(1e-9)
    }
  })
  it('reflects the elbow across the 3D reach axis when bend changes sign', () => {
    const root: V3 = [0, 0, 800],
      goal: V3 = [60, 0, 880]
    const a = solveSpatialChain(root, goal, [60, 60], 1)
    const b = solveSpatialChain(root, goal, [60, 60], -1)
    close(a.joint, [30, -Math.sqrt(1100), 840])
    close(b.joint, [30, Math.sqrt(1100), 840])
    close(a.tip, b.tip)
  })
  it('reports the real shortfall outside the reachable shell and respects joint limits', () => {
    const root: V3 = [0, 0, 800]
    const far = solveSpatialChain(root, [160, 0, 920], [60, 40], -1)
    expect(far.error).toBeCloseTo(100)
    close(far.tip, [80, 0, 860])
    expect(
      solveSpatialChain(root, [0, 0, 805], [60, 40], -1).error,
    ).toBeCloseTo(15)
    const locked = solveSpatialChain(root, [0, 30, 840], [60, 40], 1, [0, 0])
    expect(locked.error).toBeCloseTo(50)
    close(locked.tip, [0, 60, 880])
  })
  it('shortens the visible segment along its length and keeps the projected wrist attached', () => {
    // A 30-40-50 forearm reaches toward the camera.
    const a = project(lens, [0, 0, 800]),
      b = project(lens, [30, 0, 760])
    const part = segment(a.point, b.point, 50, a.scale, -780)
    expect(part.sy).toBeCloseTo((0.6 * 800) / 760)
    expect(part.sx).toBe(1)
    close(onCard(part, [0, 50]), b.point)
    expect(() => segment(a.point, a.point, 50, 1, -780)).toThrow(/replacement/)
  })
})
