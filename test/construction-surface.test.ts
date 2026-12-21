import { it, expect, describe } from 'vitest'
import {
  type P,
  type V,
  camera,
  frame,
  dist,
  norm,
  dot,
  cross,
  O,
  X,
  Y,
  Z,
  sub,
  mix,
} from '../src/construction/space'
import { boundaries } from '../src/construction/boundaries'
import {
  readSections,
  loftItem,
  orthoItem,
  wrapDistance,
  cutDistance,
  surfacePoint,
  twoCurve,
  trim,
} from '../src/construction/sections'
import {
  constructDrawing,
  prepareDrawing,
  strokeCheck,
  example,
  fitView,
  fitConstruction,
  envelope,
  tangentStrip,
} from '../src/construction'

const eq = (a: V, b: V) => expect(dist(a, b)).toBeLessThan(1e-7)
describe('Construction | volume transfer', () => {
  it('combines two independent stations exactly and rejects a non-increasing profile', () => {
    const { domain, at } = twoCurve(
      [
        [-1, 0],
        [1, 2],
        [3, 0],
      ],
      [
        [0, 1],
        [1, 3],
        [4, 4],
      ],
    )
    expect(domain).toEqual([0, 3])
    eq(at(1), [1, 2, 3])
    expect(() =>
      twoCurve(
        [
          [1, 1],
          [1, 2],
        ],
        [
          [0, 1],
          [1, 3],
        ],
      ),
    ).toThrow(/increasing/)
    expect(() =>
      twoCurve(
        [
          [-2, 1],
          [-1, 3],
        ],
        [
          [0, 1],
          [1, 3],
        ],
      ),
    ).toThrow(/shared/)
  })
  it('continues both ends of a section model without moving old stations, samples or surface pins', () => {
    const original = loftItem.parse({
      id: 'hull',
      type: 'loft',
      sections: [
        { x: -2, low: -0.28, high: 0.43, halfWidth: 0.37, offset: -0.09, power: 0.78 },
        { x: -1, low: -0.4, high: 0.62, halfWidth: 0.78, offset: 0, power: 0.82 },
        { x: 1, low: -0.48, high: 0.53, halfWidth: 0.64, offset: 0.24, power: 0.81 },
        { x: 2, low: -0.22, high: 0.4, halfWidth: 0.37, offset: 0.12, power: 0.73 },
      ],
      sockets: [{ id: 'plate', x: 0.63, turn: 0.12 }],
    })
    const withEnds = loftItem.parse({
      ...original,
      extend: {
        before: { x: -4.72, low: -0.19, high: 0.31, halfWidth: 0.11 },
        after: { x: 4.12, low: -0.09, high: 0.25, halfWidth: 0.1, offset: -0.16 },
      },
    })
    const a = readSections(original),
      b = readSections(withEnds)
    for (const x of a.xs) {
      expect(b.xs).toContain(x)
      expect(b.at(x)).toEqual(a.at(x))
    }
    for (const e of b.extensions) {
      const at = e.station,
        h = 0.000001
      for (const k of ['low', 'high', 'halfWidth', 'offset', 'power'] as const) {
        const left = (b.at(at)[k] - b.at(at - h)[k]) / h,
          right = (b.at(at + h)[k] - b.at(at)[k]) / h
        expect(left).toBeCloseTo(right, 4)
      }
      for (let i = 0; i <= 100; i++) {
        const q = b.at(at + ((e.end - at) * i) / 100)
        expect(q.halfWidth).toBeGreaterThan(0)
        expect(q.high).toBeGreaterThan(q.low)
      }
    }
    const pins = (i: typeof original) =>
      prepareDrawing({ items: [i], layers: ['forms'] }).board.attachments.get('hull')!
    const first = pins(original),
      second = pins(withEnds)
    for (const [key, v] of first) eq(v.at, second.get(key)!.at)
    expect(second.get('before-end')!.at[0]).toEqual(-4.72)
    expect(second.get('after-end')!.at[0]).toEqual(4.12)
  })
  it('extends at the shared end of orthographic rails and shortens a steep tangent before it crosses the center', () => {
    const source = {
      type: 'orthos',
      id: 'pod',
      upper: [
        [-2, 0.62],
        [3, 0.42],
      ],
      lower: [
        [-2, -0.8],
        [2.02, -0.63],
      ],
      width: [
        [-1, 0.84],
        [1.995, 0.32],
        [2, 0.004],
      ],
    }
    const last = { x: 6, low: -0.13, high: 0.27, halfWidth: 0.03 }
    const b = readSections(orthoItem.parse({ ...source, extend: { after: last } }))
    expect(b.a).toBe(-1)
    expect(b.extensions[0]!.station).toBe(2)
    expect(b.extensions[0]!.handle).toBeLessThan(0.001)
    expect(b.at(2.004).halfWidth).toBeGreaterThan(0)
    expect(b.at(6).halfWidth).toBeCloseTo(0.03)
    expect(() => readSections(orthoItem.parse({ ...source, extend: { before: last } }))).toThrow(/beyond/)
    expect(() => readSections(orthoItem.parse({ ...source, extend: {} }))).toThrow(/end/)
  })
  it('walks a quarter perimeter in both directions and sculpting remains periodic', () => {
    const s = { x: 1, low: -2, high: 2, halfWidth: 2, power: 1, offset: 0 }
    const ring = (t: number) => surfacePoint(s, t)
    expect(dist(wrapDistance(ring, Math.PI), [1, 2, 0])).toBeLessThan(0.0001)
    expect(dist(wrapDistance(ring, -Math.PI), [1, -2, 0])).toBeLessThan(0.0001)
    expect(() => wrapDistance(ring, 12.8)).toThrow(/circumference/)
    const dent = [{ x: 1, turn: 0, depth: -0.3, arc: 0.16, run: 0.5 }]
    eq(surfacePoint(s, 1, dent), [1, 0, 1.7])
    eq(surfacePoint(s, 0.2, dent), ring(0.2))
    eq(surfacePoint(s, -0.01, dent), surfacePoint(s, 0.99, dent))
  })
  it('shares plane intersections across triangles and locates a bore and an oriented slot', () => {
    const cut = trim(
      [
        [-1, 0, -1],
        [1, 0, -1],
        [1, 0, 1],
        [-1, 0, 1],
      ],
      [
        [0, 1, 2],
        [0, 2, 3],
      ],
      { kind: 'plane', point: O, normal: X },
    )
    expect(cut.segments).toHaveLength(2)
    expect(cut.vs).toHaveLength(7)
    for (const l of cut.segments) for (const p of l) expect(p[0]).toBeCloseTo(0, 7)
    const cylinder = cutDistance({ kind: 'bore', point: X, axis: Y, radius: 2 })
    expect(cylinder([3, 7, 0])).toBeCloseTo(0, 9)
    expect(cylinder([1, 3, 1])).toBeLessThan(0)
    const slot = cutDistance({ kind: 'slot', point: O, axis: Z, up: Y, width: 2, height: 4 })
    expect(slot([0.99, 1.99, 15])).toBeLessThan(0)
    expect(slot([1.4, 1.99, 0])).toBeGreaterThan(0)
    expect(() => cutDistance({ kind: 'slot', point: O, axis: Y, up: Y, width: 2, height: 4 })).toThrow()
  })
  it('distinguishes a wrapped arc and a projected ordinate on the same body', () => {
    const plan = {
      layers: ['ink'],
      items: [
        {
          type: 'loft',
          id: 'can',
          sections: [-1, 1].map((x) => ({ x, low: -1, high: 1, halfWidth: 1 })),
          details: ['project', 'wrap'].map((mode) => ({
            mode,
            points: [
              [0, 0.84],
              [0.24, 0.84],
            ],
          })),
        },
      ],
    }
    const c = prepareDrawing(plan).board.report.controls.can!
    expect((c['detail-0'] as V[])[0]![1]).toBeCloseTo(0.84, 6)
    expect((c['detail-1'] as V[])[0]![1]).toBeCloseTo(Math.sin(0.84), 3)
  })
  it('makes an orthogonal socket on a loft and carries scale and normal to two descendants', () => {
    const ring = {
      type: 'loft',
      id: 'can',
      scale: 1.25,
      at: [1, 0, 2],
      rotate: [-27, 16, 45],
      sections: [-1, 1].map((x) => ({ x, low: -1, high: 1, halfWidth: 1 })),
      sockets: [{ id: 'top', x: 0, turn: 0.25 }],
    }
    const stem = {
      type: 'lathe',
      id: 'stem',
      mount: { item: 'can', pin: 'socket-top' },
      scale: 0.5,
      at: [0, 0, 0.15],
      profile: [
        [0.14, 0],
        [0.14, 0.3],
      ],
    }
    const cap = {
      type: 'solid',
      id: 'cap',
      shape: 'sphere',
      mount: { item: 'stem', pin: 'center-1' },
      at: [0, 0, 0.075],
    }
    const { board } = prepareDrawing({ items: [ring, stem, cap] })
    const f = board.attachments.get('can')!.get('socket-top')!
    const base = frame([1, 0, 2], [-27, 16, 45], 1.25)
    eq(f.at, base.point(Y))
    eq(f.vector(Z), base.vector(Y))
    eq(f.vector(X), base.vector(X))
    expect(dot(norm(cross(f.vector(X), f.vector(Y))), norm(f.vector(Z)))).toBeCloseTo(1, 8)
    const tip = board.attachments.get('cap')!.get('center')!
    expect(tip.scale).toBe(0.625)
    eq(tip.at, base.point([0, 1 + 0.15 + 0.5 * (0.3 + 0.075), 0]))
    expect(() => prepareDrawing({ items: [stem, ring] })).toThrow(/parent/)
    expect(() =>
      prepareDrawing({ items: [{ ...ring, sockets: [...ring.sockets, ...ring.sockets] }] }),
    ).toThrow(/Repeated/)
  })
  it('aligns an attachment to the chosen second pin', () => {
    const { board } = prepareDrawing({
      items: [
        {
          type: 'lathe',
          id: 'axle',
          rotate: [36, 24, -17],
          profile: [
            [0.2, -0.5],
            [0.2, 0.5],
          ],
        },
        {
          type: 'solid',
          id: 'cap',
          shape: 'cone',
          mount: { item: 'axle', pin: 'center-0', toward: 'center-1' },
          at: Y,
        },
      ],
    })
    eq(board.attachments.get('cap')!.get('origin')!.at, board.attachments.get('axle')!.get('center-1')!.at)
  })
  it('checks material bands on the real curved shell and detects bad corresponding rails', () => {
    const s = {
      type: 'patch',
      id: 'wing',
      rails: [
        [
          [-1, 0, 0],
          [0, 0.3, 0.3],
          [1, 0, 0],
        ],
        [
          [-1, 1, 0],
          [0, 1.3, 0.1],
          [1, 1, 0],
        ],
      ],
      bands: [{ start: 0.5, end: 1, color: '#002266' }],
    }
    const { board } = prepareDrawing({ layers: ['values'], items: [s], light: { mode: 'flat' } })
    expect(new Set(board.faces.map((f) => f.paint))).toEqual(new Set(['#002266', '#c49053']))
    expect(() => prepareDrawing({ items: [{ ...s, rails: [s.rails[0], s.rails[1]!.slice(1)] }] })).toThrow(
      /stations/,
    )
  })
})

