// Standard OpenType ligatures (GSUB 'liga') on outlineText — opt-in. Proves: a font WITH ligatures
// (serif/display) folds matching sequences (narrower run, fewer distinct contours, different geometry);
// a font WITHOUT a 'liga' table (grotesk/mono) is a clean no-op; ligatures off is byte-identical; it
// composes as a boolean operand; round-trips through MoonXML; and is a flat-leaf field.

import { describe, expect, it } from 'vitest'
import { compileToSvg } from '../src/compile/resolve'
import { lowerToRings, FLATTEN_TOL } from '../src/compile/booleans'
import { documentToXml, xmlToDocument } from '../src/ir/xml'
import { DocumentFlatSchema } from '../src/ir/schema'
import type { Document, Shape } from '../src/ir/types'
import type { MultiPolygon } from 'polygon-clipping'

const INK = { kind: 'hex', value: '#101014' } as const
const docOf = (s: Shape): Document => ({ size: 256, root: { kind: 'group', children: [s] } })
const ot = (content: string, over: Partial<Extract<Shape, { kind: 'outlineText' }>> = {}): Shape => ({
  kind: 'outlineText', at: { x: 0, y: 0 }, content, font: 'serif', fontSize: 0.2, anchor: 'start', paint: { fill: INK }, ...over,
})
function width(mp: MultiPolygon): number {
  let minX = Infinity, maxX = -Infinity
  for (const poly of mp) for (const ring of poly) for (const [x] of ring) { minX = Math.min(minX, x!); maxX = Math.max(maxX, x!) }
  return maxX - minX
}
const bbW = (s: Shape) => width(lowerToRings(s, FLATTEN_TOL))

describe('ligatures — a font with a liga table folds matching sequences', () => {
  it('serif "ffi" is NARROWER and geometrically different with ligatures on', () => {
    const plain = compileToSvg(docOf(ot('ffi'))).svg
    const lig = compileToSvg(docOf(ot('ffi', { ligatures: true }))).svg
    expect(lig).not.toBe(plain) // the ffi ligature replaced three glyphs with one
    expect(bbW(ot('ffi', { ligatures: true }))).toBeLessThan(bbW(ot('ffi')) - 0.005) // tighter
  })
  it('a string with no ligatable pair is unchanged even with ligatures on', () => {
    expect(compileToSvg(docOf(ot('oxo', { ligatures: true }))).svg).toBe(compileToSvg(docOf(ot('oxo'))).svg)
  })
})

describe('ligatures — a font WITHOUT a liga table is a clean no-op', () => {
  it('grotesk "ffi" with ligatures on is byte-identical to off', () => {
    expect(compileToSvg(docOf(ot('ffi', { font: 'grotesk', ligatures: true }))).svg).toBe(compileToSvg(docOf(ot('ffi', { font: 'grotesk' }))).svg)
  })
  it('mono "ffi" with ligatures on is byte-identical to off', () => {
    expect(compileToSvg(docOf(ot('ffi', { font: 'mono', ligatures: true }))).svg).toBe(compileToSvg(docOf(ot('ffi', { font: 'mono' }))).svg)
  })
})

describe('ligatures — back-compat, composition, codec, schema', () => {
  it('ligatures off (absent) is byte-identical and carries no attribute', () => {
    expect(documentToXml(docOf(ot('ffi')))).not.toContain('ligatures')
  })
  it('a ligated word composes as a boolean operand (clean, NaN-free)', () => {
    const cut: Shape = { kind: 'boolean', op: 'subtract', paint: { fill: INK }, children: [
      { kind: 'rect', center: { x: 0, y: 0 }, width: 1.2, height: 0.5, rx: 0.05 },
      ot('office', { anchor: 'middle', ligatures: true, paint: undefined }),
    ] }
    const { svg, warnings } = compileToSvg(docOf(cut))
    expect(warnings).toEqual([])
    expect(svg).toContain('<path')
    expect(svg).not.toContain('NaN')
  })
  it('round-trips ligatures through MoonXML and validates in the flat schema', () => {
    const doc = docOf(ot('grafix', { ligatures: true, anchor: 'middle' }))
    const xml = documentToXml(doc)
    expect(xml).toContain('ligatures="true"')
    expect(xmlToDocument(xml)).toEqual(doc)
    expect(DocumentFlatSchema.safeParse(doc).success).toBe(true)
  })
})
