import { describe, expect, it } from 'vitest'
import { Resvg } from '@resvg/resvg-js'
import { compileToSvg } from '../src/compile/resolve'
import { example, constructDrawing, prepareDrawing, supportContact } from '../src/construction'
import { Visibility } from '../src/construction/visibility'
import { type V, dist, det, rotate, add } from '../src/construction/space'
import { flatOutline, triangulate } from '../src/construction/contour'

const eye = { projection: 'orthographic', azimuth: 0, elevation: 0, span: 10 }
const site = (elements: unknown[], more = {}) => ({ id: 'dock', type: 'site', elements, ...more })
describe('Construction | overlapping drawings in one space', () => {
  it('keeps visible lines over a later background while a nearer solid occludes the same stroke', () => {
    const stroke = {
      type: 'stroke',
      id: 'flagpole',
      color: '#7a135f',
      width: 7,
      points: [
        [-3, 0, 0],
        [3, 0, 0],
      ],
    }
    const cloud = {
      type: 'stroke',
      id: 'hill',
      closed: true,
      path: 'polyline',
      fill: '#ffeabe',
      outline: false,
      points: [
        [-4, -2, -1],
        [4, -2, -1],
        [4, 2, -1],
        [-4, 2, -1],
      ],
    }
    const close = {
      type: 'solid',
      id: 'rock',
      shape: 'box',
      at: [0, 0, 1],
      size: [1, 1, 1],
      color: '#69afba',
    }
    for (const items of [
      [stroke, cloud, close],
      [close, cloud, stroke],
      [stroke, close, cloud],
    ]) {
      const { document, report } = constructDrawing({
        items,
        size: 500,
        camera: eye,
        light: { mode: 'flat' },
        layers: ['values', 'ink'],
      })
      const { svg } = compileToSvg(document)
      const pixels = new Resvg(svg).render().pixels
      const color = (x: number, y: number) => [...pixels.slice(4 * (500 * y + x), 4 * (500 * y + x) + 3)]
      expect(color(125, 250)).toEqual([122, 19, 95])
      expect(color(250, 250)).toEqual([105, 175, 186])
      expect(color(125, 225)).toEqual([255, 234, 190])
      expect(report.groups.rock).toEqual({ values: 'rock-values', ink: 'rock-ink' })
      expect(svg.indexOf('id="hill-values"')).toBeLessThan(svg.indexOf('id="flagpole-ink"'))
    }
  })
  it('triangulates a concave profile in tilted, reversed and translated planes', () => {
    const profile: V[] = [
      [0, 0, 0],
      [5, 0, 0],
      [5, 2, 0],
      [2, 2, 0],
      [2, 4, 0],
      [0, 4, 0],
    ]
    for (const ps of [profile, [...profile].reverse()]) {
      const warped = ps.map((p) => add(rotate(p, [66, 21, 31]), [5, -1, 3]))
      const shell = flatOutline([...warped, warped[0]!])
      expect(shell.points).toHaveLength(6)
      const area = shell.faces.reduce(
        (s, [a, b, c]) =>
          s +
          Math.abs(
            det(
              ps[a!]!.slice(0, 2) as [number, number],
              ps[b!]!.slice(0, 2) as [number, number],
              ps[c!]!.slice(0, 2) as [number, number],
            ),
          ) /
            2,
        0,
      )
      expect(area).toBe(14)
    }
    expect(() => flatOutline([...profile, [0, 1, 0.001]])).toThrow(/plane/)
    expect(() =>
      triangulate([
        [0, 0],
        [1, 1],
        [1, 0],
        [0, 1],
      ]),
    ).toThrow(/crossing/)
    expect(() =>
      triangulate([
        [0, 0],
        [1, 1],
        [1, 0],
        [1, 0],
      ]),
    ).toThrow(/repeated/)
  })
  it('rejects open or ambiguous paint and supports a tilted curve with an optional outline', () => {
    const mark = {
      type: 'stroke',
      id: 'mark',
      fill: '#32a48d',
      points: [
        [0, 0, 0],
        [0, 1, 0],
        [1, 1, 0],
        [1, 0, 0],
      ],
      rotate: [34, 31, 26],
    }
    expect(() => prepareDrawing({ items: [mark] })).toThrow(/closed/)
    expect(() => prepareDrawing({ items: [{ ...mark, closed: true, through: true }] })).toThrow(
      /normal depth/,
    )
    const items = [{ ...mark, closed: true, outline: false }]
    expect(constructDrawing({ items, layers: ['values', 'ink'] }).report.groups.mark).toEqual({
      values: 'mark-values',
    })
    expect(constructDrawing({ items, layers: ['ink'] }).report.groups.mark).toEqual({ ink: 'mark-ink' })
  })
  it('leaves a genuine opening on both sides of each bay', () => {
    const arcade = {
      kind: 'arcade',
      id: 'gate',
      at: [0, 0, 0],
      bays: 2,
      span: 3.2,
      pier: 0.4,
      rise: 1.6,
      spring: 1.5,
    }
    for (const sign of [1, -1]) {
      const { board: b } = prepareDrawing({
        items: [site([arcade])],
        camera: { ...eye, azimuth: sign > 0 ? 0 : 180 },
      })
      const occlusion = new Visibility(b.faces)
      const cut = (y: number) =>
        occlusion.visible(
          b.cam.project([-3.6 * sign, y, -2 * sign]),
          b.cam.project([3.6 * sign, y, -2 * sign]),
          0,
        )
      const width = (y: number) => cut(y).reduce((s, [a, b]) => s + (b - a) * 7.2, 0)
      expect(width(0.85)).toBeCloseTo(6.4, 6)
      expect(width(2.3)).toBeCloseTo(6.4 * Math.sqrt(0.75), 5)
      expect(width(3.24)).toBeCloseTo(0, 6)
      const pins = b.attachments.get('dock')!
      expect(dist(pins.get('gate-bay-0-center')!.at, pins.get('gate-bay-0-crown')!.at)).toBeCloseTo(1.6)
    }
  })
  it('maintains modules and named sockets when changing detail, scale or view', () => {
    const p = example('arcade').plan
    const base = p.items[0]!
    for (const detail of ['mass', 'facade', 'drawing']) {
      const { board } = prepareDrawing({
        ...p,
        checks: [],
        items: [{ ...base, detail, at: [2, 1, -3], rotate: [32, -11, 4], scale: 1.6 }],
      })
      const pin = (key: string) => board.attachments.get('bay')!.get(key)!.at
      expect(dist(pin('jetty-corner-a'), pin('jetty-corner-d'))).toBeCloseTo(6.2 * 1.6)
      expect(dist(pin('passage-post-0'), pin('passage-post-3'))).toBeCloseTo(2.99 * 3 * 1.6)
      expect(board.report.controls.bay!['jetty-module']).toMatchObject({ boards: 19 })
    }
    expect(prepareDrawing(p).board.report.checks.every((c) => c.within)).toBe(true)
  })
  it('keeps valleys open and bounds detail on a very narrow lot', () => {
    const ridge = {
      id: 'range',
      kind: 'ridge',
      at: [-2, -2, 0],
      crest: [
        [0, 3],
        [1, 4],
        [2, 1],
        [3, 3],
        [4, 1],
      ],
    }
    const top = prepareDrawing({ items: [site([ridge])] })
      .board.attachments.get('dock')!
      .get('range-peak')!
    expect(top.at).toEqual([-1, 2, 0])
    expect(() =>
      prepareDrawing({
        items: [
          site([
            {
              ...ridge,
              crest: [
                [0, 1],
                [0, 2],
              ],
            },
          ]),
        ],
      }),
    ).toThrow(/order/)
    const tiny = { kind: 'house', id: 'skinny', at: [0, 0, 0], size: [0.0001, 2, 4], roof: 1, bays: 9 }
    const { board } = prepareDrawing({ items: [site([tiny])] })
    expect(board.faces.length).toBeLessThan(4000)
  })
})