describe('Construction | contour consolidation', () => {
  const rect = (a: number, b: number, c: number, d: number): P[] => [
    [a, b],
    [c, b],
    [c, d],
    [a, d],
  ]
  const area = (ps: P[]) =>
    ps.reduce((acc, [x, y], i) => {
      const q = ps[(i + 1) % ps.length]!
      return acc + x * q[1] - y * q[0]
    }, 0) / 2
  it('cancels T junctions and preserves a separate island', () => {
    const loops = boundaries([
      rect(-1, 0, 0, 1),
      rect(0, 0, 1, 0.4).reverse(),
      rect(0, 0.4, 1, 1),
      rect(0.3, -0.4, 0.7, -0.3),
    ])
    expect(loops.length).toBe(2)
    expect(loops.map(area).sort((a, b) => b - a)[0]).toBeCloseTo(2, 9)
    expect(loops.flat().some((p) => p[0] === 0 && p[1] === 0.4)).toBe(false)
  })
  it('keeps negative winding on a hole', () => {
    const result = boundaries([
      rect(-1, -1, 1, -0.5),
      rect(-1, 0.5, 1, 1),
      rect(-1, -0.5, -0.5, 0.5),
      rect(0.5, -0.5, 1, 0.5),
    ])
    expect(result.map(area).sort((a, b) => a - b)).toEqual([-1, 4])
  })
  it('holds area on a grid with shared corners and almost identical edges', () => {
    const polys: P[][] = []
    for (let i = 0; i < 30; i++)
      for (let j = 0; j < 30; j++)
        if ((i + 2 * j) % 5 !== 0) {
          const a = i / 32,
            b = j / 32
          polys.push(rect(a + 1e-10, b, a + 1 / 32, b + 1 / 32))
        }
    expect(boundaries(polys).reduce((a, p) => a + area(p), 0)).toBeCloseTo(polys.length / 1024, 7)
  })
})
describe('Construction | measurements and framing', () => {
  const items = [
    [0, 0, 0],
    [2, 0, 0],
    [0, 1, 0],
  ].map((at, i) => ({
    type: 'solid',
    shape: 'sphere',
    at,
    id: ['a', 'b', 'c'][i],
    size: [0.1, 0.1, 0.1],
    facets: 8,
  }))
  const checks = [
    { kind: 'distance', id: 'gap', space: 'page', from: 'a/center', to: 'b/center', min: 201, show: true },
    { kind: 'angle', id: 'joint', from: 'b/center', to: 'c/center', vertex: 'a/center', min: 90, max: 90 },
    { kind: 'ratio', id: 'size', from: 'a/center', to: 'b/center', reference: ['a/center', 'c/center'] },
    { kind: 'distance', id: 'z', space: 'depth', from: 'a/center', to: 'b/center' },
  ]
  it('separates scene dimensions, projected spacing, depth and pass criteria', () => {
    const input = {
      camera: { projection: 'orthographic', azimuth: 0, elevation: 0, span: 8 },
      layers: ['landmarks', 'ink'],
      size: 800,
      items,
      checks,
    }
    const { report } = constructDrawing(input)
    expect(report.checks.map((c) => c.value)).toEqual([200, 90, 2, 0])
    expect(report.checks.map((c) => c.within)).toEqual([false, true, null, null])
    expect(report.evidence.some((e) => e.state === 'attention' && e.item === 'gap')).toBe(true)
    const r = constructDrawing({ ...input, camera: { ...input.camera, azimuth: 60 } }).report
    expect(r.checks[0]!.value).toBeCloseTo(100)
    expect(r.checks[1]!.value).toBeCloseTo(90)
    expect(r.checks[3]!.value).toBeCloseTo(Math.sqrt(3))
    expect(r.checks[0]!.worldDistance).toBe(2)
  })
  it('rejects invalid intervals, keys, denominators and repeated checks', () => {
    for (const [change, error] of [
      [{ max: 1 }, /interval/],
      [{ from: 'f/center' }, /Missing/],
      [{ kind: 'ratio', reference: ['a/center', 'a/center'] }, /zero/],
    ] as const)
      expect(() => prepareDrawing({ items, checks: [{ ...checks[0], ...change }] })).toThrow(error)
    expect(() => prepareDrawing({ items, checks: [checks[0], checks[0]] })).toThrow(/Repeated/)
  })
  it('detects a short stroke and a deviation independently', () => {
    const { departure, gap } = strokeCheck(
      [
        [0, 0],
        [1, 0],
        [2, 0],
      ],
      [
        [0, 0],
        [0.52, 0.2],
        [1, 0],
      ],
    )
    expect(departure.worst).toBeCloseTo(0.2)
    expect(gap.worst).toBeCloseTo(1)
    expect(() =>
      strokeCheck(
        [],
        [
          [1, 2],
          [1, 4],
        ],
      ),
    ).toThrow()
  })
  for (const projection of ['perspective', 'orthographic', 'curvilinear'] as const)
    it('fits ' + projection + ' with roll and a shifted principal point', () => {
      const plan = example('swift').plan
      const view = camera({ projection, azimuth: 57, elevation: -23, roll: 14, shift: [0.23, -0.09] })
      const cloud = envelope(plan),
        fit = fitView(view, cloud, 0.145)
      const c = camera(fit)
      let peak = 0
      for (const q of cloud) peak = Math.max(peak, ...c.plot(q).map(Math.abs))
      expect(peak).toBeLessThanOrEqual(0.855001)
      expect(peak).toBeGreaterThan(0.85499)
      expect(fit.azimuth).toBe(57)
      expect(fit.roll).toBe(14)
    })
  it('keeps the source read-only and declines to refit page geometry', () => {
    const p = example('sprint').plan
    const raw = JSON.stringify(p)
    expect(fitConstruction(p).camera).toBeDefined()
    expect(JSON.stringify(p)).toBe(raw)
    expect(() => fitConstruction(example('division').plan)).toThrow(/No world/)
  })
})

