import { describe, it, expect } from 'vitest'
import { figureItem, figurePose, fromAnatomy, balanceOf, reachChain } from '../src/construction/pose'
import { footStyle, handStyle, handSkeleton, footSkeleton } from '../src/construction/extremities'
import { faceStyle, headLevels, headSurface } from '../src/construction/head'
import { drapeItem, foldKinds, clothSurface } from '../src/construction/drape'
import { type V, O, X, Y, dist, dot, sub, frame } from '../src/construction/space'
import {
  prepareDrawing,
  constructDrawing,
  example,
  stageConstruction,
  candidates,
  trainedView,
} from '../src/construction'

const figure = (extra = {}) => figureItem.parse({ type: 'figure', id: 'actor', ...extra })
describe('Construction | proportion and movement', () => {
  it('keeps exact segment lengths over poles, zero distance, reach limits and an unreachable target', () => {
    for (const pole of [X, Y, [1, 3, -2] as V])
      for (const target of [O, [0, -1, 0] as V, [6, -4, 1] as V]) {
        const c = reachChain(O, target, pole, 1.25, 1.1, 141)
        expect(dist(c.root, c.joint)).toBeCloseTo(1.25, 8)
        expect(dist(c.joint, c.tip)).toBeCloseTo(1.1, 8)
        expect(c.bend).toBeLessThanOrEqual(141.0001)
        expect(c.residual).toBeCloseTo(dist(c.tip, target), 8)
        if (target[1] === -1) expect(c.residual).toBeLessThan(1e-8)
      }
    expect(() => reachChain(O, Y, X, 0, 1)).toThrow()
  })
  it('reports an unreachable arm explicitly and moves the shoulder with the reach', () => {
    const low = figurePose(figure())
    const s = figure({ leftArm: { reach: { target: [2, 7, 1], pole: [1, 2, 2] } } })
    const up = figurePose(s)
    expect(up.joints.leftAcromion![1]).toBeGreaterThan(low.joints.leftAcromion![1])
    expect(up.joints.leftBlade![0]).toBeGreaterThan(low.joints.leftBlade![0])
    const { report } = constructDrawing({ layers: ['gesture'], items: [s] })
    expect(report.evidence.some((e) => e.method === 'limb-pins' && e.state === 'attention')).toBe(true)
    expect(report.warnings.join(' ')).toMatch(/cannot reach/)
  })
  it('carries old Anatomy targets into a revision with local head units', () => {
    const plan = figureItem.parse(fromAnatomy({ type: 'Anatomy', yaw: 26, headTurn: 23, heads: 7.7 }))
    expect(plan.heads).toBe(7.7)
    expect(plan.rotate[0]).toBe(-26)
    for (const chain of [plan.leftArm, plan.rightArm, plan.leftLeg, plan.rightLeg])
      expect(chain.reach?.pole).toHaveLength(3)
  })
  it('distinguishes a support hull, single contact and flight under a world transform', () => {
    const pose = figurePose(figure({ lean: 11, ribTilt: 17, hipTilt: -6 }))
    const q = balanceOf(pose, 'both')
    expect(q.active).toHaveLength(2)
    expect(q.hull.length).toBeGreaterThan(3)
    const x = frame([15, 2, -8], [52, 0, 0], 0.37)
    const b = balanceOf(pose, 'both', x.point)
    expect(dist(x.point(q.center), b.center)).toBeLessThan(1e-10)
    expect(b.margin).toBeCloseTo(q.margin! * 0.37, 6)
    expect(b.pinch).toBe(q.pinch)
    const one = balanceOf(pose, 'right')
    expect(one.active).toEqual(['right'])
    expect(one.hull).toHaveLength(3)
    expect(balanceOf(pose, 'none').margin).toBeNull()
  })
  it('preserves the ulna and moves the radial end when pronating', () => {
    const arm = (pronation: number) => {
      const { board } = prepareDrawing({ items: [figure({ leftArm: { pronation } })], layers: ['landmarks'] })
      return board.report.controls.actor!['left-arm-forearm'] as { ulna: V[]; radius: V[] }
    }
    const a = arm(0),
      b = arm(159)
    expect(a.ulna).toEqual(b.ulna)
    expect(dist(a.radius[2]!, b.radius[2]!)).toBeGreaterThan(0.09)
  })
  it('isolates the cuff without reversing the humeral attachment around horizontal', () => {
    const end = (spread: number) => {
      const s = figure({
        leftArm: { spread },
        bundles: ['left-supraspinatus'],
        muscles: 'volume',
        muscleView: 'through',
      })
      const { board } = prepareDrawing({ items: [s], layers: ['anatomy'] })
      expect(board.marks.some((m) => m.id === 'left-supraspinatus-flow')).toBe(true)
      expect(board.marks.some((m) => m.id === 'left-infraspinatus-flow')).toBe(false)
      const c = board.report.controls.actor!
      expect(c.bundles).toContain('left-teres-major')
      return (c['muscle-left-supraspinatus'] as { end: V }).end
    }
    expect(dist(end(89), end(91))).toBeLessThan(0.03)
    expect(() => prepareDrawing({ items: [figure({ bundles: ['absent'] })], layers: ['anatomy'] })).toThrow(
      /Unknown muscle/,
    )
  })
  it('keeps named targets available when only the gesture is visible', () => {
    const { board } = prepareDrawing({
      layers: ['gesture'],
      items: [
        figure(),
        { type: 'circle', id: 'ring', mount: { item: 'actor', pin: 'left-arm-hand-index-3' } },
      ],
    })
    expect(board.attachments.get('ring')!.get('origin')!.at).toEqual(
      board.attachments.get('actor')!.get('left-arm-hand-index-3')!.at,
    )
    expect(board.marks.every((m) => m.layer === 'gesture')).toBe(true)
  })
  it('ranks the oblique cameras using the installed rule and preserves the source', () => {
    const plan = example('sprint').plan,
      raw = JSON.stringify(plan)
    const options = candidates(figure())
    expect(options).toHaveLength(24)
    expect(options.every((x) => x.features.every(Number.isFinite) && Math.abs(x.azimuth) % 90 !== 0)).toBe(
      true,
    )
    const staged = stageConstruction(plan)
    expect(staged.policy).toEqual(trainedView)
    expect(staged.plan.camera?.azimuth).toBe(staged.ranked[0]!.azimuth)
    expect(staged.ranked.every((x) => x.score <= staged.ranked[0]!.score)).toBe(true)
    expect(JSON.stringify(plan)).toBe(raw)
    expect(() => stageConstruction(example('wheel').plan)).toThrow(/figure/)
  })
})

