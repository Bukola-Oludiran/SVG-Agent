import { describe, expect, it } from 'vitest'
import {
  inspectLift,
  liftFrame,
  runLift,
  weightPlan,
  type LiftFrame,
} from '../src/characters/weight'
import { compassStudy } from '../src/illustration/grip-motion'
import { evaluateFilm } from '../src/film/core'
import { weightFilm } from '../scripts/body/weight-film'
import { dockScene } from '../scripts/body/dock'
import guide from '../examples/illustration/phase-6/grip/guide.json'
import data from '../examples/performance/weight/shift.json'

const plan = weightPlan.parse(data)
const a = runLift(plan, 0)
describe('Last ferry', () => {
  it('keeps one prop and one camera across the staged lift and role swap', () => {
    for (const reverse of [false, true]) {
      const runs = [runLift(plan, 0, reverse), runLift(plan, 1, reverse)]
      for (const { poses, report } of runs) {
        expect(report.issues).toEqual([])
        expect(poses).toHaveLength(144)
        expect(poses[0]!.actors[0]!.scale).toBe(reverse ? 0.84 : 1)
        expect(poses[0]!.actors[0]!.dir).toBe(reverse ? -1 : 1)
        expect(poses[0]!.parcel.width).toBe(144)
        expect(
          poses.slice(0, 56).every((x) => x.parcel.center[1] === 400),
        ).toBe(true)
        const states = poses.flatMap((p) =>
          p.actors[0]!.feet.map((f) => f.state),
        )
        expect(new Set(states)).toEqual(
          new Set(['planted', 'rolling', 'airborne']),
        )
        for (const p of poses.slice(plan.meet, plan.letGo)) {
          expect(p.actors.every((a) => a.hand.contact === 'planted')).toBe(true)
          expect(p.owners.map((x) => x.actor)).toEqual([
            p.frame < plan.pass ? 'sender' : 'receiver',
          ])
        }
        expect(poses[plan.letGo]!.actors[0]!.hand.contact).toBe('released')
      }
      for (const f of [0, 143])
        expect(dockScene(runs[0]!.poses[f]!)).toBe(
          dockScene(runs[1]!.poses[f]!),
        )
      expect(runs[0]!.poses[55]!.actors[0]!.hip[1]).toBeGreaterThan(
        runs[1]!.poses[55]!.actors[0]!.hip[1],
      )
    }
  })
  it('checks the exported exposure on backward seeks', () => {
    const film = weightFilm(a.poses)
    for (const f of [143, 110, 0, 55, 99, 4]) {
      const active = Object.entries(evaluateFilm(film, f).visibility).filter(
        ([, on]) => on,
      )
      expect(active).toEqual([['dock-' + f, true]])
    }
  })
  it('keeps the pre-lift control independent of the strain drawing', () => {
    const p = liftFrame(plan, 0, 53)
    expect(dockScene(p)).not.toEqual(dockScene(p, false, false, true))
    const b = structuredClone(p)
    b.actors.forEach((actor) => {
      actor.effort = 0
    })
    expect(dockScene(b)).toEqual(dockScene(b, false, false, true))
  })
  const faults: [string, (frame: LiftFrame) => void][] = [
    [
      'slide',
      (p) => {
        p.actors[0]!.feet[0]!.sole[0] += 4
      },
    ],
    [
      'rigid-box',
      (p) => {
        p.parcel.width *= 1.15
      },
    ],
    [
      'wrist',
      (p) => {
        p.actors[0]!.hand.wrist = 36
      },
    ],
    [
      'owner',
      (p) => {
        p.owners.push(p.owners[0]!)
      },
    ],
    [
      'unsupported-load',
      (p) => {
        for (const a of p.actors) a.hand.contact = 'released'
      },
    ],
    [
      'unsupported-body',
      (p) => {
        for (const foot of p.actors[0]!.feet) foot.state = 'airborne'
      },
    ],
    [
      'grip',
      (p) => {
        p.actors[1]!.arms[0]!.end[0] += 6
      },
    ],
    [
      'waist',
      (p) => {
        p.actors[0]!.waist[0] += 6
      },
    ],
    [
      'knee-flip',
      (p) => {
        p.actors[1]!.legs[1]!.hinge[0] -= 250
      },
    ],
    [
      'projection',
      (p) => {
        p.actors[0]!.arms[1]!.depth = 0.7
      },
    ],
    [
      'knuckles',
      (p) => {
        p.actors[1]!.hand.spacing[1] = 2
      },
    ],
  ]
  it.each(faults)('detects an isolated %s fault', (code, edit) => {
    const poses = structuredClone(a.poses)
    edit(poses[110]!)
    expect(inspectLift(plan, poses).issues).toContainEqual(
      expect.objectContaining({ code, frame: 110 }),
    )
  })
  it('validates direction and complete frame ranges', () => {
    expect(() => weightPlan.parse({ ...plan, pass: 100 })).toThrow()
    expect(() => weightPlan.parse({ ...plan, load: [0, 88] })).toThrow()
    expect(() => inspectLift(plan, a.poses.slice(1))).toThrow()
    expect(() => liftFrame(plan, 0, 144)).toThrow()
  })
  it('releases and restores the Meridian fingers with thumb opposition', () => {
    const pose = compassStudy(guide)
    const closed = pose(0),
      open = pose(42)
    expect(open.guide.fingers.map((f) => !!f.pad)).toEqual([
      false,
      false,
      false,
      false,
      true,
    ])
    expect(open.guide.palm.wristRatio).toBe(0.809)
    expect(pose(95)).toEqual(closed)
    for (const finger of open.guide.fingers) {
      finger.points.slice(1).forEach(([x, y, z], j) => {
        const [u, v, w] = finger.points[j]!
        expect(Math.hypot(x - u, y - v, z - w)).toBeCloseTo(
          finger.lengths[j]!,
          2,
        )
      })
    }
  })
})