describe('Construction | applying both books in a scene', () => {
  it('carries a colored wing station through a hinge and uses both wing frames', () => {
    const band = { part: 'wing', start: 0.71, end: 0.88, color: '#fdad35' }
    const model = { id: 'plane', type: 'aircraft', engines: 'glider', bands: [band] }
    const trial = (aileron: number) =>
      prepareDrawing({
        items: [{ ...model, aileron }],
        layers: ['values'],
        camera: { azimuth: 35, elevation: 28 },
      }).board
    const still = trial(0),
      banked = trial(27)
    for (const name of ['port', 'starboard']) {
      const vertices = (board: typeof still, part: string) =>
        board.faces
          .filter((f) => f.id === 'plane-' + name + '-' + part && f.paint === band.color)
          .flatMap((f) => f.tri.map((t) => t.p))
      expect(vertices(still, 'aileron').length).toBeGreaterThan(12)
      expect(vertices(still, 'aileron')).not.toEqual(vertices(banked, 'aileron'))
      expect(vertices(still, 'spar')).toEqual(vertices(banked, 'spar'))
    }
    expect(() => prepareDrawing({ items: [{ ...model, bands: [{ ...band, end: 0.18 }] }] })).toThrow(
      /increasing/,
    )
  })
  it('tests a finite surface in a rotated frame, including side, corner and oblique projections', () => {
    for (const turn of [
      [0, 0, 0],
      [28, -19, 46],
      [140, 37, 54],
    ] as V[]) {
      const p = (x: number, y: number, z: number) => add([2, 4, -1], rotate([x, y, z], turn))
      const q = (x: number, y: number, z: number) =>
        supportContact(p(x, y, z), p(0, 0, 0), p(4, 0, 0), p(2, 0, 4))
      const above = q(3, 0.23, 2)
      expect(above.inside).toBe(true)
      expect(above.normalGap).toBeCloseTo(0.23, 9)
      expect(above.distance).toBeCloseTo(0.23, 9)
      expect(above.uv[0]).toBeCloseTo(0.5, 10)
      expect(above.uv[1]).toBeCloseTo(0.5, 10)
      expect(above.inset).toBeCloseTo(8 / Math.sqrt(20), 10)
      expect(q(0, 0, 2).distance).toBeCloseTo(2 / Math.sqrt(5), 10)
      expect(q(-1, 0, -1).overhang).toBeCloseTo(Math.sqrt(2), 10)
      expect(q(6, 0, 4).inside).toBe(true)
      expect(q(6, 0, 4).inset).toBeCloseTo(0, 10)
      expect(q(3, 3, -4).distance).toBeCloseTo(5, 9)
      expect(() => supportContact(p(1, 0, 1), p(0, 0, 0), p(1, 2, 0), p(2, 4, 0))).toThrow(/parallel/)
    }
  })
  it('catches a misplaced pier with exactly the correct height', () => {
    const p = example('quay').plan
    const landing = p.items.find((i) => i.id === 'landing')
    if (landing?.type !== 'site') throw Error('Missing pier')
    landing.at = [10, 0, 0]
    const checks = p
      .checks!.filter((c) => c.id.startsWith('deck') || c.kind === 'support')
      .map((c) => ({ ...c, show: true }))
    const { report } = constructDrawing({ ...p, layers: ['landmarks'], checks })
    expect(report.checks.filter((c) => c.kind === 'offset').every((c) => c.within)).toBe(true)
    const air = report.checks.filter((c) => c.support)
    expect(air).toHaveLength(4)
    expect(air.every((c) => !c.within && c.support!.normalGap < 1e-9 && c.support!.overhang > 1)).toBe(true)
    expect(report.evidence.filter((e) => e.method === 'sole' && e.state === 'attention')).toHaveLength(4)
  })
  it('keeps the boots on the deck, both pupils in the open lids, and both eyes on the plane after a change of view', () => {
    const plan = example('quay').plan
    for (const azimuth of [58, 60]) {
      const { board } = prepareDrawing({
        ...plan,
        layers: ['landmarks'],
        camera: { ...plan.camera, azimuth },
      })
      expect(board.report.checks).toHaveLength(14)
      const treads = board.report.checks.filter((c) => c.support)
      expect(treads).toHaveLength(4)
      for (const c of treads) {
        expect(c.support!.inside).toBe(true)
        expect(c.support!.inset).toBeGreaterThan(3)
        expect(c.support!.distance).toBeLessThan(1e-9)
      }
      expect(board.report.checks.every((c) => c.within)).toBe(true)
      const oru = board.report.controls.oru!
      for (const side of ['left', 'right']) {
        const pupil = oru['head-' + side + '-exposure'] as { fraction: number; center: boolean }
        expect(pupil.center).toBe(true)
        expect(pupil.fraction).toBeGreaterThan(0.97)
        expect(oru['head-' + side + '-gaze']).toMatchObject({ error: 0 })
      }
      for (const end of ['front', 'back'])
        expect(board.report.checks.find((c) => c.id === 'deck-' + end)?.value).toBeCloseTo(0, 7)
    }
  })
})
