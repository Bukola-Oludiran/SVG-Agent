// Slice 2.5 — `color.ts` OKLCH micro-slice gate.
//
// I-OKLCH-MONOTONE: `ramp(hex, 6)` is strictly monotonic in OKLCH lightness, and
// every stop is a valid hex that resvg renders (round-trip through `rasterize`).
// `shade(hex, +0.1)` / `shade(hex, -0.1)` straddle the input lightness; both stay
// in-gamut hex.

import { describe, expect, it } from 'vitest'
import { converter } from 'culori'
import { Resvg } from '@resvg/resvg-js'
import { ramp, shade, lerpOklch, oklchLightness } from '../src/compile/color'
import { makeVariations } from '../src/finalize/variations'
import { rasterize } from '../src/raster/rasterize'
import type { Document } from '../src/ir/types'

const toOklch = converter('oklch')

/** OKLCH lightness of a hex (throws if unparseable). */
function lightness(hex: string): number {
  const c = toOklch(hex)
  if (!c) throw new Error(`unparseable ${hex}`)
  return c.l
}

const HEX6 = /^#[0-9a-fA-F]{6}$/

/**
 * Renders a hex fill through resvg and returns the center pixel's RGBA.
 * If resvg can't parse the color the rect won't paint — so a non-background
 * center pixel proves the hex is a value resvg actually renders.
 */
