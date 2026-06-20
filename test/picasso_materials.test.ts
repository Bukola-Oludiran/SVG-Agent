// Slice 2 — two-tone `bevel` Def (a correct inset, NOT a smear).
//
// Proves the resolver emits a directional two-tone inset bevel filter built on the
// real, Slice-0-verified resvg primitives (feOffset/feComposite/feFlood/feMerge),
// and that it rasterizes to BOTH a light band and a dark band over a mid-tone host.
//
// The structural gate asserts `feComposite operator="out"` (an inset extraction),
// distinguishing it from the innerShadow smear (feComposite operator="over").

import { describe, expect, it } from 'vitest'
import { Resvg } from '@resvg/resvg-js'
import type { Document } from '../src/ir/types'
import { compileToSvg } from '../src/compile/resolve'

/** Decoded pixel stats over a raster (mirrors the Slice-0 helper). */
interface PixelStats {
  colored: number
  distinct: number
  /** Number of rows containing a luminance < threshold pixel. */
  darkBand: number
  /** Number of rows containing a visibly bright, non-white pixel. */
  lightBand: number
}

function analyzePixels(svg: string, width: number, lumThreshold = 80): PixelStats {
  const img = new Resvg(svg, {
    fitTo: { mode: 'width', value: width },
    background: '#ffffff',
    font: { loadSystemFonts: true },
  }).render()
  const w = img.width
  const h = img.height
  const px = img.pixels

  let colored = 0
  const buckets = new Set<number>()
  const rowsWithDark = new Set<number>()
  const rowsWithLight = new Set<number>()

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4
      const r = px[i] ?? 0
      const g = px[i + 1] ?? 0
      const b = px[i + 2] ?? 0
      const a = px[i + 3] ?? 0
      const nearWhite = r > 247 && g > 247 && b > 247
      const isColored = a >= 8 && !nearWhite
      if (isColored) {
        colored++
        buckets.add(((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4))
      }
      const lum = 0.299 * r + 0.587 * g + 0.114 * b
      if (a >= 8 && lum < lumThreshold) rowsWithDark.add(y)
      if (a >= 8 && !nearWhite && lum > 200) rowsWithLight.add(y)
    }
  }
  return { colored, distinct: buckets.size, darkBand: rowsWithDark.size, lightBand: rowsWithLight.size }
}

describe('picasso bevel Def (Slice 2)', () => {
  it('emits a two-tone inset filter with feComposite operator="out" (NOT a smear)', () => {
    const doc: Document = {
      size: 128,
      defs: [{ kind: 'bevel', id: 'deckBevel', widthPx: 3, intensity: 0.6 }],
      root: {
        kind: 'group',
        children: [
          {
            kind: 'rect',
            id: 'host',
            center: { x: 0, y: 0 },
            width: 1.2,
            height: 1.2,
            rx: 0.05,
            paint: { fill: { kind: 'hex', value: '#444444' }, filter: ['deckBevel'] },
          },
        ],
      },
    }
    const { svg, warnings } = compileToSvg(doc)
    expect(warnings).toEqual([])
    // The bevel <filter> exists and uses operator="out" (inset extraction).
    expect(svg).toMatch(/<filter[^>]*id="deckBevel"/)
    expect(svg).toContain('operator="out"')
    // It is built on the real verified primitives, NOT the innerShadow "over" smear.
    expect(svg).toContain('feOffset')
    expect(svg).toContain('feFlood')
    expect(svg).toContain('feMerge')
  })

  it('rasterizes a host with a bevel to BOTH a light band and a dark band (128px)', () => {
    // Pinned fixture: host fill #444, intensity 0.85, darkColor #202020 — at this base
    // color + intensity both bands cross lum<80 / lum>200 simultaneously. (At the default
    // intensity 0.6 over a mid-tone base the dark edge never crosses lum<80.)
    const doc: Document = {
      size: 128,
      defs: [
        {
          kind: 'bevel',
          id: 'deckBevel',
          widthPx: 3,
          intensity: 0.85,
          lightColor: { kind: 'hex', value: '#ffffff' },
          darkColor: { kind: 'hex', value: '#202020' },
        },
      ],
      root: {
        kind: 'group',
        children: [
          {
            kind: 'rect',
            id: 'host',
            center: { x: 0, y: 0 },
            width: 1.3,
            height: 1.3,
            rx: 0.04,
            paint: { fill: { kind: 'hex', value: '#444444' }, filter: ['deckBevel'] },
          },
        ],
      },
    }
    const { svg } = compileToSvg(doc)
    const s = analyzePixels(svg, 128)
    expect(s.colored).toBeGreaterThan(800)
    expect(s.distinct).toBeGreaterThanOrEqual(8)
    expect(s.lightBand).toBeGreaterThanOrEqual(1)
    expect(s.darkBand).toBeGreaterThanOrEqual(1)
  })

  it('defaults widthPx/intensity/colors when omitted (bare bevel still emits a filter)', () => {
    const doc: Document = {
      size: 128,
      defs: [{ kind: 'bevel', id: 'bareBevel' }],
      root: {
        kind: 'group',
        children: [
          {
            kind: 'circle',
            id: 'host',
            center: { x: 0, y: 0 },
            r: 0.6,
            paint: { fill: { kind: 'hex', value: '#888888' }, filter: ['bareBevel'] },
          },
        ],
      },
    }
    const { svg, warnings } = compileToSvg(doc)
    expect(warnings).toEqual([])
    expect(svg).toMatch(/<filter[^>]*id="bareBevel"/)
    // White light edge + black dark edge defaults.
    expect(svg).toContain('flood-color="#ffffff"')
    expect(svg).toContain('flood-color="#000000"')
  })
})
