import { describe, expect, it } from 'vitest'
import { constructDrawing, prepareDrawing, example, type StudyReport } from '../src/construction'
import { det, type P } from '../src/construction/space'
import { printedPieces } from '../src/construction/transfer'
import { Visibility } from '../src/construction/visibility'

const head = {
  ...example('watchmaker').plan.items[0],
  id: 'face',
  hair: 'none',
  bust: false,
  rotate: [0, 0, 0],
  gaze: [0, 0],
}
const camera = { projection: 'orthographic', span: 1.6, azimuth: 0, elevation: 0, target: [0, 0, 0] }
const settings = { layers: ['values', 'ink'], light: { mode: 'flat' }, items: [head], camera, size: 800 }
const area = (report: StudyReport, side: string, what = 'pupil') =>
  (report.controls.face![side + '-' + what + '-area'] as { px2: number }).px2
describe('Construction | paint follows the turning form', () => {
  it('keeps every face marking on its visible host triangle through an oblique turn in each lens', () => {
    for (const [projection, azimuth, elevation] of [
      ['orthographic', -56, 3],
      ['perspective', 54, 8],
      ['curvilinear', -43, -14],
    ] as const) {
      const { board } = prepareDrawing({
        ...settings,
        camera: { ...camera, projection, azimuth, elevation, distance: 2.8, fov: 35 },
      })
      let count = 0,
        max = 0
      const vis = new Visibility(board.faces)
      for (const f of board.faces) {
        if (!f.prints) continue
        if (f.id !== 'face-cranium') throw Error('Wrong host')
        const [a, b, c] = f.tri.map((v) => v.p) as [P, P, P]
        const visible = vis.patches(f)
        for (const x of f.prints) {
          for (const region of printedPieces(x, visible)) {
            for (const p of region) {
              count++
              max = Math.max(max, -det(a, b, p) / f.area, -det(b, c, p) / f.area, -det(c, a, p) / f.area)
            }
          }
        }
      }
      expect(count).toBeGreaterThan(100)
      expect(max).toBeLessThan(1e-6)
      expect(board.faces.some((f) => /-(pupil|iris|brow|white|parted|lash-band)$/.test(f.id))).toBe(false)
    }
  })
  it('matches a front-view disk, scales by area, and distinguishes a hidden pupil from a closed lid', () => {
    const { report: front } = constructDrawing(settings)
    const { report: twice } = constructDrawing({ ...settings, layers: ['ink'], size: 1600 })
    for (const side of ['left', 'right']) {
      const r = ((0.016 + 0.016 * 0.99) * 0.945 * 800) / camera.span
      // 56 points approximate the disk edge. A collider assertion alone
      // could pass with the entire eye missing.
      expect(area(front, side) / (Math.PI * r * r)).toBeCloseTo(1, 2)
      expect(area(twice, side) / area(front, side)).toBeCloseTo(4, 6)
    }
    const block = {
      type: 'solid',
      id: 'card',
      shape: 'box',
      at: [0.156, -0.011, 0.63],
      size: [0.13, 0.16, 0.05],
    }
    for (const items of [
      [head, block],
      [block, head],
    ]) {
      const { report } = constructDrawing({ ...settings, items })
      expect(area(report, 'left')).toBe(0)
      expect(area(report, 'right')).toBeCloseTo(area(front, 'right'), 5)
      expect(report.controls.face!['left-exposure']).toMatchObject({ center: true, closure: 0 })
      expect(report.evidence.some((e) => e.state === 'review' && e.finding.includes('Pupil area'))).toBe(true)
    }
  })
  it('retains the near eye, turns the far eye away, and hides all eye paint at the rear', () => {
    for (const azimuth of [-89, 89, 151]) {
      const { report } = constructDrawing({ ...settings, camera: { ...camera, azimuth } })
      const near = azimuth < 0 ? 'right' : 'left',
        far = azimuth < 0 ? 'left' : 'right'
      expect(area(report, far)).toBe(0)
      expect(area(report, far, 'white')).toBe(0)
      if (azimuth === 151) expect(area(report, near, 'white')).toBe(0)
      else {
        expect(area(report, near, 'white')).toBeGreaterThan(100)
        expect(area(report, near)).toBeGreaterThan(10)
      }
    }
  })
})

