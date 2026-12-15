import { it, expect } from 'vitest'
import {
  bakeTurn,
  parseTurn,
  turnAt,
  inbetweenViews,
} from '../src/characters/turn'
import { emptyMotion, compileMotion, parseProject } from '../src/motion/core'
import { fingerprint } from '../src/film/continuity/schema'
function fixture() {
  const source =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><g id="body"/><g id="arm"/><g id="face"><g id="front"><g id="ah"/><g id="stop"/></g><g id="side"><g id="ah-side"/><g id="stop-side"/></g></g></svg>'
  const base = parseProject({
    version: 1,
    asset: { kind: 'svg', source },
    source: { kind: 'svg', text: source },
    motion: {
      ...emptyMotion(),
      tracks: ['body', 'arm'].map((target, i) => ({
        id: target,
        target,
        property: 'paintOrder',
        keys: [
          { time: 0, value: 10 + i },
          { time: 4 / 24, value: 6 + i },
        ],
      })),
    },
  })
  const turn = parseTurn({
    version: 1,
    artHash: fingerprint(source),
    fps: 24,
    frames: 7,
    axes: [
      {
        id: 'head',
        keys: [
          { frame: 0, yaw: 0, ease: 'linear' },
          { frame: 4, yaw: 90 },
          { frame: 6, yaw: 0 },
        ],
        views: [
          { yaw: 0, target: 'front', stack: ['body', 'arm'] },
          { yaw: 90, target: 'side', stack: ['arm', 'body'] },
        ],
      },
    ],
    exposures: [
      {
        id: 'lips',
        axis: 'head',
        keys: [
          { frame: 0, value: 'still' },
          { frame: 1, value: 'open' },
          { frame: 5, value: 'still' },
        ],
        drawings: [
          { value: 'open', targets: ['ah', 'ah-side'] },
          { value: 'still', targets: ['stop', 'stop-side'] },
        ],
      },
    ],
  })
  return { base, turn }
}
it('holds a vowel across a profile, retains moving depth ranks and reverses exactly', () => {
  const { base, turn } = fixture()
  const { project, report } = bakeTurn(base, turn)
  const motion = compileMotion(project.motion)
  for (const f of [6, 3, 2, 0, 4, 1, 3, 6]) {
    const values = new Map(
      motion.sample(f / 24).map((s) => [s.target, s.value]),
    )
    const side = f === 3 || f === 4
    expect(values.get('front')).toBe(+!side)
    expect(values.get('side')).toBe(+side)
    expect(values.get('arm')).toBe((f < 4 ? 10 : 6) + Number(!side))
    expect(values.get(side ? 'ah-side' : 'ah')).toBe(+(f > 0 && f < 5))
  }
  expect(report.switches.map((s) => s.frame)).toEqual([3, 5])
  expect(base.motion.tracks).toHaveLength(2)
  expect(bakeTurn(base, turn).report.revision).toBe(report.revision)
})
it('uses the earlier drawing at a midpoint and respects held yaw', () => {
  const a = fixture().turn.axes[0]!
  expect(turnAt(a, 2).view.target).toBe('front')
  a.keys[0]!.ease = 'hold'
  expect(turnAt(a, 3).angle).toBe(0)
  expect(turnAt(a, 4).angle).toBe(90)
})
it('retimes the head without moving a mouth cue', () => {
  const { base, turn } = fixture()
  const original = bakeTurn(base, turn)
  turn.axes[0]!.keys[1]!.frame = 2
  const revised = bakeTurn(base, turn)
  expect(revised.report.switches[0]!.frame).toBe(2)
  expect(revised.report.samples.map((s) => s.exposures)).toEqual(
    original.report.samples.map((s) => s.exposures),
  )
  expect(revised.report.revision).not.toBe(original.report.revision)
})
it('rejects stale art, conflicting tracks, incorrect coverage and invalid timing', () => {
  const { base, turn } = fixture()
  expect(() => bakeTurn(base, { ...turn, artHash: 'f'.repeat(64) })).toThrow(
    /artwork/,
  )
  expect(() => bakeTurn(bakeTurn(base, turn).project, turn)).toThrow(
    /visibility/,
  )
  const key = turn.axes[0]!.keys[1]!
  key.yaw = 110
  expect(() => bakeTurn(base, turn)).toThrow(/angle coverage/)
  key.yaw = 60
  key.frame = 0
  expect(() => bakeTurn(base, turn)).toThrow(/increasing/)
})
it('requires the same stack members and unique active depth values', () => {
  const { base, turn } = fixture()
  const view = turn.axes[0]!.views[0]!
  view.stack.pop()
  expect(() => bakeTurn(base, turn)).toThrow(/same layers/)
  view.stack.push('arm')
  base.motion.tracks[0]!.keys[1]!.value = 7
  expect(() => bakeTurn(base, turn)).toThrow(/Ambiguous/)
})
it('rejects a missing lip or a drawing on the opposite side', () => {
  const { base, turn } = fixture()
  const d = turn.exposures[0]!.drawings[0]!
  d.targets.reverse()
  expect(() => bakeTurn(base, turn)).toThrow(/wrong view/)
  d.targets.pop()
  expect(() => bakeTurn(base, turn)).toThrow(/Incomplete/)
})
it('rejects unknown and repeated views and missing mouth cues', () => {
  const { base, turn } = fixture()
  const a = turn.axes[0]!,
    v = a.views[1]!
  v.target = 'absent'
  expect(() => bakeTurn(base, turn)).toThrow(/Invalid turn group/)
  v.target = 'front'
  expect(() => bakeTurn(base, turn)).toThrow(/visibility/)
  v.target = 'side'
  turn.exposures[0]!.keys[0]!.value = 'absent'
  expect(() => bakeTurn(base, turn)).toThrow(/exposure/)
})

it('preserves construction landmarks and bounds the yaw gap on each side of profile', () => {
  const angles = inbetweenViews([-8, 0, 68, 90, 106], 3)
  expect(angles).toEqual(expect.arrayContaining([-8, 0, 68, 90, 106]))
  for (let i = 1; i < angles.length; i++)
    expect(angles[i]! - angles[i - 1]!).toBeLessThanOrEqual(3.000001)
  for (const fn of [
    () => inbetweenViews([0, 0], 1),
    () => inbetweenViews([0, 1], 0),
    () => inbetweenViews([0, 60], 0.01),
  ])
    expect(fn).toThrow()
})
