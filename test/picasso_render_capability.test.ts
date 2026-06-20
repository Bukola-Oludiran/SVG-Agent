// Slice 0 — resvg material-filter capability spike (BLOCKING).
//
// Pins the real @resvg/resvg-js@2.6.2 filter-primitive behavior that every
// Picasso material is built on, so a resvg bump can't silently flatten QC.
// No IR/schema/compiler change — this only exercises rasterize()'s engine via
// the raw `.pixels` (RGBA Buffer) surface and a shared analyzePixels helper.
//
// Each probe states its EXACT fitTo width (gates are render-size-sensitive);
// floors carry an anti-flat margin and the conic null is exact (distinct === 1).

import { describe, expect, it } from 'vitest'
import { Resvg } from '@resvg/resvg-js'

/** Decoded pixel stats over a raster. */
interface PixelStats {
  /** Pixels with A>=8 that are NOT near-white (not all of R,G,B > 247). */
  colored: number
  /** Count of distinct quantized RGB buckets among colored-ish pixels. */
  distinct: number
  /** Dark pixels (luminance < threshold) in the top half. */
  topDark: number
  /** Dark pixels (luminance < threshold) in the bottom half. */
  botDark: number
  /** True if any light band (a row containing a bright, non-white pixel) exists. */
  lightBand: number
  /** True if any dark band (a row containing a luminance<threshold pixel) exists. */
  darkBand: number
}

/**
 * Render an SVG at an explicit width over a white background and compute
 * material-relevant pixel statistics from the raw RGBA buffer.
 *
 * Verified API: new Resvg(svg,{fitTo,background}).render() exposes
 * `.pixels` (RGBA Buffer, length 4*w*h), `.width`, `.height`.
 */
function analyzePixels(svg: string, width: number, lumThreshold = 80): PixelStats {
  const img = new Resvg(svg, {
    fitTo: { mode: 'width', value: width },
    background: '#ffffff',
    font: { loadSystemFonts: true },
  }).render()
  const w = img.width
  const h = img.height
  const px = img.pixels // RGBA Buffer, length 4*w*h

  let colored = 0
  const buckets = new Set<number>()
  let topDark = 0
  let botDark = 0
  const rowsWithLight = new Set<number>()
  const rowsWithDark = new Set<number>()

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
        // Quantize to 4 bits per channel -> 12-bit bucket id.
        const bucket = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4)
        buckets.add(bucket)
      }
      // Luminance (Rec. 601-ish) over the visible pixel.
      const lum = 0.299 * r + 0.587 * g + 0.114 * b
      if (a >= 8 && lum < lumThreshold) {
        if (y < h / 2) topDark++
        else botDark++
        rowsWithDark.add(y)
      }
      // A "light" pixel: visibly bright but not pure white (a highlight).
      if (a >= 8 && !nearWhite && lum > 200) {
        rowsWithLight.add(y)
      }
    }
  }

  return {
    colored,
    distinct: buckets.size,
    topDark,
    botDark,
    lightBand: rowsWithLight.size,
    darkBand: rowsWithDark.size,
  }
}

