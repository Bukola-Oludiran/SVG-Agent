// Advanced typography on outlineText: smallcaps (per-letter two-size run), baselineShift (vertical
// offset), and multi-line stacking via '\n' + leading. Proves each is exact + deterministic, composes
// as a boolean operand, is byte-identical when absent, round-trips through MoonXML, and validates in the
// flat weak-model schema (these are simple scalars/bools, broadly useful — so they live in the leaf).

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
  kind: 'outlineText', at: { x: 0, y: 0 }, content, font: 'grotesk', fontSize: 0.2, anchor: 'start', paint: { fill: INK }, ...over,
})

function bbox(mp: MultiPolygon): { w: number; h: number; minX: number; minY: number; maxX: number; maxY: number } {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity
  for (const poly of mp) for (const ring of poly) for (const [x, y] of ring) {
    minX = Math.min(minX, x!); minY = Math.min(minY, y!); maxX = Math.max(maxX, x!); maxY = Math.max(maxY, y!)
  }
  return { w: maxX - minX, h: maxY - minY, minX, minY, maxX, maxY }
}
const bb = (s: Shape) => bbox(lowerToRings(s, FLATTEN_TOL))
const SMALLCAPS_SCALE = 0.78

describe('typography — smallcaps renders lowercase as scaled uppercase glyphs', () => {
  it('a smallcaps lowercase run is exactly SMALLCAPS_SCALE × the same letters as full caps', () => {
    const caps = bb(ot('AA')) // two full cap-A
    const small = bb(ot('aa', { smallcaps: true })) // two SMALL cap-A (same glyph, scaled)
    expect(Math.abs(small.h / caps.h - SMALLCAPS_SCALE)).toBeLessThan(0.005)
    expect(Math.abs(small.w / caps.w - SMALLCAPS_SCALE)).toBeLessThan(0.01) // width scales too (advance shrank)
  })
  it('an already-uppercase letter is NOT shrunk; a mixed run keeps caps full-height', () => {
    const full = bb(ot('A'))
    const mixedSc = bb(ot('Aa', { smallcaps: true })) // A full, a small → the tall A sets the height
    expect(Math.abs(mixedSc.h - full.h)).toBeLessThan(1e-9)
  })
  it('smallcaps changes geometry vs the same content without it', () => {
    expect(compileToSvg(docOf(ot('lab', { smallcaps: true }))).svg).not.toBe(compileToSvg(docOf(ot('lab'))).svg)
  })
  it('a multi-codepoint uppercase (ß→"SS") is left UNSCALED, not silently reduced to one glyph', () => {
    // ß.toUpperCase() is 'SS' (2 chars) — can't be one glyph, so smallcaps must skip it. Byte-identical
    // to plain ß proves it was neither shrunk nor truncated to a lone 'S'.
    expect(compileToSvg(docOf(ot('ß', { smallcaps: true }))).svg).toBe(compileToSvg(docOf(ot('ß'))).svg)
  })
})

describe('typography — baselineShift offsets the run', () => {
  it('straight: shifts the WHOLE run vertically by exactly the shift (+up)', () => {
    const base = bb(ot('HI'))
    const up = bb(ot('HI', { baselineShift: 0.1 }))
    expect(Math.abs(up.minY - (base.minY + 0.1))).toBeLessThan(1e-9)
    expect(Math.abs(up.maxY - (base.maxY + 0.1))).toBeLessThan(1e-9)
    expect(Math.abs(up.w - base.w)).toBeLessThan(1e-9) // horizontal unchanged
  })
  it('on a horizontal path: baselineShift lifts the run perpendicular to the spine (here, +up)', () => {
    const spine: PathCmd[] = [{ op: 'M', to: { x: 0, y: 0 } }, { op: 'L', to: { x: 0.8, y: 0 } }]
    const base = bb(ot('HI', { onPath: { commands: spine } }))
    const up = bb(ot('HI', { onPath: { commands: spine }, baselineShift: 0.1 }))
    expect(Math.abs(up.minY - (base.minY + 0.1))).toBeLessThan(1e-6)
    expect(Math.abs(up.maxY - (base.maxY + 0.1))).toBeLessThan(1e-6)
  })
})

