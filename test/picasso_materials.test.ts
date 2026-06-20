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
import { applyMaterials, compileToSvg } from '../src/compile/resolve'
import { withGuides, lightArrow } from '../src/raster/overlay'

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

// ---- Slice 3: applyMaterials keystone pass -------------------------------

/**
 * Per-half pixel split, counting ONLY near-gray shadow-tone pixels so a colored
 * SourceGraphic (re-rendered by feDropShadow in both halves) doesn't pollute the
 * top/bottom dark counts. A shadow tone is gray-ish (|R-G|<20 && |G-B|<20) and
 * mid-to-dark (20 < R < 200) — i.e. the soft black cast over white, not the fill.
 */
function shadowSplit(svg: string, width: number): { topDark: number; botDark: number } {
  const img = new Resvg(svg, {
    fitTo: { mode: 'width', value: width },
    background: '#ffffff',
    font: { loadSystemFonts: true },
  }).render()
  const w = img.width
  const h = img.height
  const px = img.pixels
  const mid = Math.floor(h / 2)
  let topDark = 0
  let botDark = 0
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4
      const r = px[i] ?? 0
      const g = px[i + 1] ?? 0
      const b = px[i + 2] ?? 0
      const a = px[i + 3] ?? 0
      if (a < 8) continue
      const grayish = Math.abs(r - g) < 20 && Math.abs(g - b) < 20
      const shadowTone = grayish && r > 20 && r < 200
      if (!shadowTone) continue
      if (y < mid) topDark++
      else botDark++
    }
  }
  return { topDark, botDark }
}

/** Average luminance over a vertical center column, per row, returning top/bottom means. */
function centerColumnBands(
  svg: string,
  width: number,
): { topMean: number; botMean: number } {
  const img = new Resvg(svg, {
    fitTo: { mode: 'width', value: width },
    background: '#ffffff',
    font: { loadSystemFonts: true },
  }).render()
  const w = img.width
  const h = img.height
  const px = img.pixels
  const cx = Math.floor(w / 2)
  const mid = Math.floor(h / 2)
  // Average a 3-px-wide center column to reduce single-pixel noise.
  let topSum = 0
  let topN = 0
  let botSum = 0
  let botN = 0
  for (let y = 0; y < h; y++) {
    for (let dx = -1; dx <= 1; dx++) {
      const x = cx + dx
      const i = (y * w + x) * 4
      const r = px[i] ?? 0
      const g = px[i + 1] ?? 0
      const b = px[i + 2] ?? 0
      const a = px[i + 3] ?? 0
      if (a < 8) continue
      const lum = 0.299 * r + 0.587 * g + 0.114 * b
      if (y < mid) {
        topSum += lum
        topN++
      } else {
        botSum += lum
        botN++
      }
    }
  }
  return {
    topMean: topN ? topSum / topN : 0,
    botMean: botN ? botSum / botN : 0,
  }
}

function elevatedDoc(angleDeg: number): Document {
  return {
    size: 128,
    globalLight: { angleDeg, intensity: 1, elevation: 4 },
    root: {
      kind: 'group',
      children: [
        {
          kind: 'rect',
          id: 'deck',
          center: { x: 0, y: 0 },
          width: 1.2,
          height: 1.0,
          rx: 0.06,
          material: 'matte-plastic',
          elevation: 4,
          // Clearly non-gray fill so shadow-tone gray pixels are distinguishable.
          paint: { fill: { kind: 'hex', value: '#cc2222' } },
        },
      ],
    },
  }
}