describe('Construction | selecting guides', () => {
  const items = [
    { type: 'hand', id: 'palm', at: [-0.35, 0, 0] },
    { type: 'hand', id: 'mate', at: [0.35, 0, 0], side: 'right' },
  ]
  const guides = [{ item: 'palm', layers: ['forms'], marks: ['palm-cross'], repeat: 2 }]
  it('subsamples a repeated contour without changing paint, pins or ink', () => {
    const base = { items, layers: ['ink', 'values'], light: { mode: 'flat' } }
    const a = constructDrawing(base),
      b = constructDrawing({ ...base, guides })
    expect(b.document).toEqual(a.document)
    expect(b.report.controls).toEqual(a.report.controls)
    const filtered = constructDrawing({ items, layers: ['forms', 'gesture', 'landmarks'], guides })
    expect(filtered.report.counts.paths).toBe(2)
    expect(filtered.report.warnings).toEqual([])
    expect(filtered.report.unrepresented).toEqual(['mate'])
    expect(() => constructDrawing({ items, guides: [{ item: 'missing' }] })).toThrow(/guide item/)
    expect(() => constructDrawing({ items, guides: [{ item: 'palm', repeat: 0 }] })).toThrow()
  })
  it('keeps the measurement even when the guide filter omits the source marks', () => {
    const checks = [{ id: 'width', kind: 'distance', from: 'palm/wrist', to: 'mate/wrist', show: true }]
    const { report } = constructDrawing({ items, layers: ['forms', 'landmarks'], guides, checks })
    expect(report.counts.paths).toBeGreaterThan(2)
    expect(report.checks[0]?.value).toBeCloseTo(0.7, 7)
  })
})

