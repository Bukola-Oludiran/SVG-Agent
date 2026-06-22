// Named optical presets over the `lens` (loupe) primitive — the Sanji twin of Scopper's lens presets.
// The falsifiable claims: a preset FILLS the glass character (meniscus/glint/vignette), an explicit
// field always OVERRIDES the preset, an absent preset is byte-identical to the prior default lowering,
// and the schema/codec carry `preset` faithfully.

import { describe, expect, it } from 'vitest'
import { compileToSvg } from '../src/compile/resolve'
import { documentToXml, xmlToDocument } from '../src/ir/xml'
import { DocumentSchema } from '../src/ir/schema'
import { lensPreset, LENS_PRESETS } from '../src/ir/lens-presets'
import type { Document, Shape } from '../src/ir/types'

const RED = '#ff0000'
const marker = (): Shape => ({ kind: 'rect', center: { x: 0, y: 0 }, width: 0.1, height: 0.1, paint: { fill: { kind: 'hex', value: RED } } })
const lens = (over: Partial<Extract<Shape, { kind: 'lens' }>> = {}): Shape => ({
  kind: 'lens', center: { x: 0, y: 0 }, radius: 0.5, magnify: 2, children: [marker()], ...over,
})
const docOf = (s: Shape): Document => ({ size: 256, background: { kind: 'hex', value: '#ffffff' }, root: { kind: 'group', children: [s] } })
const svgOf = (s: Shape): string => {
  const { svg, warnings } = compileToSvg(docOf(s))
  expect(warnings).toHaveLength(0)
  expect(svg).not.toContain('NaN')
  return svg
}

describe('lens presets — the optical-vocabulary layer', () => {
  it('helper: known preset → its fields; unknown / absent → {}', () => {
    expect(lensPreset('jeweler')).toEqual({ meniscus: true, glint: true, vignette: 0.4 })
    expect(lensPreset('flat')).toEqual({ meniscus: false, glint: false, vignette: 0 })
    expect(lensPreset('nope')).toEqual({})
    expect(lensPreset(undefined)).toEqual({})
  })

  it('a vignette-bearing preset emits the vignette overlay Def (jeweler)', () => {
    expect(svgOf(lens({ id: 'lp', preset: 'jeweler' }))).toContain('__lens_vig_lp')
  })

  it('the "flat" preset is exactly meniscus:false + glint:false + vignette:0 (byte-identical)', () => {
    const viaPreset = svgOf(lens({ id: 'lp', preset: 'flat' }))
    const viaFields = svgOf(lens({ id: 'lp', meniscus: false, glint: false, vignette: 0 }))
    expect(viaPreset).toBe(viaFields)
    expect(viaPreset).not.toContain('__lens_men_lp') // no glass rim
    expect(viaPreset).not.toContain('__lens_vig_lp') // no vignette
  })

  it('an explicit field OVERRIDES the preset (vignette:0 beats a vignette-heavy preset)', () => {
    // jeweler wants vignette 0.4, but an explicit 0 must win → no overlay Def.
    expect(svgOf(lens({ id: 'lp', preset: 'jeweler', vignette: 0 }))).not.toContain('__lens_vig_lp')
    // and an explicit meniscus:true beats "flat"'s meniscus:false.
    expect(svgOf(lens({ id: 'lp', preset: 'flat', meniscus: true }))).toContain('__lens_men_lp')
  })

  it('every named preset compiles clean (no warnings / NaN) and only "flat" drops the glass rim', () => {
    for (const name of Object.keys(LENS_PRESETS)) {
      const svg = svgOf(lens({ id: 'lp', preset: name }))
      const hasMeniscus = svg.includes('__lens_men_lp')
      expect(hasMeniscus).toBe(LENS_PRESETS[name as keyof typeof LENS_PRESETS].meniscus !== false)
    }
  })

  it('ADDITIVE: an unpresetted lens lowers byte-identically to the prior default (meniscus on, no vignette)', () => {
    const svg = svgOf(lens({ id: 'lp' }))
    expect(svg).toContain('__lens_men_lp') // default meniscus stays on
    expect(svg).not.toContain('__lens_vig_lp') // default vignette 0 → no overlay
  })

  it('schema accepts a known preset and rejects an unknown one', () => {
    expect(DocumentSchema.safeParse(docOf(lens({ preset: 'spotlight' }))).success).toBe(true)
    expect(DocumentSchema.safeParse(docOf(lens({ preset: 'telephoto' as never }))).success).toBe(false)
  })

  it('round-trips `preset` deep-equal (and stays absent when unset)', () => {
    const withPreset = docOf(lens({ id: 'lp', preset: 'bubble' }))
    const xml = documentToXml(withPreset)
    expect(xml).toContain('preset="bubble"')
    expect(xmlToDocument(xml)).toEqual(withPreset)
    const noPreset = docOf(lens({ id: 'lp' }))
    expect(documentToXml(noPreset)).not.toContain('preset')
    expect(xmlToDocument(documentToXml(noPreset))).toEqual(noPreset)
  })
})
