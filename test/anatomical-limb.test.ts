import { expect, it } from 'vitest'
import {
  inspectLimb, solveLimb, type LimbRequest, type LimbRig, type LimbSample,
} from '../src/characters/limb'

const rig: LimbRig = { socket: [0, 0], lengths: [3, 4], bend: -1, tolerance: 1e-6 }
const request: LimbRequest = {
  torso: { pivot: [0, 0], shift: [0, 0], rotation: 0 },
  frame: 0, goal: [5, 0],
}
function sample(r: LimbRig, q: LimbRequest): LimbSample {
  const { shoulder, elbow, wrist } = solveLimb(r, q)
  return { ...q, marks: { shoulder, elbow, lowerStart: elbow, wrist, handSocket: wrist } }
}

it('connects a translated, rotated shoulder and respects the selected bend side', () => {
  for (const bend of [-1, 1] as const) {
    const r: LimbRig = { ...rig, socket: [4, 2], bend }
    const q: LimbRequest = { ...request, goal: [10, 8],
      torso: { pivot: [1, 2], rotation: 90, shift: [4, 3] } }
    const pose = sample(r, q)
    expect(pose.marks.shoulder).toEqual([5, 8])
    expect(pose.marks.elbow[1]).toBeCloseTo(8 - bend * 2.4)
    expect(inspectLimb(r, [pose]).ok).toBe(true)
  }
})

it('preserves physical lengths under off-axis perspective and foreshortening', () => {
  // Depth 3 leaves 4 units of a 5-unit limb in the camera plane.
  const r: LimbRig = { ...rig, lengths: [5, 5], camera: { focal: 12, center: [1, 2] } }
  const q: LimbRequest = { ...request, goal: [8, 0], depth: [3, 0] }
  const pose = sample(r, q)
  expect(pose.marks.elbow[0]).toBeCloseTo(3.4)
  expect(pose.marks.elbow[1]).toBeCloseTo(.4)
  expect(inspectLimb(r, [pose]).ok).toBe(true)
  expect(inspectLimb(r, [{ ...pose, depth: [0, 0] }]).ok).toBe(false)
  const ortho = sample({ ...r, camera: undefined }, q)
  expect(ortho.marks.elbow).toEqual([4, 0])
})

it('reports the clamped tip and a missed goal without stretching the arm', () => {
  const q: LimbRequest = { ...request, goal: [9, 0] }
  expect(solveLimb(rig, q)).toMatchObject({ error: 2, reachable: false })
  expect(inspectLimb(rig, [sample(rig, q)]).issues).toEqual([
    { frame: 0, kind: 'missed-goal', error: 2 },
  ])
  const limited: LimbRig = { ...rig, limits: [-45, 0] }
  expect(solveLimb(limited, request).reachable).toBe(false)
  expect(inspectLimb(limited, [sample(rig, request)]).issues[0]?.kind).toBe('joint-limit')
})

it('catches detached sockets, independent paths, flipped elbows and hand slip', () => {
  const a = sample(rig, request)
  const b = sample({ ...rig, bend: 1 }, { ...request, frame: 1 })
  const c = sample(rig, { ...request, frame: 2 })
  c.marks.shoulder = [1, 0]
  c.marks.lowerStart = [0, 5]
  c.marks.wrist = [12, 0]
  c.marks.handSocket = [11, 0]
  const issues = inspectLimb(rig, [a, b, c]).issues
  expect(issues.map(i => i.kind)).toEqual([
    'bend-flip', 'shoulder-gap', 'elbow-gap', 'wrist-gap',
    'upper-length', 'lower-length', 'missed-goal',
  ])
  expect(issues[0]?.frame).toBe(1)
  expect(() => inspectLimb(rig, [a, c])).toThrow(/consecutive/)
})

it('rejects ambiguous depth, reversed limits and invalid numbers', () => {
  expect(() => solveLimb(rig, { ...request, depth: [3, 1] })).toThrow(/collapses/)
  expect(() => solveLimb({ ...rig, camera: { center: [0, 0], focal: 1 } },
    { ...request, depth: [-1, 0] })).toThrow(/camera/)
  expect(() => solveLimb({ ...rig, limits: [20, 10] }, request)).toThrow()
  expect(() => solveLimb({ ...rig, limits: [10, 20] }, request)).toThrow()
  expect(() => solveLimb(rig, { ...request, goal: [NaN, 0] })).toThrow()
})
