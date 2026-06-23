// S1b — the keystone goes LIVE. The glyph engine (test/glyphs.test.ts proves it in isolation) is now
// reachable from the IR as the `outlineText` construction kind. These tests prove "type IS geometry"
// END-TO-END through the real compile pipeline: outlineText lowers to ONE evenodd glyph `path`, and
// that path COMPOSES with boolean/extrude through the SAME ring machinery every construction uses —
// while existing docs stay byte-identical and outlined type is font-INDEPENDENT (it is geometry).

import { describe, expect, it } from 'vitest'
import { Resvg } from '@resvg/resvg-js'
import { applyConstruction, compileToSvg } from '../src/compile/resolve'
import { lowerToRings, FLATTEN_TOL } from '../src/compile/booleans'
import { documentToXml, xmlToDocument } from '../src/ir/xml'
import { vendoredFontFiles } from '../src/type/glyphs'
import { makeVariations } from '../src/finalize/variations'
import type { Document, Shape } from '../src/ir/types'
import type { MultiPolygon } from 'polygon-clipping'

const INK = { kind: 'hex', value: '#101014' } as const
const docOf = (s: Shape, size = 256): Document => ({ size, root: { kind: 'group', children: [s] } })
const word = (content: string, over: Partial<Extract<Shape, { kind: 'outlineText' }>> = {}): Shape => ({
  kind: 'outlineText', content, font: 'grotesk', at: { x: 0, y: 0 }, fontSize: 0.5, anchor: 'middle', paint: { fill: INK }, ...over,
})

/** Count opaque (alpha>128) pixels in a real resvg raster, under a given font config. */
function renderInk(svg: string, fonts?: { loadSystemFonts?: boolean; fontFiles?: string[] }, width = 256): number {
  const { pixels } = new Resvg(svg, {
    fitTo: { mode: 'width', value: width },
    font: { loadSystemFonts: fonts?.loadSystemFonts ?? true, ...(fonts?.fontFiles ? { fontFiles: fonts.fontFiles } : {}) },
  }).render()
  let n = 0
  for (let i = 3; i < pixels.length; i += 4) if (pixels[i]! > 128) n++
  return n
}

/** Every `kind` present in a shape subtree (proves no raw construction kind survives lowering). */
function collectKinds(s: Shape, into: Set<string> = new Set()): Set<string> {
  into.add(s.kind)
  if (s.kind === 'group' || s.kind === 'boolean' || s.kind === 'lens') s.children.forEach((c) => collectKinds(c, into))
  if (s.kind === 'symmetry' || s.kind === 'offset' || s.kind === 'extrude') collectKinds(s.child, into)
  return into
}

function ringArea(r: number[][]): number {
  let a = 0
  for (let i = 0; i < r.length; i++) { const n = r[(i + 1) % r.length]!; a += r[i]![0]! * n[1]! - n[0]! * r[i]![1]! }
  return Math.abs(a / 2)
}
function totalRings(mp: MultiPolygon): number {
  return mp.reduce((n, poly) => n + poly.length, 0)
}

describe('outlineText — lowering ("type IS geometry")', () => {
  it('applyConstruction lowers outlineText to ONE evenodd `path` — no outlineText kind survives', () => {
    const doc = docOf(word('Go', { id: 'wm' }))
    const constructed = applyConstruction(doc, [])
    const kinds = collectKinds(constructed.root)
    expect(kinds.has('outlineText')).toBe(false) // it became geometry
    const lowered = constructed.root.children[0]!
    expect(lowered.kind).toBe('path')
    expect(lowered.paint?.fillRule).toBe('evenodd') // holes/counters render
    expect(lowered.id).toBe('wm') // identity inherited
  })

  it('compiles clean (no warnings), emits a <path> not a <text>, and is NaN-free', () => {
    const { svg, warnings } = compileToSvg(docOf(word('Sanji')))
    expect(warnings).toEqual([])
    expect(svg).toContain('<path')
    expect(svg).not.toContain('<text') // outlined — no live <text> element
    expect(svg).not.toContain('NaN')
  })

  it('multi-glyph word stays solid through the IR path: "AB" → ≥2 disjoint outer polygons', () => {
    // The union heal carried through lowerToRings — the "largest=outer, rest=holes" bug would collapse
    // this to one polygon with B punched out. (test/glyphs.test.ts proves the engine; this proves the wiring.)
    const mp = lowerToRings(word('AB', { anchor: 'start' }), FLATTEN_TOL)
    const outers = mp.filter((poly) => ringArea(poly[0]!) > 1e-7)
    expect(outers.length).toBeGreaterThanOrEqual(2)
  })

  it('is deterministic: the same outlineText doc compiles to byte-identical SVG twice', () => {
    const doc = docOf(word('Repeat', { tracking: 0.01 }))
    expect(compileToSvg(doc).svg).toBe(compileToSvg(doc).svg)
  })

  it('an unknown/dropped glyph never silently vanishes — content "  " (spaces only) warns + drops the node', () => {
    const { warnings } = compileToSvg(docOf(word('   ')))
    expect(warnings.length).toBeGreaterThan(0) // produced no geometry → surfaced, blocks the adopt gate
  })
})

