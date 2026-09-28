import { describe, it, expect } from 'vitest'
import { summarizeEvidence, samePose } from '../src/motion/agent-evidence'
import type { PoseEvidence } from '../src/motion/agent-evidence'
const rest: PoseEvidence = {
  time: 0,
  parts: {
    arm: [
      { x: 0, y: 0 },
      { x: 10, y: 0 },
    ],
  },
  joints: { shoulder: { part: { x: 0, y: 0 }, anchor: { x: 0, y: 0 } } },
}
describe('agent capture evidence', () => {
  it('measures fixed-landmark travel and distinguishes a detached joint', () => {
    const frame: PoseEvidence = {
      time: 1,
      parts: {
        arm: [
          { x: 0, y: 0 },
          { x: 0, y: 10 },
        ],
      },
      joints: { shoulder: { part: { x: 0, y: 0 }, anchor: { x: 0, y: 0 } } },
    }
    expect(
      summarizeEvidence(rest, [frame]).travel[0]!.maxDisplacementPx,
    ).toBeCloseTo(Math.sqrt(200))
    expect(summarizeEvidence(rest, [frame]).joints[0]!.maxExcessGapPx).toBe(0)
    frame.joints.shoulder!.part.y = 4
    expect(summarizeEvidence(rest, [frame]).joints[0]!.maxExcessGapPx).toBe(4)
  })
  it('keeps an existing rest gap visible rather than claiming connected joints', () => {
    const source = structuredClone(rest)
    source.joints.shoulder!.part.x = 5
    const summary = summarizeEvidence(source, [source])
    expect(summary.joints[0]).toEqual({
      id: 'shoulder',
      restGapPx: 5,
      maxGapPx: 5,
      maxExcessGapPx: 0,
    })
  })
  it('compares the same targets, landmarks and joints within numeric tolerance', () => {
    const copy = structuredClone(rest)
    copy.parts.arm![0]!.x += 1e-7
    expect(samePose(rest, copy)).toBe(true)
    copy.parts.arm![0]!.x = 2
    expect(samePose(rest, copy)).toBe(false)
    delete copy.parts.arm
    expect(samePose(rest, copy)).toBe(false)
  })
})