describe('picasso resvg material-filter capability spike (Slice 0)', () => {
  it('feDropShadow via <g filter> wrapper renders non-flat (64px)', () => {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64">
      <defs>
        <filter id="ds" x="-50%" y="-50%" width="200%" height="200%">
          <feDropShadow dx="2" dy="3" stdDeviation="3" flood-color="#000000" flood-opacity="0.7"/>
        </filter>
      </defs>
      <g filter="url(#ds)">
        <rect x="6" y="6" width="50" height="50" rx="6" fill="#3a7bd5"/>
      </g>
    </svg>`
    const s = analyzePixels(svg, 64)
    expect(s.colored).toBeGreaterThan(3000)
    expect(s.distinct).toBeGreaterThan(20)
  })

  it('two-tone directional bevel renders distinct light + dark bands (128px)', () => {
    // feOffset x2 + feComposite operator="out" + feFlood + feMerge over a dark base.
    const intensity = 0.9
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" width="128" height="128">
      <defs>
        <filter id="bevel" x="-20%" y="-20%" width="140%" height="140%">
          <feOffset in="SourceAlpha" dx="-3" dy="-3" result="o1"/>
          <feComposite in="SourceAlpha" in2="o1" operator="out" result="darkEdge"/>
          <feFlood flood-color="#000000" flood-opacity="${intensity}"/>
          <feComposite in2="darkEdge" operator="in" result="dark"/>
          <feOffset in="SourceAlpha" dx="3" dy="3" result="o2"/>
          <feComposite in="SourceAlpha" in2="o2" operator="out" result="lightEdge"/>
          <feFlood flood-color="#ffffff" flood-opacity="${intensity}"/>
          <feComposite in2="lightEdge" operator="in" result="light"/>
          <feMerge>
            <feMergeNode in="SourceGraphic"/>
            <feMergeNode in="dark"/>
            <feMergeNode in="light"/>
          </feMerge>
        </filter>
      </defs>
      <g filter="url(#bevel)">
        <rect x="24" y="24" width="80" height="80" rx="6" fill="#333333"/>
      </g>
    </svg>`
    const s = analyzePixels(svg, 128)
    expect(s.colored).toBeGreaterThan(800)
    expect(s.distinct).toBeGreaterThanOrEqual(8)
    expect(s.lightBand).toBeGreaterThanOrEqual(1)
    expect(s.darkBand).toBeGreaterThanOrEqual(1)
  })

  it('feSpecularLighting + feDistantLight renders a specular highlight (128px)', () => {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" width="128" height="128">
      <defs>
        <filter id="spec" x="-20%" y="-20%" width="140%" height="140%">
          <feSpecularLighting in="SourceAlpha" surfaceScale="4" specularConstant="0.9"
            specularExponent="18" lighting-color="#ffffff" result="spec">
            <feDistantLight azimuth="235" elevation="55"/>
          </feSpecularLighting>
          <feComposite in="spec" in2="SourceAlpha" operator="in" result="specClip"/>
          <feComposite in="SourceGraphic" in2="specClip" operator="arithmetic"
            k1="0" k2="1" k3="1" k4="0"/>
        </filter>
      </defs>
      <g filter="url(#spec)">
        <rect x="24" y="24" width="80" height="80" rx="10" fill="#2b3b55"/>
      </g>
    </svg>`
    const s = analyzePixels(svg, 128)
    expect(s.colored).toBeGreaterThan(1200)
    expect(s.distinct).toBeGreaterThanOrEqual(6)
  })

  it('feDiffuseLighting + feDistantLight renders shaded gradient (64px)', () => {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64">
      <defs>
        <filter id="diff" x="-20%" y="-20%" width="140%" height="140%">
          <feDiffuseLighting in="SourceAlpha" surfaceScale="4" diffuseConstant="1"
            lighting-color="#ffffff" result="diff">
            <feDistantLight azimuth="75" elevation="55"/>
          </feDiffuseLighting>
          <feComposite in="diff" in2="SourceAlpha" operator="in"/>
        </filter>
      </defs>
      <g filter="url(#diff)">
        <rect x="12" y="12" width="40" height="40" rx="6" fill="#888888"/>
      </g>
    </svg>`
    const s = analyzePixels(svg, 64)
    expect(s.colored).toBeGreaterThan(1500)
    expect(s.distinct).toBeGreaterThanOrEqual(6)
  })

  it('feColorMatrix type="saturate" renders non-flat (64px)', () => {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64">
      <defs>
        <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stop-color="#ff5500"/>
          <stop offset="1" stop-color="#0055ff"/>
        </linearGradient>
        <filter id="sat" x="-20%" y="-20%" width="140%" height="140%">
          <feColorMatrix type="saturate" values="0.3"/>
        </filter>
      </defs>
      <g filter="url(#sat)">
        <rect x="8" y="8" width="48" height="48" fill="url(#g)"/>
      </g>
    </svg>`
    const s = analyzePixels(svg, 64)
    expect(s.colored).toBeGreaterThan(1500)
    expect(s.distinct).toBeGreaterThanOrEqual(8)
  })

  it('feMorphology + feFlood + feComposite renders an outline (64px)', () => {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64">
      <defs>
        <filter id="morph" x="-30%" y="-30%" width="160%" height="160%">
          <feMorphology in="SourceAlpha" operator="dilate" radius="2" result="d"/>
          <feFlood flood-color="#cc2222" flood-opacity="1"/>
          <feComposite in2="d" operator="in" result="outline"/>
          <feMerge>
            <feMergeNode in="outline"/>
            <feMergeNode in="SourceGraphic"/>
          </feMerge>
        </filter>
      </defs>
      <g filter="url(#morph)">
        <rect x="20" y="20" width="24" height="24" fill="#2255cc"/>
      </g>
    </svg>`
    const s = analyzePixels(svg, 64)
    expect(s.colored).toBeGreaterThan(600)
  })

  it('native CSS conic gradient is a FLAT fallback — distinct === 1 (negative control, 64px)', () => {
    // VERIFIED: resvg 2.6.2 renders conic-gradient as a single flat color, NOT
    // a sweep and NOT blank. This is exactly why wedge-fan synthesis (Slice 5)
    // is mandatory. The gate is distinct === 1, NOT colored === 0.
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64">
      <rect x="0" y="0" width="64" height="64" fill="conic-gradient(red, blue, green, red)"/>
    </svg>`
    const s = analyzePixels(svg, 64)
    expect(s.distinct).toBe(1)
  })
})
