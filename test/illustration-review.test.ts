import { test, expect } from 'vitest'
import { reviewSvg } from '../src/illustration/review'
import { proof } from '../src/tools/illustration-cli'
import { compileToSvg } from '../src/compile/resolve'
import { xmlToDocument, documentToXml } from '../src/ir/xml'
const svg = (d: string) => '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">' + d + '</svg>'
test('scale survives MoonXML and SVG export at the far edge of Solar Tide', () => {
  const doc = xmlToDocument(
    '<Document size="1200"><Root><Group scale="0.0016666666666666668 -0.0016666666666666668"><Circle center="1 2" r="1"/></Group></Root></Document>',
  )
  const out = compileToSvg(xmlToDocument(documentToXml(doc))).svg
  const n = Number(out.match(/matrix\((0\.\d+)/)?.[1])
  expect(n * 600 * 1200).toBeCloseTo(1200, 7)
})
test('geometry checks include transforms, crossings, hairlines and small gaps', () => {
  const input = svg(
    '<g transform="translate(10 5) scale(2)" fill="none" stroke="#000" stroke-width=".1"><path id="cross" d="M0 0 L10 10 0 10 10 0"/><path id="gap" d="M10.2 0 L12 5"/></g>',
  )
  const notes = reviewSvg(input, 100).findings
  expect(notes).toContainEqual({ target: 'cross', code: 'self-crossing', point: { x: 20, y: 15 } })
  expect(notes.map((x) => x.code)).toEqual(expect.arrayContaining(['thin-stroke', 'near-endpoints']))
  expect(reviewSvg(input, 1000).findings.map((x) => x.code)).toEqual(['self-crossing'])
})
test('reports coverage and rejects unsafe input', () => {
  expect(() => reviewSvg(svg('<script/>'))).toThrow()
  expect(() => reviewSvg(svg('<rect clip-path="url(#missing)"/>'))).toThrow()
  expect(reviewSvg(svg('<clipPath id="empty"/><path d="m1 2l3 4"/>')).findings.map((x) => x.code)).toEqual([
    'unchecked-path',
    'empty-clip',
  ])
})
test('proofs preserve group selection', () => {
  const src = svg('<g id="shadow-1"><path d="M0 0 L1 2"/></g><circle r="1"/>')
  expect(proof(src, 'shadow')).toContain('<circle r="1" display="none"')
  expect(proof(src, 'flat')).toContain('id="shadow-1" display="none"')
})
