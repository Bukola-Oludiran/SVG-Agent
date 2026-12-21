import { describe, expect, it } from 'vitest'
import { example, prepareDrawing, constructDrawing, type Alignment } from '../src/construction'
import { figureItem, figurePose } from '../src/construction/pose'
import { type V, dist, dot, sub, frame, add, norm, Y } from '../src/construction/space'
import { faceStyle, headSurface } from '../src/construction/head'
import { eyeGeometry } from '../src/construction/eyes'
import { sectionBoundary, tailoredHem } from '../src/construction/tailoring'

const actor = (more = {}) => figureItem.parse({ type: 'figure', id: 'actor', ...more })
const board = (s: unknown[], camera: unknown = {}) =>
  prepareDrawing({ items: s, camera, layers: ['gesture'] }).board

describe('Construction | reading the projection', () => {
  it('flags a stacked shoulder line, a large difference in hand scale and a crowded far eye without changing the pose', () => {
    const items = [
      actor({
        twist: -21,
        forward: 23,
        lean: -5,
        ribTilt: -10,
        heads: 6.95,
        shoulders: 1.58,
        head: [51, -28, -1],
        leftArm: { swing: 48, reach: { target: [0.8, 2.27, 2.9], pole: [2.1, -0.14, 2] } },
        rightArm: { swing: -58, reach: { target: [-0.54, 0.67, -1.173], pole: [-0.23, 1.4, -2.7] } },
        face: { expressive: 0.99, eye: 1.04, nose: 0.57 },
        phase: 'travel',
      }),
    ]
    const camera = { azimuth: 62, elevation: -5, target: [0.13, 0.35, 0.08], distance: 11.89, roll: 3 }
    const { report } = constructDrawing({ camera, items, size: 1600, layers: ['gesture'] })
    const { body, face } = report.controls.actor!.alignment as Alignment
    expect(body!.wristScale.ratio).toBeCloseTo(1.2901, 4)
    expect(body!.shoulders.px).toBeCloseTo(32.671, 2)
    expect(body!.shoulders.fraction).toBeLessThan(0.12)
    expect(face!.widthRatio).toBeLessThan(0.5)
    for (const method of ['cone', 'counterpose', 'eyelids'])
      expect(report.evidence.some((e) => e.method === method && e.state === 'review')).toBe(true)
    expect(report.camera.azimuth).toBe(62)
  })
  it('keeps the oblique running example open through the shoulders, with consistent wrist magnification and a planted shoe', () => {
    const { report } = constructDrawing({ ...example('run').plan, layers: ['gesture'] })
    const { body, face } = report.controls.oru!.alignment as Alignment
    expect(body!.wristScale.ratio).toBeLessThan(1.06)
    expect(body!.shoulders.px).toBeGreaterThan(220)
    expect(body!.shoulders.fraction).toBeGreaterThan(0.68)
    expect(Math.abs(face!.yaw)).toBeGreaterThan(21)
    expect(Math.abs(face!.eyes.tilt!)).toBeLessThan(4)
    expect(report.checks).toHaveLength(4)
    for (const c of report.checks) expect(c.within).toBe(true)
    expect(report.warnings).toEqual([])
  })
  it('distinguishes an end-on axis from a level one, and equal orthographic scale from lens variation', () => {
    const f = actor({ finish: 'masses' })
    const get = (azimuth: number, projection: string) =>
      board([f], { projection, azimuth, elevation: 0 }).report.controls.actor!.alignment as Alignment
    const side = get(90, 'orthographic')
    expect(side.face).toBeUndefined()
    expect(side.body!.shoulders.tilt).toBeNull()
    expect(side.body!.shoulders.fraction).toBeLessThan(1e-10)
    expect(side.body!.wristScale.ratio).toBe(1)
    expect(get(0, 'orthographic').body!.shoulders.tilt).toBe(0)
    expect(get(47, 'perspective').body!.wristScale.ratio).toBeGreaterThan(1)
    expect(get(47, 'curvilinear').body!.wristScale.ratio).toBeGreaterThan(1)
  })
})

