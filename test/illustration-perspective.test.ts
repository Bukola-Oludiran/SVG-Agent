import { it, describe, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { bakePerspective } from '../src/illustration/bake'
import { projectGuides, perspectiveSchema, snapPoint, vanishing } from '../src/illustration/perspective'
import { project, unproject, type Lens } from '../src/film/projection'
import { xmlToDocument, documentToXml } from '../src/ir/xml'
import { compileToSvg } from '../src/compile/resolve'
import { toPixel } from '../src/coords/space'
import { guideSvg, shotSvg } from '../src/tools/perspective-review'
import { contourIndex } from '../src/illustration/contour'

const lens: Lens = {
  position: [0, 0, -10],
  yaw: 0,
  pitch: 0,
  roll: 0,
  near: 0.1,
  focal: 1000,
  principal: [960, 540],
}
const rig = () =>
  perspectiveSchema.parse({
    views: [{ ...lens, id: 'front' }],
    height: 1080,
    points: [{ id: 'point', at: [2, 1, 0] }],
  })
const xml = readFileSync('examples/illustration/phase-6/beacon.xml', 'utf8')
describe('perspective construction', () => {
  it('maps calibrated pixels into the centered drawing crop and back', () => {
    const p = rig(),
      r = projectGuides(p, 1920)
    const a = r.points[0]!
    expect(a.projection?.point).toEqual([1160, 640])
    expect(a.drawing).toEqual([200 / 960, -100 / 960])
    expect(r.lines.some((l) => l.role === 'horizon' && l.a[1] === 540 && l.b[1] === 540)).toBe(true)
    expect(r.lines.some((l) => l.role === 'grid')).toBe(true)
    expect(r.directions[0]).toEqual({ kind: 'parallel', direction: [1, 0] })
    expect(r.directions[1]).toEqual({ kind: 'finite', point: [960, 540] })
  })
  it('round-trips shifted lenses with roll and clips parallel lines and a grid crossing the eye', () => {
    const p = rig(),
      v = p.views[0]!
    Object.assign(v, { yaw: -21, pitch: 17, roll: 23, principal: [783, 671] })
    const world = unproject(v, [325, 240], 12)
    const result = project(v, world)
    expect(result.point[0]).toBeCloseTo(325, 8)
    expect(result.point[1]).toBeCloseTo(240, 8)
    expect(result.depth).toBeCloseTo(12, 8)
    const r = projectGuides(p, 1920)
    expect(vanishing(lens, [1, 0, 1e-12]).kind).toBe('parallel')
    for (const l of r.lines)
      for (const [x, y] of [l.a, l.b]) {
        expect(x >= -1e-6 && x <= 1920.000001 && y >= -1e-6 && y <= 1080.000001).toBe(true)
      }
    expect(guideSvg(r)).not.toMatch(/NaN|Infinity/)
  })
  it('preserves authored coordinates for axis, plane and cylinder snaps', () => {
    const p = rig(),
      q = p.points[0]!
    q.direction = [0, 0, 2]
    q.origin = [0, 0, 3]
    q.snap = 'axis'
    expect(snapPoint(q)).toEqual([0, 0, 0])
    q.snap = 'plane'
    expect(snapPoint(q)).toEqual([2, 1, 3])
    q.snap = 'surface'
    q.radius = 7
    expect(Math.hypot(...snapPoint(q))).toBeCloseTo(7)
    expect(projectGuides(p, 1920).points[0]!.authored).toEqual([2, 1, 0])
    expect(() => snapPoint({ ...q, at: [0, 0, 5] })).toThrow(/Ambiguous/)
  })
  it('clips an ellipse across the near plane and omits hidden points', () => {
    const p = rig()
    p.ellipses.push({ id: 'ring', center: [0, 0, -9.8], u: [1, 0, 0], v: [0, 1, 0.5] })
    p.points[0]!.at = [0, 0, -12]
    const r = projectGuides(p, 1920)
    expect(r.warnings).toHaveLength(2)
    expect(r.points[0]!.projection).toBeNull()
    expect(r.ellipses[0]!.edge).toContain(null)
    expect(guideSvg(r)).not.toMatch(/NaN|Infinity/)
  })
  it('rejects an ambiguous rig, a repeated pin, and an unusable plane', () => {
    expect(() => xmlToDocument(xml.replace('id="quarter"', 'id="front"'))).toThrow()
    expect(() =>
      xmlToDocument(
        xml.replace('</Perspective>', '<Pin target="thumb" index="3" point="tip"/></Perspective>'),
      ),
    ).toThrow()
    expect(() =>
      perspectiveSchema.parse({ ...rig(), planes: [{ target: 'bad', origin: [0, 0, 0], up: [1, 0, 0] }] }),
    ).toThrow()
  })
})
describe('beacon grip', () => {
  it('bakes three guide-free views with independent thumb and wrist checks', () => {
    const d = xmlToDocument(xml)
    expect(documentToXml(d)).toBe(xml)
    for (const view of ['front', 'quarter', 'low']) {
      const { doc, report: r } = bakePerspective(d, view)
      expect(r.warnings).toEqual([])
      expect(r.grip!.fingers.map((f) => f.behind)).toEqual([true, true, true, true])
      expect(r.grip!.thumbBehind).toBe(false)
      expect(Math.abs(r.grip!.palmWidth! / r.grip!.referenceWidth! - 1)).toBeLessThan(0.1)
      const baked = documentToXml(doc)
      expect(baked).not.toMatch(/Perspective|Guide|<Pin /)
      const reopened = xmlToDocument(baked)
      const thumb = contourIndex(reopened).find((p) => p.target === 'thumb')!.segments[3]!
      if (thumb.op === 'Z') throw Error('Missing thumb anchor')
      const pos = toPixel(thumb.to, 1920),
        ref = r.points.find((p) => p.id === 'tip')!.projection!.point
      expect(Math.hypot(pos.x - ref[0], pos.y - 420 - ref[1])).toBeLessThan(0.01)
      const out = shotSvg(compileToSvg(reopened).svg, 1920, 1080)
      expect(out).toContain('viewBox="0 420 1920 1080"')
      expect(out).not.toMatch(/Guide|near-rim|<image/)
      expect(out.indexOf('id="hooked-tips"')).toBeLessThan(out.indexOf('id="instrument"'))
      expect(out.indexOf('id="instrument"')).toBeLessThan(out.indexOf('id="thumb-layer"'))
    }
    expect(documentToXml(d)).toBe(xml)
  })
  it('warns on a reversed hand and inconsistent width, and tests occlusion against the disk', () => {
    const p = xmlToDocument(xml).perspective!
    p.grip!.inward = [-1, 0, 0]
    p.grip!.width = 10
    p.points.find((q) => q.id === 'tip1')!.at = [890, 0, 132]
    const r = projectGuides(p, 1920)
    expect(r.warnings).toEqual(expect.arrayContaining(['Reversed grip direction', 'Inconsistent palm scale']))
    expect(r.grip!.fingers[0]!.behind).toBe(false)
  })
  it('allows silhouette swaps and explicit painter order without mutating another view', () => {
    const d = xmlToDocument(xml),
      v = d.perspective!.views[0]!
    v.hide = ['hooked-tips']
    v.order = d.root.children
      .map((c) => c.id!)
      .filter((id) => id !== 'hooked-tips')
      .reverse()
    const a = bakePerspective(d).doc
    expect(a.root.children.map((c) => c.id)).toEqual(v.order)
    expect(bakePerspective(d, 'low').doc.root.children[0]!.id).toBe('sky')
    v.order.pop()
    expect(() => bakePerspective(d)).toThrow(/visible root/)
  })
  it('protects the source on a failed bake and reopens the original view', () => {
    const d = xmlToDocument(xml)
    const pin = d.perspective!.pins[0]!
    pin.point = 'behind'
    d.perspective!.points.push({ id: 'behind', at: [0, 0, -2200] })
    const snapshot = documentToXml(d)
    expect(() => bakePerspective(d)).toThrow(/near-plane/)
    expect(documentToXml(d)).toBe(snapshot)
    expect(compileToSvg(xmlToDocument(xml)).warnings).toEqual([])
  })
})
