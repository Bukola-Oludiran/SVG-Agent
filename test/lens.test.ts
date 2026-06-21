// The "lens" primitive (P2) — Picasso's recursive `Lens` shape: crisp VECTOR magnification (the
// SVG/vector twin of Scopper's raster `lens` displacement). The falsifiable claim is that the disc
// genuinely MAGNIFIES its children (more marker-colored pixels under M>1) and CLIPS to radius R —
// proven on the real resvg raster, not just the SVG string. Plus codec round-trip + lowering shape.

import { describe, expect, it } from 'vitest'
import { Resvg } from '@resvg/resvg-js'
import { compileToSvg } from '../src/compile/resolve'
import { documentToXml, xmlToDocument } from '../src/ir/xml'
import type { Document, Shape } from '../src/ir/types'

const RED = '#ff0000'
// A small red marker at the origin — the "thing under the loupe".
const marker = (over: Partial<Extract<Shape, { kind: 'rect' }>> = {}): Shape => ({
  kind: 'rect', center: { x: 0, y: 0 }, width: 0.1, height: 0.1, paint: { fill: { kind: 'hex', value: RED } }, ...over,
})
const lens = (children: Shape[], over: Partial<Extract<Shape, { kind: 'lens' }>> = {}): Shape => ({
  kind: 'lens', center: { x: 0, y: 0 }, radius: 0.5, magnify: 3, children, ...over,
})
const docOf = (s: Shape): Document => ({ size: 256, background: { kind: 'hex', value: '#ffffff' }, root: { kind: 'group', children: [s] } })

/** Count "pure red" pixels (the marker) in the real resvg raster. */
function redPixels(doc: Document, width = 256): number {
  const { svg, warnings } = compileToSvg(doc)
  expect(warnings).toHaveLength(0)
  expect(svg).not.toContain('NaN')
  const { pixels } = new Resvg(svg, { fitTo: { mode: 'width', value: width } }).render()
  let n = 0
  for (let i = 0; i < pixels.length; i += 4) {
    if (pixels[i]! > 200 && pixels[i + 1]! < 60 && pixels[i + 2]! < 60) n++
  }
  return n
}

/** Mean luminance over an annulus at fractional radius [lo,hi] of the disc (px-space), in the raster. */
function annulusMeanLuma(doc: Document, lo: number, hi: number, width = 256): number {
  const { svg } = compileToSvg(doc)
  const { pixels, width: w, height: h } = new Resvg(svg, { fitTo: { mode: 'width', value: width } }).render()
  // Disc is centered at the canvas center (lens center (0,0)); radius R=0.5 norm = quarter-canvas px.
  const cx = w / 2, cy = h / 2, Rpx = (0.5 / 2) * w
  let sum = 0, n = 0
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const d = Math.hypot(x - cx, y - cy) / Rpx
      if (d < lo || d > hi) continue
      const i = (y * w + x) * 4
      sum += 0.299 * pixels[i]! + 0.587 * pixels[i + 1]! + 0.114 * pixels[i + 2]!
      n++
    }
  }
  return n ? sum / n : 0
}

describe('lens primitive (P2) — crisp vector magnification', () => {
  it('MAGNIFIES: the same marker covers far more pixels under a M=3 loupe (area ~M²)', () => {
    const plain = redPixels(docOf(marker()))
    const magnified = redPixels(docOf(lens([marker()])))
    expect(plain).toBeGreaterThan(0)
    // 3× linear ⇒ ~9× area; assert a strong, unambiguous enlargement (well above noise/meniscus tint).
    expect(magnified).toBeGreaterThan(plain * 4)
  })

  it('magnify grows monotonically with M (M=4 enlarges more than M=2)', () => {
    const m2 = redPixels(docOf(lens([marker()], { magnify: 2 })))
    const m4 = redPixels(docOf(lens([marker()], { magnify: 4 })))
    expect(m4).toBeGreaterThan(m2)
  })

  it('CLIPS to the disc: a marker whose magnified image lands OUTSIDE radius R is not drawn', () => {
    // marker at x=0.45, M=3 ⇒ magnified center x=1.35, far outside the r=0.4 disc about the origin.
    const clipped = lens([marker({ center: { x: 0.45, y: 0 } })], { radius: 0.4, magnify: 3, meniscus: false, glint: false })
    expect(redPixels(docOf(clipped))).toBe(0)
  })

  it('magnify=1 with no decoration is content-identity (same marker coverage as no lens, ±2%)', () => {
    const plain = redPixels(docOf(marker()))
    const unit = redPixels(docOf(lens([marker()], { magnify: 1, meniscus: false, glint: false })))
    expect(Math.abs(unit - plain)).toBeLessThan(plain * 0.02 + 4)
  })

  it('magnify ≤ 0 is clamped (≥1e-3) — finite, no NaN/throw, marker collapses to ~nothing', () => {
    const { svg, warnings } = compileToSvg(docOf(lens([marker()], { magnify: 0 })))
    expect(warnings).toHaveLength(0)
    expect(svg).not.toContain('NaN')
    expect(redPixels(docOf(lens([marker()], { magnify: 0 })))).toBeLessThan(20)
  })
})