describe('applyMaterials (Slice 3)', () => {
  it('D-SHADOW-FALLS-DOWN: light from straight up (90°) casts the shadow DOWNWARD', () => {
    // angleDeg=90 ⇒ light up ⇒ shadow falls down (away from light, after the single
    // y-flip). Count only near-gray shadow-tone pixels split top/bottom.
    const { svg } = compileToSvg(elevatedDoc(90))
    const { topDark, botDark } = shadowSplit(svg, 128)
    expect(botDark).toBeGreaterThan(0)
    // Shadow must be in the bottom half, not the top.
    expect(botDark).toBeGreaterThan(5 * topDark)
  })

  it('B-BBOX-TOPLIT: matte-plastic top-lit linear (bbox {0.5,0}→{0.5,1}) is brighter on top', () => {
    // A material-only shape (no explicit fill, no elevation) so we read the gradient
    // band cleanly, not the cast shadow.
    const doc: Document = {
      size: 128,
      globalLight: { angleDeg: 90 },
      root: {
        kind: 'group',
        children: [
          {
            kind: 'rect',
            id: 'panel',
            center: { x: 0, y: 0 },
            width: 1.4,
            height: 1.4,
            material: 'matte-plastic',
            // No explicit fill → the material's top-lit linear applies.
          },
        ],
      },
    }
    const { svg, warnings } = compileToSvg(doc)
    expect(warnings).toEqual([])
    const { topMean, botMean } = centerColumnBands(svg, 128)
    // Top half lighter (higher luminance) than the bottom half.
    expect(topMean).toBeGreaterThan(botMean)
  })

  it('D-BEVEL-LIT-EDGE: angleDeg=90 ⇒ light band on the TOP inner edge', () => {
    const doc: Document = {
      size: 128,
      globalLight: { angleDeg: 90, intensity: 1, elevation: 0 },
      root: {
        kind: 'group',
        children: [
          {
            kind: 'rect',
            id: 'plate',
            center: { x: 0, y: 0 },
            width: 1.3,
            height: 1.3,
            rx: 0.05,
            material: 'matte-plastic',
            paint: { fill: { kind: 'hex', value: '#555555' } },
          },
        ],
      },
    }
    const { svg } = compileToSvg(doc)
    const { topMean, botMean } = centerColumnBands(svg, 128)
    // The lit (light) edge sits on top → top half brighter than bottom.
    expect(topMean).toBeGreaterThan(botMean)
  })

  it('D-RELIGHT: flipping angleDeg by 180° flips every derived shadow dx/dy sign + swaps bevel light/dark', () => {
    const warnings: string[] = []
    const up = applyMaterials(elevatedDoc(90), warnings)
    const down = applyMaterials(elevatedDoc(270), warnings)
    const shadowOf = (d: ReturnType<typeof applyMaterials>, id: string) =>
      (d.defs ?? []).find((x) => x.id === id) as
        | { dx: number; dy: number }
        | undefined
    const upCast = shadowOf(up, '__mat_shadow_deck')
    const downCast = shadowOf(down, '__mat_shadow_deck')
    expect(upCast).toBeDefined()
    expect(downCast).toBeDefined()
    // dy sign flips (the load-bearing y-flip property).
    expect(Math.sign(upCast!.dy)).toBe(-Math.sign(downCast!.dy))

    // Fix 6: the bevel direction must ALSO relight with globalLight — `dir` is set
    // from toFilterDir(lightDir) in applyMaterials, so its y-component flips sign at ±180.
    const bevelOf = (d: ReturnType<typeof applyMaterials>) =>
      (d.defs ?? []).find((x) => x.kind === 'bevel') as
        | { dir?: { x: number; y: number } }
        | undefined
    const bUp = bevelOf(up)
    const bDown = bevelOf(down)
    expect(bUp).toBeDefined()
    expect(bDown).toBeDefined()
    expect(bUp!.dir).toBeDefined()
    expect(bDown!.dir).toBeDefined()
    // The bevel light-direction y flips sign between angleDeg 90 and 270.
    expect(Math.sign(bUp!.dir!.y)).toBe(-Math.sign(bDown!.dir!.y))

    // And the rendered bevel feOffset signs flip at ±180 (no longer byte-identical):
    // angleDeg 90 vs 270 produce a different bevel filter in the emitted SVG.
    const svgUp = compileToSvg(elevatedDoc(90)).svg
    const svgDown = compileToSvg(elevatedDoc(270)).svg
    // The bevel feOffset dy carries the light direction; the two SVGs differ on it.
    const bevelOffsets = (svg: string) =>
      [...svg.matchAll(/<feOffset[^>]*dy="(-?[\d.]+)"/g)].map((m) => Number(m[1]))
    const offUp = bevelOffsets(svgUp)
    const offDown = bevelOffsets(svgDown)
    expect(offUp).not.toEqual(offDown)
  })

  it('D-SPECULAR-PRESENT: glossy-screen emits feSpecularLighting+feDistantLight and rasterizes a highlight', () => {
    const doc: Document = {
      size: 128,
      globalLight: { angleDeg: 75, intensity: 1, elevation: 55 },
      root: {
        kind: 'group',
        children: [
          {
            kind: 'rect',
            id: 'screen',
            center: { x: 0, y: 0 },
            width: 1.4,
            height: 1.0,
            rx: 0.05,
            material: 'glossy-screen',
            paint: { fill: { kind: 'hex', value: '#2a3550' } },
          },
        ],
      },
    }
    const { svg, warnings } = compileToSvg(doc)
    expect(warnings).toEqual([])
    expect(svg).toContain('feSpecularLighting')
    expect(svg).toContain('feDistantLight')
    const s = analyzePixels(svg, 128)
    expect(s.distinct).toBeGreaterThanOrEqual(6)
  })

  it('G-MAT-SILENT: a material-free doc still yields warnings:[]', () => {
    const doc: Document = {
      size: 128,
      root: {
        kind: 'group',
        children: [
          {
            kind: 'circle',
            id: 'plain',
            center: { x: 0, y: 0 },
            r: 0.5,
            paint: { fill: { kind: 'hex', value: '#336699' } },
          },
        ],
      },
    }
    const { warnings } = compileToSvg(doc)
    expect(warnings).toEqual([])
  })

  it('Determinism: same IR ⇒ byte-identical SVG (material doc)', () => {
    const doc = elevatedDoc(75)
    const a = compileToSvg(doc).svg
    const b = compileToSvg(structuredClone(doc)).svg
    expect(a).toBe(b)
  })

  // Fix 3: globalLight.intensity must actually drive the derived material
  // strengths (bevel flood-opacity + specular constant), not be a silent no-op.
  it('D-INTENSITY-WIRED: two globalLight intensities produce different SVG output', () => {
    const make = (intensity: number): Document => ({
      size: 128,
      globalLight: { angleDeg: 90, intensity, elevation: 55 },
      root: {
        kind: 'group',
        children: [
          {
            kind: 'rect',
            id: 'plate',
            center: { x: 0, y: 0 },
            width: 1.3,
            height: 1.3,
            rx: 0.05,
            material: 'matte-plastic', // has a bevel → intensity scales flood-opacity
            paint: { fill: { kind: 'hex', value: '#555555' } },
          },
          {
            kind: 'rect',
            id: 'screen',
            center: { x: 0, y: 0 },
            width: 0.6,
            height: 0.4,
            material: 'glossy-screen', // has specular → intensity scales specularConstant
            paint: { fill: { kind: 'hex', value: '#2a3550' } },
          },
        ],
      },
    })
    const full = compileToSvg(make(1.0)).svg
    const dim = compileToSvg(make(0.4)).svg
    // Authored intensity changes the SVG (no longer a silent no-op).
    expect(full).not.toBe(dim)
    // Specifically: the bevel flood-opacity and the specularConstant both scale down.
    expect(full).toContain('specularConstant="0.9"')
    expect(dim).toContain('specularConstant="0.36"')
  })
})

