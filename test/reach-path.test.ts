import { describe, expect, it } from 'vitest'
import {
  planReachPath,
  pathSampler,
  progress,
  reachEdits,
  reachRig,
  segmentSchema,
} from '../src/motion/reach-path'
import {
  control,
  switchTakes,
  keyTrack,
  channel,
  contacts,
  artwork,
  replaceArt,
} from '../scripts/performance/switch.mts'
import { buildTake } from '../scripts/review/reach-session'
import spec from '../examples/performance/phase-7/switch/rig.json'
import change from '../examples/performance/phase-7/switch/arcs.json'

const rig = reachRig.parse(spec)
const edits = reachEdits.parse(change)
const source = control()
const reference = switchTakes(source)
source.projects.bridge = reference.rest
const rest = source.projects.bridge!
const empty = { version: 1, segments: [] }
const one = (s: unknown) => ({ version: 1, segments: [s] })

describe('Reach paths and impact spacing', () => {
  it('reproduces the frozen M84 wrist solution and preserves all contacts and lows', () => {
    const before = structuredClone(rest)
    const original = buildTake(source, rig, empty)
    const revised = buildTake(source, rig, edits)
    expect(revised.lows).toEqual([468, 473, 481])
    expect(revised.rows.filter((r) => r.contact).map((r) => r.frame)).toEqual(
      contacts,
    )
    for (const [i, r] of original.rows.entries()) {
      const point = reference.action.keys[i + 1]!.point
      expect(r.goal[0]).toBeCloseTo(point[0], 8)
      expect(r.goal[1]).toBeCloseTo(point[1], 8)
      if (r.contact) {
        expect(revised.rows[i]).toEqual(r)
        expect(r.gap).toBeLessThan(0.001)
      }
    }
    expect(original.rows[4]!.tip).not.toEqual(revised.rows[4]!.tip)
    expect(channel(revised.film.projects.bridge!, 'skipSwitch', 'y')).toEqual(
      channel(rest, 'skipSwitch', 'y'),
    )
    expect(rest).toEqual(before)
  })
  it('keeps both ends and other intervals intact when replacing only one lift', () => {
    const original = planReachPath(rest, rig, empty)
    const revised = planReachPath(rest, rig, one(edits.segments[1]))
    for (const [i, r] of revised.rows.entries())
      if (r.frame !== 470 && r.frame !== 471)
        expect(r).toEqual(original.rows[i])
  })
  it('samples drawn paths by distance and separates geometry from speed', () => {
    const seg = segmentSchema.parse({
      start: 0,
      end: 4,
      follow: 'tip',
      shape: {
        kind: 'drawn',
        points: [
          [1, 0],
          [1, 0],
          [8, 0],
        ],
      },
      startSpeed: 1,
      endSpeed: 1,
    })
    expect(pathSampler([0, 0], [8, 2], seg)(0.5)).toEqual([5, 0])
    const fast = { ...seg, startSpeed: 2, endSpeed: 0 }
    expect(pathSampler([0, 0], [8, 2], fast)(0.5)).toEqual([7.5, 0])
    for (const x of [0, 1, 2])
      for (const y of [0, 1, 2])
        for (let i = 0; i < 100; i++)
          expect(progress(i / 100, x, y)).toBeLessThanOrEqual(
            progress((i + 1) / 100, x, y),
          )
  })
  it('steers the free elbow without detaching the wrist, even on a straight segment', () => {
    const seg = {
      ...edits.segments[3],
      shape: { kind: 'line' },
      follow: 'wrist',
      guide: [525, 935],
    }
    const a = planReachPath(rest, rig, one(seg))
    const r = a.rows.at(-2)!
    expect(
      Math.hypot(r.elbow[0] - r.root[0], r.elbow[1] - r.root[1]),
    ).toBeCloseTo(Math.hypot(63, 124), 6)
    expect(r.tip).not.toEqual(r.wrist)
    expect(a.rows.at(-4)!.gap).toBeCloseTo(0)
  })
  it('rejects protected edits, double writers, bad impacts and early surface travel', () => {
    const seg = edits.segments[0]!
    expect(() => planReachPath(rest, rig, one({ ...seg, end: 468 }))).toThrow(
      /locked contact/,
    )
    expect(() =>
      planReachPath(rest, rig, { version: 1, segments: [seg, seg] }),
    ).toThrow(/Overlapping/)
    expect(() =>
      planReachPath(rest, { ...rig, lows: [468, 473, 480] }, empty),
    ).toThrow(/Impact/)
    expect(() =>
      planReachPath(
        rest,
        { ...rig, contacts: [[468, 470], ...rig.contacts.slice(1)] },
        empty,
      ),
    ).toThrow(/467.*before contact/)
    expect(() =>
      planReachPath(rest, rig, one({ ...seg, shape: { kind: 'line' } })),
    ).toThrow(/contact plane/)
  })
  it('reports the first failed frame and preserves the last solved project and recipes', () => {
    const original = planReachPath(rest, rig, edits)
    const copy = structuredClone(original)
    const impossible = one({
      ...edits.segments[0],
      shape: { kind: 'drawn', points: [[5000, 0]] },
    })
    expect(() => planReachPath(rest, rig, impossible)).toThrow(
      /Frame 460.*Unreachable.*torso/,
    )
    expect(original).toEqual(copy)
    expect(() =>
      planReachPath(
        rest,
        rig,
        one({ ...edits.segments[0], guide: rig.chain.root }),
      ),
    ).toThrow(/Frame 460.*guide/)
  })
  it('catches full extension even if a reach solver would consider the endpoint valid', () => {
    const changed = structuredClone(rig)
    const [x, y] = changed.chain.root
    const len = Math.hypot(63, 124) + Math.hypot(243, 101)
    changed.chart[0] = [
      459,
      x + len + changed.pad[0] - changed.chain.tip[0],
      y + changed.pad[1] - changed.chain.tip[1],
      0,
      0,
    ]
    expect(() => planReachPath(rest, changed, empty)).toThrow(/459.*Singular/)
  })
  it('keeps the local elbow branch on a moving mirrored arm', () => {
    const actor = structuredClone(rest)
    replaceArt(
      actor,
      artwork(actor)
        .replace(
          '<g id="skipSwitch"',
          '<g transform="translate(1920 0) scale(-1 1)"><g id="skipSwitch"',
        )
        .replace('</svg>', '</g></svg>'),
    )
    actor.motion.tracks.push(
      keyTrack('reach', 'x', [
        [0, 0],
        [485, -9],
      ]),
    )
    const result = planReachPath(actor, rig, edits)
    for (const r of result.rows) {
      const [x, y] = r.root
      const cross =
        (r.elbow[0] - x) * (r.wrist[1] - y) -
        (r.elbow[1] - y) * (r.wrist[0] - x)
      expect(cross).toBeLessThan(0)
      if (r.contact) expect(r.gap).toBeLessThan(0.001)
    }
  })
})
