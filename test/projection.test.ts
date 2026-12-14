import { describe, expect, it } from 'vitest'
import {
  cameraAxes,
  focalFromFov,
  fovFromFocal,
  groundPoint,
  lensSchema,
  project,
  unproject,
  type Lens,
  type V3,
} from '../src/film/projection'

const stage: Lens = {
  position: [483, 209, 0],
  yaw: 0,
  pitch: 0,
  roll: 0,
  focal: 900,
  principal: [483, 209],
  near: 1,
}
const tilted: Lens = {
  ...stage,
  position: [317, 185, 33],
  yaw: 14,
  pitch: 8,
  roll: -6,
  principal: [456, 287],
  focal: 1010,
}
function close(actual: number[], expected: number[]) {
  expect(actual.length).toBe(expected.length)
  expected.forEach((v, i) => expect(actual[i]).toBeCloseTo(v, 8))
}

describe('Stage camera', () => {
  it('preserves M49 drawing units at the reference depth and scales with reciprocal depth', () => {
    const near = project(stage, [245, 466, 900])
    expect(near).toEqual({ point: [245, 466], scale: 1, depth: 900 })
    const far = project(stage, [245, 466, 1800])
    expect(far).toEqual({ point: [364, 337.5], scale: 0.5, depth: 1800 })
    expect(project(stage, [483, 209, 9]).point).toEqual(stage.principal)
    expect(project(stage, [-55, 100, 900]).point).toEqual([-55, 100])
  })
  it('separates dolly motion from an optical zoom at matching foreground size', () => {
    const dolly: Lens = { ...stage, position: [483, 209, 180] }
    const zoom = { ...stage, focal: 1125 }
    const front: V3 = [300, 300, 900],
      rear: V3 = [300, 300, 2700]
    expect(project(dolly, front).point).toEqual(project(zoom, front).point)
    expect(project(dolly, rear).scale).toBeLessThan(project(zoom, rear).scale)
    const truck: Lens = { ...stage, position: [493, 209, 0] }
    expect(
      project(stage, front).point[0] - project(truck, front).point[0],
    ).toBe(10)
    expect(
      project(stage, rear).point[0] - project(truck, rear).point[0],
    ).toBeCloseTo(10 / 3)
  })
  it('maps the signed camera axes and roll in SVG coordinates', () => {
    close(cameraAxes({ ...stage, yaw: 90 }).forward, [1, 0, 0])
    close(cameraAxes({ ...stage, pitch: 90 }).forward, [0, 1, 0])
    close(cameraAxes({ ...stage, roll: 90 }).right, [0, 1, 0])
    close(project({ ...stage, roll: 90 }, [583, 209, 900]).point, [483, 109])
    const { right, down, forward } = cameraAxes(tilted)
    const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
    close(
      [dot(right, down), dot(right, forward), dot(down, forward)],
      [0, 0, 0],
    )
    close(
      [dot(right, right), dot(down, down), dot(forward, forward)],
      [1, 1, 1],
    )
  })
  it('round trips a moving off-axis lens, including points outside the view box', () => {
    for (const p of [
      [710, 466, 1120],
      [244, 187, 592],
      [-342, 206, 1364],
    ] as V3[]) {
      const shot = project(tilted, p)
      close(unproject(tilted, shot.point, shot.depth), p)
    }
  })
  it('recovers the floor in a tilted camera and rejects rays without a visible intersection', () => {
    const boot: V3 = [368, 466, 817]
    close(groundPoint(tilted, project(tilted, boot).point, 466), boot)
    close(groundPoint(stage, [245, 466], 466), [245, 466, 900])
    expect(() => groundPoint(stage, [315, 209], 466)).toThrow(/parallel/)
    expect(() => groundPoint(stage, [483, 200], 466)).toThrow(/near plane/)
    expect(() => groundPoint(stage, [483, 466], 209)).toThrow(/near plane/)
  })
  it('clips by camera depth even when a point has positive world Z', () => {
    const side: Lens = { ...stage, yaw: 90 }
    expect(() => project(side, [450, 466, 900])).toThrow(/near plane/)
    for (const depth of [-1, 0, 1]) {
      expect(() => project(stage, [100, 200, depth])).toThrow(/near plane/)
      expect(() => unproject(stage, [100, 200], depth)).toThrow(/near plane/)
    }
    expect(() => project(stage, [NaN, 200, 800])).toThrow()
    expect(() => unproject(stage, [Infinity, 200], 800)).toThrow()
  })
  it('converts a horizontal field of view to focal length in the same units as the viewport', () => {
    expect(focalFromFov(960, 90)).toBeCloseTo(480)
    for (const w of [960, 1920])
      for (const angle of [12, 65, 135])
        expect(fovFromFocal(w, focalFromFov(w, angle))).toBeCloseTo(angle, 9)
    for (const invalid of [0, -1, 180, NaN, Infinity])
      expect(() => focalFromFov(960, invalid)).toThrow()
    expect(() => fovFromFocal(0, 900)).toThrow()
    expect(() => fovFromFocal(960, -1)).toThrow()
  })
  it('requires an explicit valid lens and rejects ambiguous camera fields', () => {
    expect(lensSchema.parse(stage)).toEqual(stage)
    for (const patch of [
      { position: [1, 2] },
      { principal: [0, Infinity] },
      { pitch: NaN },
      { near: 0 },
      { focal: 0 },
      { focal: -1 },
      { fov: 45 },
    ]) {
      expect(lensSchema.safeParse({ ...stage, ...patch }).success).toBe(false)
    }
  })
})