describe('Construction | graphics on an invented body', () => {
  const cylinder = {
    type: 'loft',
    id: 'drum',
    sections: [-1.4, 1.4].map((x) => ({ x, low: -1, high: 1, halfWidth: 1 })),
    around: 64,
    along: 36,
  }
  const base = { ...settings, camera: { ...camera, span: 4 }, size: 1600 }
  const label = (mode: string, shift = 0) => ({
    mode,
    fill: '#e08824',
    points: [
      [-0.67, -0.81 + shift],
      [0.67, -0.81 + shift],
      [0.67, 0.81 + shift],
      [-0.67, 0.81 + shift],
    ],
  })
  const aperture = { kind: 'bore', axis: [0, 0, 1], radius: 0.31, point: [0.07, 0.21, 0] }
  function paint(mode: string, azimuth = 0, shift = 0, cut = false) {
    const items = [{ ...cylinder, details: [label(mode, shift)], cuts: cut ? [aperture] : [] }]
    const r = constructDrawing({ ...base, camera: { ...base.camera, azimuth }, items }).report
    return (r.controls.drum!['detail-0-area'] as { px2: number }).px2 / (1600 / 4) ** 2
  }
  it('carries both signs across the seam and distinguishes true arc length from side height', () => {
    const wrapped = paint('wrap')
    expect(wrapped).toBeCloseTo(1.34 * 2 * Math.sin(0.81), 2)
    expect(paint('project')).toBeCloseTo(1.34 * 1.62, 6)
    expect(paint('wrap', 180)).toBe(0)
    for (const shift of [-Math.PI, Math.PI]) expect(paint('wrap', 180, shift)).toBeCloseTo(wrapped, 6)
    // Looking along the axis, the entire graphic is behind the end cap.
    expect(paint('project', 90)).toBeLessThan(1e-6)
  })
  it('subtracts a physical bore from the painted area of either mapping', () => {
    const change = Math.PI * 0.31 ** 2
    for (const mode of ['project', 'wrap']) {
      expect(paint(mode) - paint(mode, 0, 0, true)).toBeCloseTo(change, 2)
    }
    expect(paint('wrap', 180, -Math.PI, true)).toBeCloseTo(paint('wrap', 180, Math.PI, true), 6)
  })
  it('uses the visible triangles of a curved lens and rejects a crossed perimeter', () => {
    const mode = {
      ...base.camera,
      projection: 'curvilinear',
      distance: 2.45,
      fov: 68,
      azimuth: -18,
      elevation: 3,
    }
    const cylinder2 = {
      ...cylinder,
      around: 13,
      along: 5,
      details: [
        { ...label('wrap'), outline: false },
        {
          mode: 'project',
          fill: '#235275',
          points: [
            [0, 0.3],
            [0.5, 0],
            [0, 0.1],
            [-0.5, 0],
          ],
        },
      ],
    }
    const { board } = prepareDrawing({ ...base, camera: mode, items: [cylinder2] })
    const { report } = constructDrawing({ ...base, camera: mode, items: [cylinder2] })
    expect(board.faces.length).toBeGreaterThan(2 * 13 * 6)
    expect(board.faces.some((f) => f.prints?.length === 2)).toBe(true)
    expect(board.marks.some((m) => m.id === 'detail-0')).toBe(false)
    for (const k of [0, 1])
      expect((report.controls.drum!['detail-' + k + '-area'] as { px2: number }).px2).toBeGreaterThan(0)
    const crossed = {
      points: [
        [0, 0],
        [0.8, 0.8],
        [0, 0.8],
        [0.8, 0],
      ],
      fill: '#fe3300',
    }
    expect(() => constructDrawing({ ...base, items: [{ ...cylinder, details: [crossed] }] })).toThrow(
      /perimeter/,
    )
  })
})

describe('Construction | overlapping paint', () => {
  it('stops an earlier outline under later paint on the same surface in ink and color', () => {
    const body = {
      type: 'loft',
      id: 'can',
      sections: [-1, 1].map((x) => ({ x, low: -1, high: 1, halfWidth: 1 })),
      along: 12,
      around: 42,
    }
    const ribbon = {
      id: 'band',
      fill: '#aabbcc',
      mode: 'wrap',
      points: [
        [-0.91, -0.15],
        [0.91, -0.15],
        [0.91, 0.15],
        [-0.91, 0.15],
      ],
    }
    const cover = {
      id: 'stencil',
      fill: '#dab954',
      mode: 'project',
      points: [
        [-0.32, -0.8],
        [0.32, -0.8],
        [0.32, 0.8],
        [-0.32, 0.8],
      ],
    }
    for (const layers of [['ink'], ['ink', 'values']]) {
      const p = { ...settings, camera: { ...camera, span: 3 }, layers }
      const runs = (details: unknown[]) =>
        prepareDrawing({ ...p, items: [{ ...body, details }] })
          .board.marks.filter((m) => m.id === 'detail-band')
          .flatMap((m) => m.space!.slice(1).map((v, i) => [m.space![i]!.p[0], v.p[0]] as P))
      const hidden = runs([ribbon, cover]),
        visible = runs([cover, ribbon])
      expect(hidden.length).toBeGreaterThan(0)
      for (const [a, b] of hidden) expect(Math.min(Math.abs(a), Math.abs(b)) * 1.5).toBeGreaterThan(0.31999)
      expect(visible.some(([a, b]) => Math.abs(a + b) < 0.13)).toBe(true)
      expect(() => runs([cover, cover])).toThrow(/detail id/)
    }
  })
})