describe('Construction | smaller forms', () => {
  it('keeps thirds in the head frame, places the nose in relief and exposes a real back', () => {
    const { hairline, brow, nose, chin } = headLevels
    expect(hairline - brow).toBeCloseTo(brow - nose)
    expect(brow - nose).toBeCloseTo(nose - chin)
    const a = headSurface(faceStyle.parse({ nose: 0.67 })),
      b = headSurface(faceStyle.parse({ nose: 1.38 }))
    expect(b.depth(0, -0.18)).toBeGreaterThan(a.depth(0, -0.18))
    expect(a.depth(0.11, -0.15, true)).toBeLessThan(a.depth(0.11, -0.15))
    expect(a.depth(0.13, -0.23)).toEqual(a.depth(-0.13, -0.23))
    expect(a.at(0, 0)[2]).toBeGreaterThan(a.at(0.5, 0)[2])
  })
  it('preserves phalanx proportions through a fist and mirrors thumb opposition', () => {
    const hand = (side: string, bend: number) =>
      handSkeleton(handStyle.parse({ side, bends: Array.from({ length: 4 }, () => [bend, bend, bend]) }))
    for (const k of [0, 60]) {
      const h = hand('right', k),
        q = hand('left', k)
      const [a, b, c, d] = h.fingers[1]!.joints as [V, V, V, V]
      expect(dist(a, b) / dist(b, c)).toBeCloseTo(1.5, 9)
      expect(dist(b, c) / dist(c, d)).toBeCloseTo(1.5, 9)
      expect(dist(a, b) + dist(b, c) + dist(c, d)).toBeCloseTo(0.5, 9)
      expect(q.thumb.root[0]).toBe(-h.thumb.root[0])
      expect(dot(sub(h.thumb.joints[0]!, h.thumb.root), X)).toBeGreaterThan(0)
      expect(q.thumb.joints[2]![0]).toBeCloseTo(-h.thumb.joints[2]![0], 9)
    }
  })
  it('places the hallux on the medial side and spreads a loaded foot', () => {
    const foot = (side: string, load: number) => footSkeleton(footStyle.parse({ side, load }))
    const l = foot('left', 1),
      r = foot('right', 1)
    expect(l.toes[0]!.joints).toHaveLength(3)
    expect(l.toes[4]!.joints).toHaveLength(4)
    expect(l.toes[0]!.joints[0]![0]).toBe(-r.toes[0]!.joints[0]![0])
    expect(l.toes[4]!.joints[0]![0]).toBeGreaterThan(foot('left', 0).toes[4]!.joints[0]![0])
    for (const t of l.toes) for (const v of t.joints) expect(v[1]).toBeGreaterThan(l.floor)
  })
  for (const fold of foldKinds)
    it('retains support points for ' + fold + ' folds', () => {
      const s = drapeItem.parse({ type: 'drape', id: 'cloth', fold, wind: [0.4, -0.4, 0.1] })
      const d = clothSurface(s)
      expect(dist(d.tube ? d.axis(0) : d.at(0, 0), s.a)).toBeLessThan(1e-8)
      expect(dist(d.tube ? d.axis(1) : d.at(1, 0), s.b)).toBeLessThan(1e-8)
      for (let i = 0; i <= 50; i++) expect(d.at(i / 50, 1 - i / 50).every(Number.isFinite)).toBe(true)
    })
  it('keeps cloth bound across two independent placements', () => {
    const { board } = prepareDrawing({
      layers: ['landmarks'],
      items: [
        figure({ at: [0.27, -0.1, 0.4], rotate: [23, 14, 9], scale: 0.72 }),
        {
          type: 'drape',
          id: 'cape',
          at: [-0.1, 0.7, -0.3],
          rotate: [-18, 6, 22],
          scale: 1.34,
          fold: 'cape',
          bind: { figure: 'actor', a: 'leftCapePin', b: 'rightCapePin' },
        },
      ],
    })
    const frame = (id: string, pin: string) => board.attachments.get(id)!.get(pin)!.at
    expect(dist(frame('actor', 'leftCapePin'), frame('cape', 'anchor-a'))).toBeLessThan(1e-8)
    expect(dist(frame('actor', 'rightCapePin'), frame('cape', 'anchor-b'))).toBeLessThan(1e-8)
  })
})