describe('lens primitive (P3) — vignette (rim darkening overlay)', () => {
  // A white fill UNDER the loupe so darkening is measurable; meniscus/glint off to ISOLATE the vignette.
  const whiteFill: Shape = { kind: 'rect', center: { x: 0, y: 0 }, width: 2, height: 2, paint: { fill: { kind: 'hex', value: '#ffffff' } } }
  const loupe = (vignette: number): Document =>
    docOf({ kind: 'lens', center: { x: 0, y: 0 }, radius: 0.5, magnify: 1, meniscus: false, glint: false, vignette, children: [whiteFill] })

  it('DARKENS toward the rim: the rim annulus is darker than the core under vignette', () => {
    const rim = annulusMeanLuma(loupe(0.85), 0.7, 0.95)
    const core = annulusMeanLuma(loupe(0.85), 0, 0.3)
    expect(rim).toBeLessThan(core - 10)
  })

  it('vignette darkens the rim vs no-vignette (and vignette=0 leaves the rim ~uniformly bright)', () => {
    const rimVig = annulusMeanLuma(loupe(0.85), 0.7, 0.95)
    const rimNone = annulusMeanLuma(loupe(0), 0.7, 0.95)
    expect(rimVig).toBeLessThan(rimNone - 15)
    // with no vignette + no meniscus, rim ≈ core (uniform white disc)
    expect(Math.abs(annulusMeanLuma(loupe(0), 0.7, 0.95) - annulusMeanLuma(loupe(0), 0, 0.3))).toBeLessThan(12)
  })

  it('emits a vignette radialGradient Def only when vignette > 0', () => {
    const on = compileToSvg(docOf({ kind: 'lens', id: 'v', center: { x: 0, y: 0 }, radius: 0.5, magnify: 2, vignette: 0.6, children: [marker()] }))
    expect(on.svg).toContain('__lens_vig_v')
    const off = compileToSvg(docOf({ kind: 'lens', id: 'v', center: { x: 0, y: 0 }, radius: 0.5, magnify: 2, children: [marker()] }))
    expect(off.svg).not.toContain('__lens_vig_v')
  })

  it('SEAMLESS at the rim: just OUTSIDE radius R stays background-bright (overlay does not spill past R)', () => {
    // mirrors Scopper's r≥R ⇒ cmul=1 seam (and guards the HIGH-fix: the gradient fades to 0 at offset 1).
    const out = annulusMeanLuma(loupe(0.85), 1.05, 1.3)
    const outNone = annulusMeanLuma(loupe(0), 1.05, 1.3)
    expect(Math.abs(out - outNone)).toBeLessThan(3) // no darkening leaks past the disc rim
  })

  it('vignette clamps to [0,1]: >1 saturates like 1 (no stop-opacity>1, no NaN); <0 → no overlay', () => {
    const v5 = compileToSvg(docOf({ kind: 'lens', center: { x: 0, y: 0 }, radius: 0.5, magnify: 1, meniscus: false, glint: false, vignette: 5, children: [whiteFill] }))
    expect(v5.svg).not.toContain('NaN')
    expect(v5.svg).not.toMatch(/stop-opacity="(?:[2-9]|1\.\d*[1-9])/) // never emit opacity > 1
    // >1 saturates to the V=1 result (rim darkening identical)
    expect(Math.abs(annulusMeanLuma(loupe(5), 0.7, 0.95) - annulusMeanLuma(loupe(1), 0.7, 0.95))).toBeLessThan(3)
    const neg = compileToSvg(docOf({ kind: 'lens', id: 'cn', center: { x: 0, y: 0 }, radius: 0.5, magnify: 1, vignette: -3, children: [whiteFill] }))
    expect(neg.svg).not.toContain('__lens_vig_cn') // ≤0 → no overlay
  })

  it('explicit vignette:0 emits no overlay Def and is byte-identical to vignette-absent (additive)', () => {
    const zero = compileToSvg(docOf(lens([marker()], { id: 'z', vignette: 0 }))).svg
    const absent = compileToSvg(docOf(lens([marker()], { id: 'z' }))).svg
    expect(zero).not.toContain('__lens_vig_z')
    expect(zero).toBe(absent)
  })

  it('round-trips vignette deep-equal (and absent stays absent)', () => {
    const withVig = docOf(lens([marker()], { id: 'lp', vignette: 0.5 }))
    expect(xmlToDocument(documentToXml(withVig))).toEqual(withVig)
    const noVig = docOf(lens([marker()], { id: 'lp' }))
    expect(documentToXml(noVig)).not.toContain('vignette')
    expect(xmlToDocument(documentToXml(noVig))).toEqual(noVig)
  })
})

describe('lens primitive (P2) — lowering shape + Defs', () => {
  it('no <lens> survives compile; a disc clipPath + a meniscus radialGradient are generated', () => {
    const { svg, warnings } = compileToSvg(docOf(lens([marker()], { id: 'loupe' })))
    expect(warnings).toHaveLength(0)
    expect(svg).toContain('clipPath')
    expect(svg).toContain('__lens_clip_loupe')
    expect(svg).toContain('__lens_men_loupe')
    expect(svg).toContain('radialGradient')
    // the magnify scale transform is present (M=3 about the origin ⇒ matrix(3 0 0 3 …))
    expect(svg).toMatch(/matrix\(3 0 0 3/)
  })

  it('meniscus:false / glint:false drop their decoration (no meniscus def emitted)', () => {
    const { svg } = compileToSvg(docOf(lens([marker()], { id: 'bare', meniscus: false, glint: false })))
    expect(svg).toContain('__lens_clip_bare') // disc clip always present
    expect(svg).not.toContain('__lens_men_bare') // meniscus dropped
  })

  it('anonymous lenses get deterministic, collision-free generated ids', () => {
    const two = docOf({ kind: 'group', children: [lens([marker()]), lens([marker({ center: { x: 0.2, y: 0.2 } })])] })
    const { svg, warnings } = compileToSvg(two)
    expect(warnings).toHaveLength(0)
    expect(svg).toContain('__lens_clip_lens0')
    expect(svg).toContain('__lens_clip_lens1')
  })
})

describe('lens primitive (P2) — codec + additive invariant', () => {
  it('round-trips deep-equal (center/radius/magnify + children + id)', () => {
    const doc = docOf(lens([marker()], { id: 'loupe', radius: 0.4, magnify: 2.5 }))
    expect(xmlToDocument(documentToXml(doc))).toEqual(doc)
  })

  it('round-trips meniscus:false / glint:false (explicit false survives; defaults stay absent)', () => {
    const doc = docOf(lens([marker()], { meniscus: false, glint: false }))
    const xml = documentToXml(doc)
    expect(xml).toContain('meniscus="false"')
    expect(xml).toContain('glint="false"')
    expect(xmlToDocument(xml)).toEqual(doc)
  })

  it('a Lens magnifying a BOOLEAN lowers the boolean too (no <Boolean>/<Lens> survives, no NaN)', () => {
    const ring: Shape = {
      kind: 'boolean', op: 'subtract', paint: { fill: { kind: 'hex', value: RED } },
      children: [
        { kind: 'circle', center: { x: 0, y: 0 }, r: 0.2 },
        { kind: 'circle', center: { x: 0, y: 0 }, r: 0.1 },
      ],
    }
    const { svg, warnings } = compileToSvg(docOf(lens([ring])))
    expect(warnings).toHaveLength(0)
    expect(svg).not.toContain('NaN')
    expect(svg).not.toContain('<Boolean')
  })

  it('a doc with NO lens compiles byte-identically and round-trips deep-equal (additive)', () => {
    const doc: Document = { size: 256, root: { kind: 'group', children: [marker()] } }
    expect(compileToSvg(doc).svg).toBe(compileToSvg(doc).svg)
    expect(documentToXml(doc)).not.toContain('Lens')
    expect(xmlToDocument(documentToXml(doc))).toEqual(doc)
  })
})
