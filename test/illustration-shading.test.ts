import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { compileToSvg } from '../src/compile/resolve'
import { buildDesign } from '../src/illustration/design'
import { gradientMesh, compileMesh } from '../src/illustration/mesh'
import { shadePlates } from '../src/tools/shade-review'
import { xmlToDocument, documentToXml } from '../src/ir/xml'
import { renderIsolated } from '../src/raster/isolated'

const source = (body: string, angle = 0) =>
  xmlToDocument(`<Document size="512" lightAngle="${angle}"><Root>${body}</Root></Document>`)
const disk = '<Circle center="0 0" r=".25" fill="#804020"/>'
const pass = (mode: string, marks = disk, bg = 'backdrop="#4080ff"') =>
  `<Shade id="patch" pass="shadow" blend="${mode}" ${bg} opacity=".6">${marks}</Shade>`
const node = (y: number, color = '#371124', slope = 0) => ({ y, color, slope })
const grid = {
  columns: [-1, 0, 1],
  rows: [
    [node(-1), node(-1), node(-1)],
    [node(0), node(0.32, '#ffb712', 0.13), node(0.08)],
    [node(1), node(1), node(1)],
  ],
}
describe('material and light coordinates', () => {
  it('precomposes solid multiply and screen in sRGB without changing the source', () => {
    for (const [mode, expected] of [
      ['multiply', '#202020'],
      ['screen', '#a0a0ff'],
    ] as const) {
      const doc = source(pass(mode))
      const { svg, warnings } = compileToSvg(doc)
      expect(svg).toContain(expected)
      expect(svg).toContain('opacity="0.6"')
      expect(warnings).toEqual([])
      expect(documentToXml(doc)).toContain('#804020')
    }
  })
  it('keeps the normal editable pass and reports unsupported blends and backdrops', () => {
    for (const sample of [
      pass('overlay'),
      pass('screen', disk + disk),
      pass('multiply', disk, ''),
      pass('screen', disk, 'backdrop="url(wash)"'),
      pass('screen', disk.replace('/>', ' stroke="#ffffff"/>')),
    ]) {
      const doc = source(sample)
      const { svg, warnings } = compileToSvg(doc)
      expect(warnings.join(' ')).toMatch(/patch: .*normal opacity/)
      expect(buildDesign(doc).controls.patch).toMatchObject({ applied: 'normal' })
      expect(svg).toContain('#804020')
      expect(documentToXml(doc)).toContain('<Shade')
    }
  })
  it('aims through mirrored nonuniform transforms and leaves material space fixed', () => {
    const s = `<Group scale="-2 1"><Shade pass="highlight" space="light" pivot=".1 .2" id="spec">${disk}</Shade><Shade id="bounce" pass="reflected-light">${disk}</Shade></Group>`
    const { controls } = buildDesign(source(s, 45))
    expect(controls.bounce).toMatchObject({ rotation: 0 })
    expect((controls.spec as { rotation: number }).rotation).toBeCloseTo(116.565, 3)
  })
  it('drives M64 surface mapping and M69 cast direction from one optional key', () => {
    const s = `<Surface id="arm" radii=".2 .25" keySpace="light" key="1 0 1"/><Circle id="drop" center="0 0" r=".1"/><CastShadow id="edge" caster="drop" receiver="arm" separation=".1"/>`
    const a = buildDesign(source(s, 90))
    expect((a.controls.edge as { offset: number[] }).offset[1]).toBeCloseTo(-0.1)
    expect(compileToSvg(a.doc).svg).toContain('shadow-edge')
    const b = buildDesign(source(s.replace('keySpace="light"', ''), 90))
    expect(b.controls.arm).toMatchObject({ key: [1, 0, 1] })
  })
})
describe('portable shared gradient mesh', () => {
  it('rejects reversed columns, ragged patches and hidden folds between well-ordered nodes', () => {
    expect(() => gradientMesh.parse({ ...grid, columns: [1, 0, -1] })).toThrow(/increase/)
    expect(() => gradientMesh.parse({ ...grid, rows: grid.rows.map((r) => r.slice(1)) })).toThrow(/shared/)
    const bad = structuredClone(grid)
    bad.rows[1]![1]!.slope = 5
    expect(() => gradientMesh.parse(bad)).toThrow(/Folded/)
    expect(() => source('<GradientMesh id="m" columns="0 1"><Path/></GradientMesh>')).toThrow(/Row/)
  })
  it('uses one depth on both sides of a curved seam with no alpha holes', () => {
    const { defs, parts, report } = compileMesh('cloth', grid)
    expect(report.mode).toBe('mesh')
    expect(report.strips).toBeLessThanOrEqual(96)
    expect(defs).toHaveLength(parts.length)
    const { svg } = compileToSvg({ size: 512, root: { kind: 'group', children: parts }, defs })
    expect(svg).not.toMatch(/meshgradient|<image|<filter/i)
    const { bytes } = renderIsolated(svg, { width: 256, raw: true })
    let alpha = 255
    for (let y = 1; y < 255; y++)
      for (let x = 1; x < 255; x++) alpha = Math.min(alpha, bytes[(y * 256 + x) * 4 + 3]!)
    expect(alpha).toBe(255)
  })
  it('keeps fallback colors editable and reports both error and output limits', () => {
    for (const params of [{ maxStrips: 1 }, { tolerance: 0.2 }]) {
      const mesh = gradientMesh.parse({ ...grid, ...params, fallback: ['#fda897', '#fefba2'] })
      const doc = source('')
      doc.root.children.push({ kind: 'group', mesh, id: 'cloth', children: [] })
      const xml = documentToXml(doc)
      const { svg, warnings } = compileToSvg(xmlToDocument(xml))
      expect(warnings[0]).toMatch(/linear gradient fallback/)
      expect(svg).toContain('#fda897')
      expect(xml).toContain('<GradientMesh')
      expect(svg).not.toContain('cloth-band')
    }
  })
  it('refuses generated ID collisions', () => {
    const doc = source('<Group id="cloth-ramp-0"/>')
    doc.root.children.push({ kind: 'group', id: 'cloth', mesh: gradientMesh.parse(grid), children: [] })
    expect(() => compileToSvg(doc)).toThrow(/Duplicate/)
  })
  it('reopens Kestrel, retains the mesh and changes only light-driven controls', () => {
    const xml = readFileSync('examples/illustration/phase-6/kestrel-light.xml', 'utf8')
    const doc = xmlToDocument(xml)
    expect(documentToXml(doc)).toBe(xml)
    const a = shadePlates(doc, 36),
      b = shadePlates(doc, 158)
    expect(a.controls['skin-turn']).toMatchObject({ mode: 'mesh', strips: 72 })
    expect(a.controls['skin-turn']).toEqual(b.controls['skin-turn'])
    expect(a.controls['hard-glint']).not.toEqual(b.controls['hard-glint'])
    expect(a.warnings).toEqual([])
    expect(a.plates.highlights).not.toEqual(b.plates.highlights)
    expect(a.plates.grayscale).not.toContain('#ff9c33')
    expect(a.plates.color).toEqual(compileToSvg(doc).svg)
  })
})
