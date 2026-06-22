// Contrast-pair palette — WCAG legibility helpers in color.ts + the plan-stage legibility guarantee.
// Why WCAG and not OKLCH lightness: OKLCH lightness mis-reads mid-tone saturated inks as "light", so a
// lightness gate would pass an illegible pairing (the trap documented in finalize/variations.ts).

import { describe, expect, it } from 'vitest'
import { converter } from 'culori'
import { relativeLuminance, contrastRatio, pickInk, derivePalette } from '../src/compile/color'
import { ensureLegiblePalette } from '../src/llm/palette'
import type { DesignSpec } from '../src/llm/schemas'

const HEX6 = /^#[0-9a-fA-F]{6}$/
const toRgb = converter('rgb')
const parses = (hex: string) => toRgb(hex) != null

const makeSpec = (palette: { name: string; hex: string }[], background: string): DesignSpec => ({
  concept: 'c',
  rationale: 'r',
  palette,
  iconIdea: 'i',
  symmetryPlan: 'none',
  background,
})

describe('WCAG contrast helpers', () => {
  it('relativeLuminance: black≈0, white≈1', () => {
    expect(relativeLuminance('#000000')).toBeCloseTo(0, 5)
    expect(relativeLuminance('#ffffff')).toBeCloseTo(1, 5)
  })

  it('contrastRatio: black/white = 21, identical = 1, order-independent', () => {
    expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21, 1)
    expect(contrastRatio('#777777', '#777777')).toBeCloseTo(1, 6)
    expect(contrastRatio('#1f6feb', '#ffffff')).toBeCloseTo(contrastRatio('#ffffff', '#1f6feb'), 6)
  })

  it('an unparseable color is treated as black (luminance 0), never throws', () => {
    expect(relativeLuminance('not-a-color')).toBe(0)
    expect(() => contrastRatio('garbage', '#ffffff')).not.toThrow()
  })

  it('pickInk chooses the higher-contrast ink for the background', () => {
    expect(contrastRatio(pickInk('#ffffff'), '#ffffff')).toBeGreaterThan(contrastRatio('#ffffff', '#ffffff'))
    expect(pickInk('#000000')).toBe('#ffffff')
  })
})

describe('derivePalette', () => {
  const seeds = ['#1f6feb', '#e11d48', '#10b981', '#f59e0b', '#222222', '#f5f5f5', '#000000', '#ffffff']
  it('always yields a legible ink/bg pair (AA ≥ 4.5) in valid hex', () => {
    for (const seed of seeds) {
      const p = derivePalette(seed)
      for (const v of [p.brand, p.bg, p.ink, p.accent]) {
        expect(v, `${seed} → ${v}`).toMatch(HEX6)
        expect(parses(v)).toBe(true)
      }
      expect(contrastRatio(p.ink, p.bg), `ink/bg for ${seed}`).toBeGreaterThanOrEqual(4.5)
    }
  })

  it('is deterministic', () => {
    expect(derivePalette('#1f6feb')).toEqual(derivePalette('#1f6feb'))
  })
})

describe('ensureLegiblePalette (plan-stage guarantee)', () => {
  it('no-op when a palette color already clears AA against the background', () => {
    const spec = makeSpec([{ name: 'ink', hex: '#111111' }, { name: 'brand', hex: '#1f6feb' }], '#ffffff')
    expect(ensureLegiblePalette(spec)).toBe(spec) // same reference — untouched
  })

  it('repairs an illegible palette by ADDING a legible ink, preserving brand colors', () => {
    const spec = makeSpec([{ name: 'a', hex: '#fafafa' }, { name: 'b', hex: '#eeeeee' }], '#ffffff')
    const out = ensureLegiblePalette(spec)
    expect(out).not.toBe(spec)
    expect(out.palette.some((p) => contrastRatio(p.hex, out.background) >= 4.5)).toBe(true)
    // originals preserved
    expect(out.palette).toEqual(expect.arrayContaining([{ name: 'a', hex: '#fafafa' }, { name: 'b', hex: '#eeeeee' }]))
    expect(out.palette.length).toBe(3)
  })

  it('caps at 6: a full illegible palette swaps its worst entry, never exceeds the max', () => {
    const light = Array.from({ length: 6 }, (_, i) => ({ name: `c${i}`, hex: '#f2f2f2' }))
    const out = ensureLegiblePalette(makeSpec(light, '#ffffff'))
    expect(out.palette.length).toBe(6)
    expect(out.palette.some((p) => contrastRatio(p.hex, out.background) >= 4.5)).toBe(true)
  })
})