describe('Construction | fingertip targets', () => {
  it('reaches known local poses on both sides and preserves all phalanges', () => {
    for (const side of ['left', 'right'])
      for (const bend of [4, 29, 59, 86]) {
        const open = handSkeleton(
          handStyle.parse({
            side,
            spread: 1.26,
            cup: 0.25,
            bends: Array.from({ length: 4 }, () => [bend, bend + 6, bend * 0.58]),
            thumb: [60, 45, bend * 0.69, bend * 0.47],
          }),
        )
        const touch = Object.fromEntries(open.fingers.map((f) => [f.id, f.joints[3]!]))
        touch.thumb = open.thumb.joints[2]!
        const solved = handSkeleton(handStyle.parse({ side, touch, cup: 0.25 }))
        expect(solved.contacts).toHaveLength(5)
        for (const c of solved.contacts) {
          expect(c.error, c.finger + ' ' + bend).toBeLessThan(0.00001)
          expect(c.within).toBe(true)
        }
        for (const [i, f] of solved.fingers.entries()) {
          const expected = open.fingers[i]!.joints
          for (let j = 1; j <= 3; j++)
            expect(dist(f.joints[j]!, f.joints[j - 1]!)).toBeCloseTo(dist(expected[j]!, expected[j - 1]!), 9)
        }
      }
  })
  it('tracks a transformed object when the camera, parent, orientation and dial position change', () => {
    const plan = example('compass').plan
    const root = {
      type: 'lathe',
      id: 'frame',
      at: [0.4, -0.8, 0.27],
      rotate: [-25, 18, 11],
      scale: 1.7,
      profile: [
        [0.03, 0],
        [0.036, 0.012],
      ],
    }
    for (const dx of [0, -0.01, 0.008]) {
      const items = plan.items.map((i) =>
        i.id === 'dial' || i.id === 'grip'
          ? {
              ...i,
              mount: { item: 'frame', pin: 'origin' },
              ...(i.id === 'dial'
                ? { at: [0.184 + dx, 0.48 + dx, 0.372 - dx * 0.3], rotate: [103 + dx * 600, 0, 0] }
                : {}),
            }
          : i,
      )
      const { board } = prepareDrawing({
        items: [root, ...items],
        camera: { azimuth: 34 + dx * 600 },
        layers: ['landmarks'],
      })
      expect(board.report.warnings).toEqual([])
      const exact = board.attachments.get('dial')!.get('origin')!
      for (const [name, s] of [
        ['thumb-2', -1],
        ['index-3', 1],
      ] as const) {
        const tip = board.attachments.get('grip')!.get(name)!
        expect(dist(tip.at, exact.point([0, 0.07 * s, 0]))).toBeLessThan(0.00001)
      }
    }
    const { report } = constructDrawing(plan)
    expect(report.checks.map((c) => c.within)).toEqual([true, true])
    expect(
      report.evidence.filter((e) => e.finding.includes('tip error') && e.state === 'measured'),
    ).toHaveLength(2)
  })
  it('makes missed targets visible in the report and rejects forward references', () => {
    const hand = { type: 'hand', id: 'palm', touch: { index: [0.1, 2.6, 0] } }
    const { report } = constructDrawing({ items: [hand], layers: ['landmarks'] })
    expect(report.warnings.join('')).toMatch(/cannot reach/)
    expect(report.evidence.some((e) => e.method === 'hand-study' && e.state === 'attention')).toBe(true)
    expect((report.controls.palm!['index-contact'] as { error: number }).error).toBeGreaterThan(1)
    expect(() => prepareDrawing({ items: [{ ...hand, touch: { index: { pin: 'later/origin' } } }] })).toThrow(
      /earlier/,
    )
    expect(() => prepareDrawing({ items: [{ ...hand, touch: { index: { pin: 'palm/origin' } } }] })).toThrow(
      /earlier/,
    )
  })
  it('solves the same contact on the hand of a full figure', () => {
    const f = figure({
      at: [0.2, 0.1, -0.5],
      rotate: [22, 34, -11],
      rightArm: { pronation: 63, wrist: [22, 1, 42] },
    })
    const initial = prepareDrawing({ items: [f], layers: ['gesture'] }).board
    const at = initial.attachments.get('actor')!.get('right-arm-hand-index-3')!.at
    const target = { type: 'solid', shape: 'sphere', id: 'point', at, scale: 0.01 }
    f.rightArm.hand.touch = { index: { pin: 'point/center', offset: O } }
    const result = prepareDrawing({ items: [target, f], layers: ['gesture'] }).board
    const got = result.attachments.get('actor')!.get('right-arm-hand-index-3')!.at
    expect(dist(at, got)).toBeLessThan(0.000001)
  })
})