describe('outlineText — composition (boolean / extrude) through the shared ring pipeline', () => {
  it('boolean SUBTRACT punches the letters out of a bar (holes appear; ink is removed)', () => {
    const bar: Shape = { kind: 'rect', center: { x: 0, y: 0 }, width: 1.3, height: 0.62, paint: { fill: INK } }
    const cut: Shape = { kind: 'boolean', op: 'subtract', paint: { fill: INK }, children: [bar, word('GO', { paint: undefined })] }

    const barRings = totalRings(lowerToRings(bar, FLATTEN_TOL))
    const cutRings = totalRings(lowerToRings(cut, FLATTEN_TOL))
    expect(barRings).toBe(1) // a plain rect = one ring
    expect(cutRings).toBeGreaterThan(1) // the letters punched holes

    const { svg, warnings } = compileToSvg(docOf(cut))
    expect(warnings).toEqual([])
    expect(svg).not.toContain('NaN')
    // The bar-with-letters-cut has strictly LESS ink than the solid bar (letters removed).
    expect(renderInk(svg)).toBeLessThan(renderInk(compileToSvg(docOf(bar)).svg))
  })

  it('extrude composes: an extruded wordmark lowers to a group of shaded faces, renders non-blank', () => {
    const block: Shape = { kind: 'extrude', child: word('A', { paint: undefined }), depth: 0.16, paint: { fill: INK } }
    const { svg, warnings } = compileToSvg(docOf(block))
    expect(warnings).toEqual([])
    expect(svg).not.toContain('NaN')
    expect((svg.match(/<path/g) ?? []).length).toBeGreaterThan(1) // base band + walls + top face
    expect(renderInk(svg)).toBeGreaterThan(50)
  })

  it('a PARTIAL glyph drop INSIDE a boolean is surfaced, not silent (the review fix)', () => {
    // U+200B (zero-width space) is NOT removed by .trim(), so it is a non-whitespace glyph with no
    // contours → dropped. Other letters survive, so the "operand contributed no geometry" check does
    // NOT fire. Without the operand drop-scan this loses a character silently and still adopts.
    const bar: Shape = { kind: 'rect', center: { x: 0, y: 0 }, width: 1.3, height: 0.62 }
    const cut: Shape = { kind: 'boolean', op: 'subtract', paint: { fill: INK }, children: [bar, word('A' + '\u200b' + 'B', { paint: undefined })] }
    const { warnings } = compileToSvg(docOf(cut))
    expect(warnings.some((w) => w.includes('dropped sub-tolerance glyph'))).toBe(true)
  })

  it('a clean wordmark inside a boolean emits NO spurious drop warning', () => {
    const bar: Shape = { kind: 'rect', center: { x: 0, y: 0 }, width: 1.3, height: 0.62 }
    const cut: Shape = { kind: 'boolean', op: 'subtract', paint: { fill: INK }, children: [bar, word('GO', { paint: undefined })] }
    expect(compileToSvg(docOf(cut)).warnings).toEqual([])
  })

  it('a mirror symmetry of an outlined monogram doubles the geometry (composes as a leaf)', () => {
    const mono: Shape = { kind: 'symmetry', symmetry: { op: 'mirror', axis: 'vertical' }, child: word('R', { at: { x: 0.25, y: 0 }, anchor: 'middle' }) }
    const { svg, warnings } = compileToSvg(docOf(mono))
    expect(warnings).toEqual([])
    expect(renderInk(svg)).toBeGreaterThan(renderInk(compileToSvg(docOf(word('R', { at: { x: 0.25, y: 0 }, anchor: 'middle' }))).svg))
  })
})