describe('Construction | circular blends on intersecting planes', () => {
  it('preserves both tangencies along an oblique, tapered transition and keeps a constant wall', () => {
    const strip = tangentStrip([[1, 2, 0.5], O, [0.3, -2, 2]], 2.4, 0.32, 0.79, 30)
    for (const t of [0, 0.1, 0.5, 0.94, 1]) {
      const s = strip.station(t)
      expect(dot(sub(s.start, s.center), sub(s.first, s.edge))).toBeCloseTo(0, 9)
      expect(dot(sub(s.end, s.center), sub(s.last, s.edge))).toBeCloseTo(0, 9)
      const a = s.outer(0),
        b = s.outer(0.21)
      for (let j = 0; j < a.length; j++) {
        expect(dist(a[j]!, b[j]!)).toBeCloseTo(0.21, 9)
        eq(a[j]!, mix(strip.start.outer(0)[j]!, strip.end.outer(0)[j]!, t))
      }
      for (const v of s.points) expect(dist(v, s.center)).toBeCloseTo(0.32 + 0.47 * t, 8)
    }
    expect(() => strip.station(1.1)).toThrow()
    expect(() => tangentStrip([X, O, Y], 3, 0.9, 3)).toThrow(/fit/)
    expect(() => tangentStrip([X, O, X], 1, 0.5)).toThrow()
  })
  it('measures the intended radius, right angle and convergence of the chord error', () => {
    const p = example('edge-blend').plan
    const draw = (steps: number) =>
      constructDrawing({ ...p, items: p.items.map((i) => ({ ...i, steps })) }).report
    const a = draw(8),
      b = draw(64)
    expect(b.checks.map((c) => c.within)).toEqual([true, true])
    const coarse = a.controls.fold!.blend as { sagitta: number; error: number }
    const fine = b.controls.fold!.blend as typeof coarse
    expect(coarse.error).toBeLessThan(1e-8)
    expect(fine.sagitta).toBeLessThan(coarse.sagitta / 60)
  })
})