describe('typography — multi-line stacking via newlines + leading', () => {
  it('stacks lines exactly `leading` apart (height = single line + leading)', () => {
    const single = bb(ot('HI'))
    const two = bb(ot('HI\nHI', { leading: 0.3 }))
    expect(Math.abs(two.h - (single.h + 0.3))).toBeLessThan(1e-9)
    expect(two.minY).toBeLessThan(single.minY) // the second line sits BELOW the first
  })
  it('unset leading on multi-line content defaults to 1.2 × fontSize', () => {
    const single = bb(ot('HI'))
    const two = bb(ot('HI\nHI')) // fontSize 0.2 → default leading 0.24
    expect(Math.abs(two.h - (single.h + 0.2 * 1.2))).toBeLessThan(1e-9)
  })
  it('each line is anchored INDEPENDENTLY by its own width (anchor="middle" centers narrow + wide lines alike)', () => {
    // A narrow line over a wide line, both centered → each line's own x-center sits at at.x (0), so they
    // do NOT share a left edge. This pins the per-line anchorShift in straightLineRings.
    const mp = lowerToRings(ot('I\nWWWW', { anchor: 'middle', leading: 0.3 }), FLATTEN_TOL)
    const vs: [number, number][] = []
    for (const poly of mp) for (const ring of poly) for (const [x, y] of ring) vs.push([x!, y!])
    const topX = vs.filter((v) => v[1] > -0.08).map((v) => v[0]) // line 0 ("I") sits at baseline y≈0
    const botX = vs.filter((v) => v[1] < -0.08).map((v) => v[0]) // line 1 ("WWWW") at baseline y≈−0.3
    const center = (xs: number[]) => (Math.min(...xs) + Math.max(...xs)) / 2
    expect(Math.abs(center(topX))).toBeLessThan(0.02) // narrow line centered on 0
    expect(Math.abs(center(botX))).toBeLessThan(0.02) // wide line centered on 0 too
  })
  it('a TRAILING newline does not add a phantom blank line (no silent height growth)', () => {
    const single = bb(ot('HI'))
    const trailing = bb(ot('HI\n')) // ['HI',''] — the empty line must be dropped, not stacked
    expect(Math.abs(trailing.h - single.h)).toBeLessThan(1e-9)
  })
  it('on a path, newlines collapse to spaces — one line, no doubling', () => {
    const spine: PathCmd[] = [{ op: 'M', to: { x: -0.6, y: 0 } }, { op: 'L', to: { x: 0.6, y: 0 } }]
    const single = bb(ot('HI', { fontSize: 0.1, anchor: 'middle', onPath: { commands: spine } }))
    const onPath = bb(ot('HI\nHI', { fontSize: 0.1, anchor: 'middle', onPath: { commands: spine } }))
    expect(onPath.h).toBeLessThan(single.h + 0.02) // NOT stacked (would be ~2× taller)
    const { warnings, svg } = compileToSvg(docOf(ot('HI\nHI', { fontSize: 0.1, anchor: 'middle', onPath: { commands: spine } })))
    expect(warnings).toEqual([])
    expect(svg).toContain('<path')
  })
})

describe('typography — composition, back-compat, codec, schema', () => {
  it('smallcaps + baselineShift compose as a boolean operand (clean, NaN-free)', () => {
    const cut: Shape = { kind: 'boolean', op: 'subtract', paint: { fill: INK }, children: [
      { kind: 'rect', center: { x: 0, y: 0 }, width: 1.2, height: 0.5, rx: 0.05 },
      ot('co', { fontSize: 0.3, anchor: 'middle', smallcaps: true, baselineShift: -0.02, paint: undefined }),
    ] }
    const { svg, warnings } = compileToSvg(docOf(cut))
    expect(warnings).toEqual([])
    expect(svg).toContain('<path')
    expect(svg).not.toContain('NaN')
  })
  it('absent (no new fields) is byte-identical', () => {
    const a = compileToSvg(docOf(ot('Plain'))).svg
    const b = compileToSvg(docOf(ot('Plain'))).svg
    expect(b).toBe(a)
    expect(documentToXml(docOf(ot('Plain')))).not.toMatch(/smallcaps|baselineShift|leading/)
  })
  it('round-trips smallcaps, baselineShift, and leading through MoonXML', () => {
    const doc = docOf(ot('north\nstar', { smallcaps: true, baselineShift: 0.05, leading: 0.22, anchor: 'middle' }))
    const xml = documentToXml(doc)
    expect(xml).toContain('smallcaps="true"')
    expect(xml).toContain('baselineShift="0.05"')
    expect(xml).toContain('leading="0.22"')
    expect(xmlToDocument(xml)).toEqual(doc)
  })
  it('the flat weak-model schema accepts the new fields', () => {
    const flat: Document = { size: 512, root: { kind: 'group', children: [
      ot('acme labs', { smallcaps: true, baselineShift: -0.03, anchor: 'middle' }),
      ot('EST\n1999', { leading: 0.18, anchor: 'middle' }),
    ] } }
    expect(DocumentFlatSchema.safeParse(flat).success).toBe(true)
  })
})