describe('Construction | compound folds', () => {
  it('keeps a secondary twist within its interval and tilts only the hem', () => {
    const s = drapeItem.parse({
      type: 'drape',
      id: 'sleeve',
      a: [0, 1, 0],
      elbow: O,
      b: [1, 0, 0],
      radius: 0.3,
      endRadius: 0.15,
      fold: 'pinch',
    })
    const twisted = drapeItem.parse({
      ...s,
      combine: [{ fold: 'spiral', from: 0.2, to: 0.65, amount: 0.82 }],
    })
    const baseline = clothSurface(s),
      next = clothSurface(twisted)
    for (const v of [0.02, 0.19, 0.2, 0.65, 0.75, 1]) expect(next.at(0.3, v)).toEqual(baseline.at(0.3, v))
    expect(dist(next.at(0.3, 0.41), baseline.at(0.3, 0.41))).toBeGreaterThan(0.0001)
    const tilted = clothSurface({ ...s, hemTilt: 25 })
    expect(next.at(0.3, 0)).toEqual(tilted.at(0.3, 0))
    expect(dist(tilted.at(0, 1), baseline.at(0, 1))).toBeCloseTo(0.15 * Math.tan((25 * Math.PI) / 180), 8)
    expect(() => clothSurface({ ...twisted, fold: 'u' })).toThrow(/tubular/)
    expect(() =>
      clothSurface({ ...twisted, combine: [{ fold: 'zigzag', from: 0.9, to: 0.1, amount: 0.5 }] }),
    ).toThrow(/secondary/)
  })
  it('follows a bent elbow with cuffs and support pins preserved', () => {
    const p = example('sleeve').plan
    for (const bend of [0, 29, 68, 104, 141]) {
      const items = p.items.map((i) => (i.type === 'figure' ? { ...i, leftArm: { ...i.leftArm, bend } } : i))
      const { board } = prepareDrawing({ ...p, layers: ['forms', 'landmarks'], items })
      expect(board.report.checks).toHaveLength(3)
      for (const c of board.report.checks) expect(c.within).toBe(true)
      const p0 = board.attachments.get('sleeve')!
      expect(p0.has('hem-0') && p0.has('sleeve-cap')).toBe(true)
    }
  })
})