// ---- Slice 7: light-direction overlay + skeuo rubric --------------------

describe('light-direction overlay (Slice 7)', () => {
  it('LOGO-OVERLAY-IDENTICAL: withGuides default (rings) is byte-equal to kind:"rings"', () => {
    const { svg } = compileToSvg(elevatedDoc(90))
    // The default overlay (logo path) MUST be byte-identical to the explicit rings kind —
    // proving the additive `kind` branch left the golden-ring guides untouched.
    const def = withGuides(svg, 128)
    const rings = withGuides(svg, 128, { kind: 'rings' })
    expect(def).toBe(rings)
    // And it still carries the golden-ring construction guides, not the light arrow.
    expect(def).toContain('#ff00aa')
    expect(def).not.toContain('LIGHT')
  })

  it('builds a light arrow + depth legend for the illustration overlay', () => {
    const arrow = lightArrow(128, 90)
    expect(arrow).toContain('LIGHT')
    expect(arrow).toContain('depth: back → front')
    expect(arrow).toContain('<polyline') // arrowhead
    // 90° (light from straight up, y-up) ⇒ in pixel space the arrow tip is ABOVE center.
    const tip = arrow.match(/<line[^>]*y2="([\d.]+)"/)
    expect(tip).not.toBeNull()
    expect(Number(tip![1])).toBeLessThan(64) // center y is 64; tip sits higher (smaller y)
  })

  it('light-arrow-guided SVG still rasterizes (smoke, mirrors core.test.ts)', () => {
    const { svg } = compileToSvg(elevatedDoc(45))
    const guided = withGuides(svg, 128, { kind: 'light', angleDeg: 45 })
    expect(guided.trimEnd().endsWith('</svg>')).toBe(true)
    const img = new Resvg(guided, {
      fitTo: { mode: 'width', value: 128 },
      background: '#ffffff',
      font: { loadSystemFonts: true },
    }).render()
    const png = img.asPng()
    expect(Array.from(png.slice(0, 4))).toEqual([0x89, 0x50, 0x4e, 0x47])
  })
})