describe('Construction | the head and line of sight', () => {
  it('keeps the chin in front of its underside across styles and socket constructions', () => {
    let min = Infinity
    for (const expressive of [0, 0.25, 0.5, 0.75, 1])
      for (const eyeModel of ['surface', 'sphere']) {
        const shape = headSurface(faceStyle.parse({ expressive, eyeModel }))
        for (let k = 0; k <= 2000; k++) {
          const y = k / 2000 - 0.5
          for (const x of [0, 0.23, 0.51, 0.915].map((t) => t * shape.width(y)))
            min = Math.min(min, shape.depth(x, y) - shape.depth(x, y, true))
        }
      }
    expect(min).toBeGreaterThan(0)
  })
  it('constructs the projected iris as a plane section of the rotating globe', () => {
    for (const aim of [
      [0, 0],
      [0.55, -0.29],
      [1, 1],
      [-0.8, 0.41],
    ] as [number, number][]) {
      const e = eyeGeometry(0.96, aim)
      const r = 0.053
      for (let k = 0; k <= 20; k++) {
        const { dx, lo, hi } = e.section(r, k / 20)
        for (const y of [lo, hi]) {
          const z = Math.sqrt(e.R * e.R - dx * dx - y * y)
          expect(dot([dx, y, z], e.direction)).toBeCloseTo(Math.sqrt(e.R * e.R - r * r), 9)
        }
      }
    }
  })
  it('moves both gaze axes to the same prop under independent parent placements', () => {
    const carrier = {
      type: 'solid',
      shape: 'sphere',
      id: 'base',
      scale: 1.4,
      rotate: [-26, 8, 17],
      at: [1.4, -0.81, 0.19],
    }
    const mount = { item: 'base', pin: 'origin' }
    const head = {
      type: 'head',
      id: 'performer',
      mount,
      scale: 0.78,
      rotate: [8, -5, -12],
      lookAt: { pin: 'marker/center', offset: [0.16, 0.15, 0] },
    }
    for (const x of [-0.11, 0.14, 0.38]) {
      const marker = {
        id: 'marker',
        type: 'solid',
        shape: 'box',
        mount,
        scale: 0.32,
        rotate: [31, 0, -7],
        at: [x, 0.21, 1.53],
      }
      const b = board([carrier, marker, head]),
        h = b.report.controls.performer!
      const goal = b.attachments.get('marker')!.get('center')!.point([0.16, 0.15, 0])
      for (const side of ['left', 'right']) {
        const gaze = h[side + '-gaze'] as { origin: V; direction: V; error: number }
        expect(gaze.error).toBe(0)
        expect(dist(norm(sub(goal, gaze.origin)), gaze.direction)).toBeLessThan(1e-8)
      }
    }
    expect(() => board([carrier, head])).toThrow(/earlier item/)
  })
  it('reports a missed target and can close one eye without moving the other', () => {
    const head = { type: 'head', id: 'face', lookAt: [4, 0, 0.4], lids: { right: 1 }, roundness: 1 }
    const { report } = constructDrawing({ items: [head], layers: ['landmarks'] })
    expect(report.evidence.some((e) => e.method === 'acting' && e.state === 'attention')).toBe(true)
    expect(report.controls.face!['left-iris-center']).toBeDefined()
    expect(report.controls.face!['right-iris-center']).toBeUndefined()
  })
  it('separates lid overlap from aim and keeps the eye mark inside the open lids', () => {
    const draw = (y: number) =>
      prepareDrawing({
        items: [{ type: 'head', id: 'face', eyeModel: 'sphere', lookAt: [0, y, 2] }],
        layers: ['ink'],
      }).board
    const forward = draw(0),
      up = draw(0.89)
    for (const side of ['left', 'right']) {
      const reading = (b: typeof up) =>
        b.report.controls.face![side + '-exposure'] as { fraction: number; center: boolean }
      expect(reading(forward).fraction).toBeGreaterThan(0.96)
      expect(reading(forward).center).toBe(true)
      expect(reading(up).fraction).toBeLessThan(0.16)
      expect(reading(up).center).toBe(false)
      expect(up.report.controls.face![side + '-gaze']).toMatchObject({ error: 0 })
      expect(up.marks.find((m) => m.id === side + '-catch')).toBeUndefined()
    }
    expect(forward.marks.filter((m) => m.id.endsWith('-catch'))).toHaveLength(2)
    const { report } = constructDrawing({
      items: [{ type: 'head', id: 'face', lookAt: [0, 0.89, 2] }],
      layers: ['gesture'],
    })
    expect(report.evidence.filter((q) => q.method === 'acting' && q.state === 'review')).toHaveLength(2)
  })
  it('keeps the lower rim below the moving lid and omits it for a closed eye', () => {
    const camera = { azimuth: 0, elevation: 0, projection: 'orthographic', span: 2, target: [0, 0, 0] }
    for (const [eye, roundness, blink] of [
      [0.72, 0, 0.1],
      [0.95, 0.87, 0.01],
      [1.23, 1, 0.33],
      [0.9, 1, 0.59],
    ]) {
      const face = {
        type: 'head',
        id: 'pilot',
        bust: false,
        eyeModel: 'sphere',
        expressive: 0.99,
        eye,
        blink,
        roundness,
        smile: 0.94,
      }
      const b = prepareDrawing({ camera, items: [face], layers: ['ink'] }).board
      for (const side of ['left', 'right']) {
        const at = (name: string) => b.marks.find((m) => m.id === side + '-' + name)?.space?.map((v) => v.p)
        const lower = at('lower-lid')!
        const rim = at('lower-rim')!
        expect(rim.length).toBeGreaterThan(5)
        for (const [x, y] of rim) {
          const [a, d] = lower.flatMap((p, i) =>
            i && (p[0] - x) * (lower[i - 1]![0] - x) <= 0 ? [lower[i - 1]!, p] : [],
          )
          expect(a![1] + ((x - a![0]) / (d![0] - a![0])) * (d![1] - a![1]) - y).toBeGreaterThan(0.008)
        }
        expect(at('outer-lid')).toBeUndefined()
        expect(
          b.faces.some(
            (f) =>
              f.id === 'pilot-cranium' &&
              f.prints?.some((d) => d.id === 'pilot-' + side + '-brow' && d.inkFill),
          ),
        ).toBe(true)
      }
    }
    const wink = prepareDrawing({
      camera,
      items: [{ type: 'head', id: 'pilot', lids: { right: 1 } }],
      layers: ['ink'],
    }).board
    expect(wink.marks.some((m) => m.id === 'right-lower-rim')).toBe(false)
    expect(wink.marks.some((m) => m.id === 'left-lower-rim')).toBe(true)
  })
  it('aims at the key, preserving the hand-to-key gap under a second camera', () => {
    const p = example('relay').plan
    for (const azimuth of [-36, -9]) {
      const b = prepareDrawing({ ...p, layers: ['landmarks'], camera: { ...p.camera, azimuth } }).board
      const checks = b.report.checks
      for (const side of ['left', 'right'])
        expect(checks.find((c) => c.id === side + '-gaze')!.value).toBeLessThan(0.0001)
      expect(checks.find((c) => c.id === 'reach')!.value).toBeCloseTo(0.1196, 4)
    }
  })
})

