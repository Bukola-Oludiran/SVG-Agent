// Lens-filter Defs (P5) — the SVG/vector twin of Scopper's `lensFilter`: a depth-of-field `gaussianBlur`
// and a uniform `chromaticAberration`, both plain filter Defs referenced via `paint.filter`. Falsifiable
// on the REAL resvg raster (not the SVG string): blur COLLAPSES edge sharpness; CA introduces an R−B
// color fringe a grayscale source cannot otherwise have. Plus codec round-trip + additive invariants.

import { describe, expect, it } from 'vitest'
import { Resvg } from '@resvg/resvg-js'
import { compileToSvg } from '../src/compile/resolve'
import { documentToXml, xmlToDocument } from '../src/ir/xml'
import { validateDocument } from '../src/ir/schema'
import type { Def, Document, Shape } from '../src/ir/types'

const W = 256

function raster(doc: Document): { px: Uint8Array; w: number; h: number } {
  const { svg, warnings } = compileToSvg(doc)
  expect(warnings).toHaveLength(0)
  expect(svg).not.toContain('NaN')
  const { pixels, width, height } = new Resvg(svg, { fitTo: { mode: 'width', value: W } }).render()
  return { px: pixels, w: width, h: height }
}

/** A doc with one centered rect, optional filter ids on it, optional defs. */
function rectDoc(opts: { fill: string; bg: string; filter?: string[]; defs?: Def[] }): Document {
  const rect: Shape = {
    kind: 'rect',
    center: { x: 0, y: 0 },
    width: 0.8,
    height: 0.8,
    paint: { fill: { kind: 'hex', value: opts.fill }, stroke: { kind: 'none' }, ...(opts.filter ? { filter: opts.filter } : {}) },
  }
  return {
    size: 256,
    background: { kind: 'hex', value: opts.bg },
    ...(opts.defs ? { defs: opts.defs } : {}),
    root: { kind: 'group', children: [rect] },
  }
}

const luma = (px: Uint8Array, i: number) => 0.299 * px[i]! + 0.587 * px[i + 1]! + 0.114 * px[i + 2]!

/** Count pixels at an intermediate luminance — the soft transition band a blur creates at a hard edge. */
function grayPixels(px: Uint8Array): number {
  let n = 0
  for (let i = 0; i < px.length; i += 4) {
    const L = luma(px, i)
    if (L > 60 && L < 195) n++
  }
  return n
}

/** Count pixels with a meaningful R−B split — a color fringe (impossible on a pure grayscale render). */
function fringePixels(px: Uint8Array, thresh = 40): number {
  let n = 0
  for (let i = 0; i < px.length; i += 4) if (Math.abs(px[i]! - px[i + 2]!) > thresh) n++
  return n
}

describe('lens filter (P5) — gaussianBlur DoF Def', () => {
  it('BLURS a hard edge: a black-on-white rect gains many soft mid-gray edge pixels under the filter', () => {
    const sharp = raster(rectDoc({ fill: '#000000', bg: '#ffffff' }))
    const blurred = raster(rectDoc({ fill: '#000000', bg: '#ffffff', filter: ['dof'], defs: [{ kind: 'gaussianBlur', id: 'dof', blur: 0.04 }] }))
    const sharpGray = grayPixels(sharp.px)
    const blurGray = grayPixels(blurred.px)
    // a crisp rect has only a thin anti-aliased rim; the blur turns the whole edge into a wide ramp.
    expect(blurGray).toBeGreaterThan(sharpGray * 3)
  })

  it('blur=0 is a near no-op (an unblurred filter barely perturbs the crisp render)', () => {
    const sharp = raster(rectDoc({ fill: '#000000', bg: '#ffffff' }))
    const zero = raster(rectDoc({ fill: '#000000', bg: '#ffffff', filter: ['dof'], defs: [{ kind: 'gaussianBlur', id: 'dof', blur: 0 }] }))
    expect(Math.abs(grayPixels(zero.px) - grayPixels(sharp.px))).toBeLessThan(grayPixels(sharp.px) * 0.5 + 50)
  })

  it('an UNREFERENCED gaussianBlur Def changes nothing (additive — Defs only act through paint.filter)', () => {
    const plain = raster(rectDoc({ fill: '#000000', bg: '#ffffff' }))
    const withDef = raster(rectDoc({ fill: '#000000', bg: '#ffffff', defs: [{ kind: 'gaussianBlur', id: 'dof', blur: 0.06 }] }))
    expect(Array.from(withDef.px)).toEqual(Array.from(plain.px))
  })
})

