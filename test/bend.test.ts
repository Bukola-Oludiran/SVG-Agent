import { describe, it, expect } from 'vitest'
import {
  bindBend,
  poseBend,
  bendRim,
  bendSheet,
  rotate,
} from '../src/motion/bend'
import { approveDrawing } from '../src/characters/breakdowns'
import { limb, plan } from '../scripts/bend/scene'
import { presses } from '../scripts/bend/press.mts'
import { artwork } from '../scripts/performance/switch.mts'
import fixture from '../examples/performance/phase-7/bend.json'

const p = plan.parse(fixture),
  { keys } = p
describe('Local joint binding', () => {
  it('sweeps both sides with rigid ends, projected widths, attached paint and deterministic rest', () => {
    for (const b of [p.elbow, p.knee]) {
      const rig = bindBend(b),
        rest = poseBend(rig, 0)
      for (const r of bendSheet({ keys, overrides: [] })) {
        const v = poseBend(rig, r.angle, r.frame)
        expect(v.point(0, 0)).toEqual(rest.point(0, 0))
        expect(v.point(24, 4)).toEqual(rotate(rest.point(24, 4), r.angle))
        expect(v.cuff).toEqual(rotate([b.cuff, 0], r.angle))
        expect(v.paint[12]).toBe(v.point(12, 2))
        expect(v.loss).toBeLessThan(b.guide)
        if (!r.angle) expect(v.positions).toEqual(rest.positions)
      }
      expect(rest.sections[12]!.error).toBeCloseTo(0)
    }
  })
  it('does not silently squeeze the reference or swap the rest mesh', () => {
    const rig = bindBend(p.knee)
    rig.stripe.key = bindBend(p.elbow).stripe.key
    expect(() => poseBend(rig, 30)).toThrow(/Rebind/)
    expect(() => poseBend(bindBend({ ...p.elbow, guide: 0.01 }), 116)).toThrow(
      /guide/,
    )
    expect(() => poseBend(bindBend(p.knee), 150)).toThrow(
      /inverted|ambiguous|reversed/,
    )
    expect(() => plan.parse({ ...p, knee: { ...p.knee, cuff: 210 } })).toThrow(
      /detached/,
    )
  })
  it('fades a signed drawing without changing the opposite direction or the rest contour', () => {
    const plain = bindBend({ ...p.elbow, correction: undefined }),
      edited = bindBend(p.elbow)
    for (const a of [-116, 0, 69, 70, 135])
      expect(poseBend(edited, a).positions).toEqual(
        poseBend(plain, a).positions,
      )
    expect(poseBend(edited, 93).gain).toBeCloseTo(0.5)
    expect(
      poseBend(edited, 116).sections[12]!.width -
        poseBend(plain, 116).sections[12]!.width,
    ).toBeCloseTo(5)
    expect(poseBend(plain, 0).positions).toEqual(plain.mesh.rest)
  })
  it('holds replacement fold contours at an absolute frame across retimes and rejects stale edits', () => {
    const edit = approveDrawing({
      frame: 20,
      view: 'elbow',
      ink: [
        [
          [0, 0],
          [-3, 1],
          [1, 3],
        ],
        [
          [3, 4],
          [8, 5],
          [6, 1],
        ],
      ],
    })
    const original = bendSheet({ keys, overrides: [edit] })
    const shifted = bendSheet({
      keys: [
        [0, 0],
        [30, 90],
      ],
      overrides: [edit],
    })
    expect(shifted[20]!.angle).not.toEqual(original[20]!.angle)
    expect(shifted[20]!.override).toEqual(edit)
    expect(shifted[21]!.override).toBeUndefined()
    const draw = limb(
      p.elbow,
      false,
      shifted[20]!.angle,
      20,
      shifted[20]!.override,
    )
    expect(draw.art).toContain('M3,4 8,5 6,1Z')
    expect(() =>
      bendSheet({ keys, overrides: [{ ...edit, frame: 21 }] }),
    ).toThrow(/Stale/)
    expect(() =>
      bendSheet({
        keys: [
          [0, 0],
          [19, 80],
        ],
        overrides: [edit],
      }),
    ).toThrow(/stranded/)
    expect(() =>
      bendSheet({
        keys: [
          [0, 0],
          [5, 2],
          [4, 8],
        ],
        overrides: [],
      }),
    ).toThrow(/Reversed/)
  })
  it('retains camera, hand and contact keys in all three press films', () => {
    const { bound, gap, wedge } = presses(0.06)
    const tracks = wedge.projects.bridge!.motion.tracks.filter(
      (t) => !t.target.startsWith('fold'),
    )
    for (const film of [gap, bound]) {
      expect(film.shots).toEqual(wedge.shots)
      expect(
        film.projects.bridge!.motion.tracks.filter(
          (t) => !t.target.startsWith('rim'),
        ),
      ).toEqual(tracks)
      expect(artwork(film.projects.bridge!)).not.toContain('id="fold')
    }
    expect(bendRim([0, 0], [0, 40], -70, 0).at(-1)).toEqual(
      rotate([0, 40], -70),
    )
    expect(bendRim([0, 0], [0, 40], 70, 0.3)[0]).toEqual([0, 40])
  })
})
