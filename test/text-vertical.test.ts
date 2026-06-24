// Vertical text: stack the run's glyphs in a column (top→bottom), each horizontally centered on at.x,
// baselines `step` (= fontSize) apart. `anchor` is reinterpreted as VERTICAL alignment. Proves: the run
// is tall not wide; rows are one step apart (a whitespace char holds a blank row); anchor moves the
// column up/down; absent is byte-identical; it composes as a boolean operand; onPath wins over vertical;
// round-trips + flat schema.

import { describe, expect, it } from 'vitest'
import { compileToSvg } from '../src/compile/resolve'
import { lowerToRings, FLATTEN_TOL } from '../src/compile/booleans'
import { documentToXml, xmlToDocument } from '../src/ir/xml'
import { DocumentFlatSchema } from '../src/ir/schema'
import type { Document, PathCmd, Shape } from '../src/ir/types'
import type { MultiPolygon } from 'polygon-clipping'

const INK = { kind: 'hex', value: '#101014' } as const
const docOf = (s: Shape): Document => ({ size: 256, root: { kind: 'group', children: [s] } })
const ot = (content: string, over: Partial<Extract<Shape, { kind: 'outlineText' }>> = {}): Shape => ({
  kind: 'outlineText', at: { x: 0, y: 0 }, content, font: 'grotesk', fontSize: 0.2, anchor: 'middle', paint: { fill: INK }, ...over,
})
function bbox(mp: MultiPolygon): { w: number; h: number; minX: number; maxX: number; minY: number; maxY: number; cx: number; cy: number } {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity
  for (const poly of mp) for (const ring of poly) for (const [x, y] of ring) {
    minX = Math.min(minX, x!); minY = Math.min(minY, y!); maxX = Math.max(maxX, x!); maxY = Math.max(maxY, y!)
  }
  return { w: maxX - minX, h: maxY - minY, minX, maxX, minY, maxY, cx: (minX + maxX) / 2, cy: (minY + maxY) / 2 }
}
const bb = (s: Shape) => bbox(lowerToRings(s, FLATTEN_TOL))

describe('vertical — stacks the column tall, not wide', () => {
  it('a vertical run is taller than wide, and taller than the same run laid horizontally', () => {
    const horiz = bb(ot('ABC'))
    const vert = bb(ot('ABC', { vertical: true }))
    expect(vert.h).toBeGreaterThan(vert.w)
    expect(vert.h).toBeGreaterThan(horiz.h * 2) // a 3-glyph column is much taller than one line
    expect(vert.w).toBeLessThan(horiz.w) // and narrower (one glyph wide, not three)
  })
  it('each glyph is horizontally centered on at.x', () => {
    expect(Math.abs(bb(ot('AWI', { vertical: true })).cx)).toBeLessThan(0.02)
  })
  it('adding a row adds exactly one step (= fontSize) of height', () => {
    const two = bb(ot('AB', { vertical: true })).h
    const three = bb(ot('ABC', { vertical: true })).h
    expect(Math.abs((three - two) - 0.2)).toBeLessThan(0.02) // fontSize 0.2 step
  })
  it('a whitespace char holds a blank row (it advances the column)', () => {
    const gap = bb(ot('A C', { vertical: true })).h // A, blank, C → 2 steps apart
    const tight = bb(ot('AC', { vertical: true })).h // A, C → 1 step apart
    expect(gap - tight).toBeGreaterThan(0.15) // ~one extra step
  })
})

describe('vertical — anchor aligns the column vertically', () => {
  it('start sits the column BELOW at.y, end ABOVE, middle straddles it', () => {
    const start = bb(ot('ABC', { vertical: true, anchor: 'start' })).cy
    const middle = bb(ot('ABC', { vertical: true, anchor: 'middle' })).cy
    const end = bb(ot('ABC', { vertical: true, anchor: 'end' })).cy
    expect(start).toBeLessThan(0) // column descends from the top baseline at y=0
    expect(end).toBeGreaterThan(0) // column climbs above y=0
    expect(start).toBeLessThan(middle)
    expect(middle).toBeLessThan(end)
  })
})

describe('vertical — back-compat, composition, precedence, codec, schema', () => {
  it('vertical absent is byte-identical and carries no attribute', () => {
    expect(documentToXml(docOf(ot('ABC')))).not.toContain('vertical')
  })
  it('a vertical column composes as a boolean operand (clean, NaN-free)', () => {
    const cut: Shape = { kind: 'boolean', op: 'subtract', paint: { fill: INK }, children: [
      { kind: 'rect', center: { x: 0, y: 0 }, width: 0.5, height: 1.2, rx: 0.04 },
      ot('SPINE', { fontSize: 0.16, vertical: true, paint: undefined }),
    ] }
    const { svg, warnings } = compileToSvg(docOf(cut))
    expect(warnings).toEqual([])
    expect(svg).toContain('<path')
    expect(svg).not.toContain('NaN')
  })
  it('onPath takes precedence over vertical, and the ignored vertical is WARNED (not silent)', () => {
    const spine: PathCmd[] = [{ op: 'M', to: { x: -0.4, y: 0 } }, { op: 'L', to: { x: 0.4, y: 0 } }]
    const onPathOnly = compileToSvg(docOf(ot('AB', { fontSize: 0.1, onPath: { commands: spine } }))).svg
    const res = compileToSvg(docOf(ot('AB', { fontSize: 0.1, vertical: true, onPath: { commands: spine } })))
    expect(res.svg).toBe(onPathOnly) // vertical is ignored when onPath is set
    expect(res.warnings.some((w) => w.includes('vertical is ignored'))).toBe(true) // ...and surfaced, not silent
  })
  it('vertical + warp composes (finite, no NaN)', () => {
    const { svg, warnings } = compileToSvg(docOf(ot('GO', { vertical: true, warp: { style: 'bulge', bend: 0.4 } })))
    expect(warnings).toEqual([])
    expect(svg).not.toContain('NaN')
  })
  it('round-trips vertical through MoonXML and validates in the flat schema', () => {
    const doc = docOf(ot('VOID', { vertical: true, fontSize: 0.13 }))
    const xml = documentToXml(doc)
    expect(xml).toContain('vertical="true"')
    expect(xmlToDocument(xml)).toEqual(doc)
    expect(DocumentFlatSchema.safeParse(doc).success).toBe(true)
  })
})