describe('lens filter (P5) — chromaticAberration Def', () => {
  it('introduces an R−B color FRINGE on a grayscale source (none exists without it)', () => {
    // white rect on black — a pure grayscale render: every pixel has R==G==B → zero fringe.
    const plain = raster(rectDoc({ fill: '#ffffff', bg: '#000000' }))
    expect(fringePixels(plain.px)).toBe(0)
    // CA splits R/B laterally → colored fringes appear along the (now offset) edges.
    const ca = raster(rectDoc({ fill: '#ffffff', bg: '#000000', filter: ['ca'], defs: [{ kind: 'chromaticAberration', id: 'ca', dx: 0.03, dy: 0.03 }] }))
    expect(fringePixels(ca.px)).toBeGreaterThan(100)
  })

  it('a larger offset produces MORE fringe (the split scales with dx/dy)', () => {
    const small = raster(rectDoc({ fill: '#ffffff', bg: '#000000', filter: ['ca'], defs: [{ kind: 'chromaticAberration', id: 'ca', dx: 0.01, dy: 0 }] }))
    const big = raster(rectDoc({ fill: '#ffffff', bg: '#000000', filter: ['ca'], defs: [{ kind: 'chromaticAberration', id: 'ca', dx: 0.05, dy: 0 }] }))
    expect(fringePixels(big.px)).toBeGreaterThan(fringePixels(small.px))
  })

  it('an UNREFERENCED chromaticAberration Def changes nothing (additive)', () => {
    const plain = raster(rectDoc({ fill: '#ffffff', bg: '#000000' }))
    const withDef = raster(rectDoc({ fill: '#ffffff', bg: '#000000', defs: [{ kind: 'chromaticAberration', id: 'ca', dx: 0.03, dy: 0.03 }] }))
    expect(Array.from(withDef.px)).toEqual(Array.from(plain.px))
  })

  it('ZERO-offset CA is an identity on PARTIAL-alpha pixels (no alpha/color over-combine) — the add-the-difference recombine', () => {
    // Regression for the adversarial-review HIGH: a feBlend "screen" recombine over-combined alpha as
    // 1−(1−a)³, brightening + over-opaquing every anti-aliased edge even at dx=dy=0. A half-opacity rect
    // over a TRANSPARENT canvas (so alpha is meaningful) must be byte-identical under a zero-offset CA.
    const halfRect = (filter?: string[]): Document => ({
      size: 256,
      root: { kind: 'group', children: [{ kind: 'rect', center: { x: 0, y: 0 }, width: 0.8, height: 0.8, paint: { fill: { kind: 'hex', value: '#ffffff' }, opacity: 0.5, stroke: { kind: 'none' }, ...(filter ? { filter } : {}) } }] },
      ...(filter ? { defs: [{ kind: 'chromaticAberration', id: 'ca', dx: 0, dy: 0 }] as Def[] } : {}),
    })
    const base = raster(halfRect())
    const zeroCa = raster(halfRect(['ca']))
    let maxAlpha = 0
    let maxColor = 0
    for (let i = 0; i < base.px.length; i += 4) {
      maxAlpha = Math.max(maxAlpha, Math.abs(zeroCa.px[i + 3]! - base.px[i + 3]!))
      maxColor = Math.max(maxColor, Math.abs(zeroCa.px[i]! - base.px[i]!))
    }
    expect(maxAlpha).toBeLessThanOrEqual(2) // ≈0: no over-opaquing (screen recombine produced ~+96 here)
    expect(maxColor).toBeLessThanOrEqual(2) // ≈0: no brightening
  })
})

describe('lens filter (P5) — numerical safety', () => {
  it('schema REJECTS non-finite blur/dx/dy (±Infinity must not reach the SVG)', () => {
    const doc = (defs: Def[]): Document => ({ size: 256, defs, root: { kind: 'group', children: [] } })
    expect(validateDocument(doc([{ kind: 'gaussianBlur', id: 'b', blur: Number.POSITIVE_INFINITY }])).ok).toBe(false)
    expect(validateDocument(doc([{ kind: 'chromaticAberration', id: 'c', dx: Number.POSITIVE_INFINITY, dy: 0 }])).ok).toBe(false)
    expect(validateDocument(doc([{ kind: 'gaussianBlur', id: 'b', blur: -1 }])).ok).toBe(false) // .min(0)
    expect(validateDocument(doc([{ kind: 'gaussianBlur', id: 'b', blur: 0.04 }])).ok).toBe(true)
    expect(validateDocument(doc([{ kind: 'chromaticAberration', id: 'c', dx: 0.02, dy: -0.01 }])).ok).toBe(true)
  })
})

describe('lens filter (P5) — codec round-trip', () => {
  it('gaussianBlur + chromaticAberration Defs round-trip through MoonXML deep-equal', () => {
    const doc: Document = {
      size: 256,
      root: { kind: 'group', children: [{ kind: 'circle', center: { x: 0, y: 0 }, r: 0.4, paint: { filter: ['dof', 'ca'] } }] },
      defs: [
        { kind: 'gaussianBlur', id: 'dof', blur: 0.05 },
        { kind: 'chromaticAberration', id: 'ca', dx: 0.02, dy: -0.015 },
      ],
    }
    expect(xmlToDocument(documentToXml(doc))).toEqual(doc)
  })
})