function renderFill(hex: string): [number, number, number, number] {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="8" height="8" viewBox="0 0 8 8"><rect x="0" y="0" width="8" height="8" fill="${hex}"/></svg>`
  const img = new Resvg(svg, { fitTo: { mode: 'width', value: 8 } }).render()
  const png = img.asPng()
  expect(png.length).toBeGreaterThan(0)
  const { pixels, width } = img
  const cx = 4
  const cy = 4
  const i = (cy * width + cx) * 4
  return [pixels[i] ?? 0, pixels[i + 1] ?? 0, pixels[i + 2] ?? 0, pixels[i + 3] ?? 0]
}

const SAMPLES = ['#3b82f6', '#e11d48', '#10b981', '#f59e0b', '#6b7280']

describe('color.ts — I-OKLCH-MONOTONE', () => {
  it('ramp(hex, 6) is strictly monotonic in OKLCH lightness', () => {
    for (const hex of SAMPLES) {
      const stops = ramp(hex, 6)
      expect(stops).toHaveLength(6)
      const ls = stops.map(lightness)
      for (let i = 1; i < ls.length; i++) {
        expect(ls[i]!).toBeGreaterThan(ls[i - 1]!)
      }
    }
  })

  it('every ramp stop is a valid hex resvg renders', () => {
    for (const hex of SAMPLES) {
      for (const stop of ramp(hex, 6)) {
        expect(stop).toMatch(HEX6)
        const [r, g, b, a] = renderFill(stop)
        // Opaque, and a real color landed (rect painted ⇒ resvg parsed the hex).
        expect(a).toBe(255)
        expect(r + g + b).toBeGreaterThan(0)
      }
    }
  })

  it('ramp edge cases: n=1 returns the base, n=0 returns empty', () => {
    expect(ramp('#3b82f6', 0)).toEqual([])
    const one = ramp('#3b82f6', 1)
    expect(one).toHaveLength(1)
    expect(one[0]).toMatch(HEX6)
  })

  it('shade(+0.1) and shade(-0.1) straddle the input lightness, both in-gamut', () => {
    for (const hex of SAMPLES) {
      const base = lightness(hex)
      const lighter = shade(hex, +0.1)
      const darker = shade(hex, -0.1)
      expect(lighter).toMatch(HEX6)
      expect(darker).toMatch(HEX6)
      expect(lightness(lighter)).toBeGreaterThan(base)
      expect(lightness(darker)).toBeLessThan(base)
      // Both render (in-gamut).
      expect(renderFill(lighter)[3]).toBe(255)
      expect(renderFill(darker)[3]).toBe(255)
    }
  })

  it('oklchLightness reads hex/css lightness and returns null for unparseable inputs', () => {
    for (const hex of SAMPLES) {
      const l = oklchLightness(hex)
      expect(l).not.toBeNull()
      expect(l!).toBeGreaterThan(0)
      expect(l!).toBeLessThanOrEqual(1)
      // Agrees with culori's own conversion.
      expect(l!).toBeCloseTo(lightness(hex), 6)
    }
    expect(oklchLightness('none')).toBeNull()
    expect(oklchLightness('url(#grad)')).toBeNull()
  })

  it('lerpOklch endpoints and midpoint are perceptual and in-gamut', () => {
    const a = '#3b82f6'
    const b = '#e11d48'
    const start = lerpOklch(a, b, 0)
    const end = lerpOklch(a, b, 1)
    const mid = lerpOklch(a, b, 0.5)
    expect(start).toMatch(HEX6)
    expect(end).toMatch(HEX6)
    expect(mid).toMatch(HEX6)
    // Midpoint lightness sits between the endpoints (within rounding).
    const la = lightness(a)
    const lb = lightness(b)
    const lm = lightness(mid)
    expect(lm).toBeGreaterThanOrEqual(Math.min(la, lb) - 1e-6)
    expect(lm).toBeLessThanOrEqual(Math.max(la, lb) + 1e-6)
  })
})

describe('variations — OKLCH-driven dark/mono (Slice 8a)', () => {
  const doc: Document = {
    size: 256,
    background: { kind: 'hex', value: '#ffffff' },
    root: {
      kind: 'group',
      children: [
        // A very-dark ink that must be lifted for dark mode.
        { kind: 'circle', id: 'disc', center: { x: 0, y: 0 }, r: 0.6, paint: { fill: { kind: 'hex', value: '#0b1d4f' } } },
        // An HSL ink (exercises the hsl→css→OKLCH path).
        { kind: 'rect', id: 'bar', center: { x: -0.4, y: -0.4 }, width: 0.3, height: 0.3, paint: { fill: { kind: 'hsl', h: 210, s: 80, l: 30 } } },
      ],
    },
  }

  /** Pull every hex fill/stroke out of a compiled SVG string. */
  function hexColors(svg: string): string[] {
    return [...svg.matchAll(/(?:fill|stroke|stop-color)="(#[0-9a-fA-F]{3,8})"/g)].map((m) => m[1]!)
  }

  it('darken lifts very-dark inks to an in-gamut hex and rasterizes', () => {
    const dark = makeVariations(doc).find((v) => v.name === 'dark')!
    expect(dark.doc.background).toEqual({ kind: 'hex', value: '#0b0b0e' })
    // The lifted near-white ink is present (OKLCH lightness < 0.45 ⇒ lift).
    expect(dark.svg).toContain('#f4f4f5')
    for (const hex of hexColors(dark.svg)) expect(hex).toMatch(/^#[0-9a-fA-F]{3,8}$/)
    const png = rasterize(dark.svg, { width: 64 })
    expect(Array.from(png.slice(0, 4))).toEqual([0x89, 0x50, 0x4e, 0x47])
  })

  it('monoize emits valid hex ink and rasterizes', () => {
    const mono = makeVariations(doc).find((v) => v.name === 'mono')!
    expect(mono.doc.background).toBeUndefined()
    const colors = hexColors(mono.svg)
    expect(colors.length).toBeGreaterThan(0)
    for (const hex of colors) {
      expect(hex).toMatch(/^#[0-9a-fA-F]{3,8}$/)
      // Every non-`none` paint collapses to the single ink.
      expect(hex.toLowerCase()).toBe('#111111')
    }
    const png = rasterize(mono.svg, { width: 64 })
    expect(Array.from(png.slice(0, 4))).toEqual([0x89, 0x50, 0x4e, 0x47])
  })
})