describe('Construction | footing, clothing and attachments', () => {
  it('solves either foot around any of its three planted pads, even under a rotated frame', () => {
    for (const side of ['left', 'right'])
      for (const pad of ['heel', 'ball', 'outer'] as const) {
        const placement = frame([-0.4, 0.2, 1], [27, -11, 6], 1.2)
        const at: V = [side === 'left' ? 0.42 : -0.42, -2.89, 0.835]
        const s = actor({
          footSize: 0.86,
          at: placement.at,
          rotate: [27, -11, 6],
          scale: 1.2,
          [side + 'Leg']: {
            plant: { at, pad, pole: [at[0], -1.2, 1.56] },
            foot: [31, pad === 'heel' ? -23 : 28, side === 'left' ? -7 : 7],
          },
        })
        const pose = figurePose(s)
        const key = side + ({ heel: 'Heel', ball: 'Ball', outer: 'Outer' } as const)[pad]
        expect(dist(pose.joints[key]!, at)).toBeLessThan(1e-9)
        const joints = board([s]).attachments.get('actor')!
        expect(dist(joints.get(key)!.at, placement.point(at))).toBeLessThan(1e-9)
        expect(dist(joints.get(side + 'Plant')!.at, joints.get(key)!.at)).toBeLessThan(1e-9)
      }
  })
  it('keeps heel and forefoot flush on a level sole and reports an impossible target or backward pivot', () => {
    const plant = { pad: 'heel', at: [0.4, -2.93, 0.55], pole: [0.38, -1.3, 1.4] }
    const get = (pitch: number, at = plant.at) =>
      board([
        actor({
          leftLeg: { plant: { ...plant, at }, foot: [14, pitch, 0] },
          support: 'left',
          phase: 'travel',
          shoes: {},
        }),
      ])
    const pins = get(0).attachments.get('actor')!
    for (const name of [
      'leftHeel',
      'leftBall',
      'leftOuter',
      'left-leg-foot-back-tread',
      'left-leg-foot-front-tread',
    ]) {
      expect(pins.get(name)!.at[1]).toBeCloseTo(plant.at[1]!, 8)
    }
    expect(get(-24).report.warnings).toEqual([])
    expect(get(24).report.warnings.join('')).toContain('below')
    expect(get(0, [11, -2.6, 1]).report.warnings.join('')).toContain('cannot reach')
    expect(() => board([actor({ leftLeg: { plant, reach: { target: plant.at, pole: Y } } })])).toThrow(
      /ankle target/,
    )
  })
  it('uses a signed, normalized offset and detects the direction of a missed contact', () => {
    const s = { type: 'solid', shape: 'box', id: 'ground' }
    const t = { ...s, id: 'heel', at: [2, -0.1, 1] }
    const check = {
      id: 'relative',
      kind: 'offset',
      from: 'ground/center',
      to: 'heel/center',
      axis: [0, 2, 0],
      min: -0.05,
      max: 0.05,
    }
    const plan = { items: [s, t], checks: [check], layers: ['forms'] }
    const { report } = constructDrawing(plan)
    expect(report.checks[0]!.value).toBeCloseTo(-0.1, 10)
    expect(report.checks[0]!.within).toBe(false)
    expect(
      prepareDrawing({ ...plan, checks: [{ ...check, min: undefined, max: -0.05 }] }).board.report.checks[0]!
        .within,
    ).toBe(true)
    expect(report.evidence.some((e) => e.item === 'relative' && e.state === 'attention')).toBe(true)
    expect(() => prepareDrawing({ ...plan, checks: [{ ...check, axis: [0, 0, 0] }] })).toThrow()
  })
  it('slices both legs, keeps the flare outside their shared boundary, and moves only the trailing hem', () => {
    const box = (center: V) =>
      [-1, 1].map((y) =>
        [
          [-0.12, y, -0.24],
          [0.12, y, -0.24],
          [0.12, y, 0.24],
          [-0.12, y, 0.24],
        ].map((v) => add(v as V, center)),
      )
    const legs = [box([-0.22, 0, 0]), box([0.22, 0, 0])]
    expect(sectionBoundary(legs, 0)).toHaveLength(4)
    const waist = (u: number): V => [0.5 * Math.sin(2 * Math.PI * u), 0.25, 0.4 * Math.cos(2 * Math.PI * u)]
    const still = tailoredHem(legs, waist, -0.6, 0.06)
    const moving = tailoredHem(legs, waist, -0.6, 0.06, { trail: 0.47 })
    expect(still(0.5, 1)[2]).toBeLessThan(-0.24)
    expect(still(0.25, 1)[0]).toBeGreaterThan(0.34)
    expect(still(0, 1)).toEqual(moving(0, 1))
    expect(still(0.5, 0)).toEqual(moving(0.5, 0))
    expect(moving(0.5, 1)[2]).toBeLessThan(still(0.5, 1)[2] - 0.4)
  })
  it('rotates a torso pin and sleeve badge with their surfaces. Duplicate names are rejected', () => {
    const f = actor({ garment: 'tunic', sockets: [{ id: 'crest', level: 0.84, turn: 0.06 }] })
    const sleeve = {
      type: 'drape',
      id: 'coat',
      fold: 'pinch',
      bind: { figure: 'actor', a: 'leftShoulder', elbow: 'leftElbow', b: 'leftWrist' },
      sockets: [{ id: 'star', along: 0.2, across: 0.16 }],
    }
    const addOn = (item: string, pin: string) => ({
      type: 'solid',
      shape: 'box',
      scale: 0.025,
      id: 'mark-' + item,
      mount: { item, pin },
    })
    const arrange = (twist: number) =>
      board([{ ...f, twist }, sleeve, addOn('actor', 'socket-crest'), addOn('coat', 'socket-star')])
        .attachments
    const a = arrange(-18),
      b = arrange(31)
    for (const [owner, pin] of [
      ['actor', 'socket-crest'],
      ['coat', 'socket-star'],
    ] as const) {
      const prev = a.get(owner)!.get(pin)!,
        next = b.get(owner)!.get(pin)!
      expect(dist(prev.at, next.at)).toBeGreaterThan(0.1)
      expect(dist(next.at, b.get('mark-' + owner)!.get('origin')!.at)).toBeLessThan(1e-9)
      expect(dot(norm(next.vector([1, 0, 0])), norm(next.vector([0, 0, 1])))).toBeCloseTo(0, 7)
    }
    expect(() => board([{ ...f, sockets: [...f.sockets, ...f.sockets] }])).toThrow(/Repeated pin/)
    expect(() => board([f, { ...sleeve, sockets: [...sleeve.sockets, ...sleeve.sockets] }])).toThrow(
      /Repeated pin/,
    )
  })
})