describe('outlineText — font INDEPENDENCE (it is geometry, not a font lookup)', () => {
  it('outlined text renders IDENTICALLY with system fonts OFF (and the test bites: live <text> does NOT)', () => {
    const outlined = compileToSvg(docOf(word('Type'))).svg
    const outDefault = renderInk(outlined, { loadSystemFonts: true })
    const outNoFonts = renderInk(outlined, { loadSystemFonts: false })
    expect(outDefault).toBeGreaterThan(100)
    expect(outNoFonts).toBe(outDefault) // a <path> ignores font config entirely

    // Contrast — a live <text> doc DOES depend on fonts: with none loaded resvg draws no glyphs.
    const textDoc: Document = docOf({ kind: 'text', at: { x: 0, y: 0 }, content: 'Type', fontSize: 0.5, anchor: 'middle', paint: { fill: INK } })
    const textSvg = compileToSvg(textDoc).svg
    expect(renderInk(textSvg, { loadSystemFonts: true })).toBeGreaterThan(0)
    expect(renderInk(textSvg, { loadSystemFonts: false })).toBe(0) // proves the property is non-trivial
  })

  it('vendoredFontFiles() resolves to real files (the determinism guard for the <text> draft path)', () => {
    const files = vendoredFontFiles()
    expect(files.length).toBeGreaterThanOrEqual(4)
    expect(files.every((f) => f.endsWith('.ttf'))).toBe(true)
  })
})

describe('outlineText — codec round-trip + back-compat', () => {
  it('round-trips deep-equal with typography fields PRESENT (tracking/weight/kerning/anchor/role)', () => {
    const doc = docOf(word('Mark', { weight: 'bold', tracking: 0.02, kerning: false, role: 'wordmark', id: 'w', flattenTol: 0.002 }))
    expect(xmlToDocument(documentToXml(doc))).toEqual(doc)
  })

  it('round-trips deep-equal with optional fields ABSENT (omitted, not defaulted-in)', () => {
    const doc = docOf({ kind: 'outlineText', content: 'Bare', font: 'serif', at: { x: 0, y: 0 }, fontSize: 0.4 })
    const xml = documentToXml(doc)
    expect(xml).not.toContain('tracking')
    expect(xml).not.toContain('kerning') // default true → not serialized
    expect(xml).not.toContain('weight')
    expect(xmlToDocument(xml)).toEqual(doc)
  })

  it('a doc with NO outlineText is byte-stable and contains no OutlineText tag (additive)', () => {
    const plain: Document = docOf({ kind: 'circle', center: { x: 0, y: 0 }, r: 0.4, paint: { fill: INK } })
    expect(documentToXml(plain)).not.toContain('OutlineText')
    expect(documentToXml(plain)).not.toContain('role=')
    expect(xmlToDocument(documentToXml(plain))).toEqual(plain)
    expect(compileToSvg(plain).svg).toBe(compileToSvg(plain).svg)
  })

  it('a plain <text> shape is UNTOUCHED — still emits a live <text> element (kineticText path preserved)', () => {
    const t: Document = docOf({ kind: 'text', at: { x: 0, y: 0 }, content: 'live', fontSize: 0.4, paint: { fill: INK } })
    expect(compileToSvg(t).svg).toContain('<text')
  })
})

describe('outlineText — faviconize role drop (the latent-bug fix)', () => {
  it('favicon drops a role:wordmark outline but keeps the mark — even buried in a boolean', () => {
    const mark: Shape = { kind: 'circle', id: 'mark', center: { x: 0, y: 0.3 }, r: 0.2, paint: { fill: INK } }
    // A wordmark buried inside a boolean (the case the old stripText silently let survive).
    const buriedWordmark: Shape = {
      kind: 'boolean', op: 'union', role: 'wordmark', children: [word('LOGO', { paint: undefined }), { kind: 'rect', center: { x: 0, y: -0.3 }, width: 0.1, height: 0.1 }],
    }
    const doc = docOf({ kind: 'group', children: [mark, buriedWordmark] } as Shape)
    const favicon = makeVariations(doc).find((v) => v.name === 'favicon')!
    const kinds = collectKinds(favicon.doc.root)
    expect(kinds.has('outlineText')).toBe(false) // the wordmark (and its boolean) are gone
    expect(kinds.has('circle')).toBe(true) // the mark survives
  })
})
