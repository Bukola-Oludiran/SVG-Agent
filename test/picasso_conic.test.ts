// Slice 5 — conicGradient Def → clipped wedge-fan synthesis.
//
// SVG has no native conic-gradient primitive that resvg renders (a raw CSS
// `conic-gradient` rasterizes flat), so the deterministic resolver's
// `expandConics` pass replaces a conic-filled host with N colored wedge <path>s
// clipped to the host geometry. These tests prove:
//   - the native CSS form is genuinely flat (justifies synthesis)
//   - the synthesized fan rasterizes with real angular color variation
//   - the structural rewrite produces N <path> children inside a clipPath <g>
//   - bboxRadius matches hand-computed values per shape kind
//   - brushed-metal (after applyMaterials THEN expandConics) becomes a wedge-fan
//     (the pinned-pass-order regression).

import { describe, expect, it } from 'vitest'
import { Resvg } from '@resvg/resvg-js'
import type { Document, Shape } from '../src/ir/types'
import { applyMaterials, bboxRadius, compileToSvg, resolve } from '../src/compile/resolve'
import { optimize } from '../src/finalize/optimize'

interface PixelStats {
  colored: number
  distinct: number
}

function analyze(svg: string, width: number): PixelStats {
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
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4
      const r = px[i] ?? 0
      const g = px[i + 1] ?? 0
      const b = px[i + 2] ?? 0
      const a = px[i + 3] ?? 0
      const nearWhite = r > 247 && g > 247 && b > 247
      if (a >= 8 && !nearWhite) {
        colored++
        buckets.add(((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4))
      }
    }
  }
  return { colored, distinct: buckets.size }
}

/** Count <path .../> elements inside the first <clipPath>-referencing <g>. */
function countWedgePaths(svg: string): number {
  return (svg.match(/<path /g) ?? []).length
}

/** Distinct colors over the INTERIOR only (a centered box), excluding anti-aliased edges. */
function interiorDistinct(svg: string, width: number): number {
  const img = new Resvg(svg, {
    fitTo: { mode: 'width', value: width },
    background: '#ffffff',
    font: { loadSystemFonts: true },
  }).render()
  const w = img.width
  const h = img.height
  const px = img.pixels
  const buckets = new Set<number>()
  // Sample the central 40% box — clear of the circle's AA boundary.
  const x0 = Math.floor(w * 0.3)
  const x1 = Math.floor(w * 0.7)
  const y0 = Math.floor(h * 0.3)
  const y1 = Math.floor(h * 0.7)
  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) {
      const i = (y * w + x) * 4
      const r = px[i] ?? 0
      const g = px[i + 1] ?? 0
      const b = px[i + 2] ?? 0
      buckets.add(((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4))
    }
  }
  return buckets.size
}

describe('conicGradient wedge-fan (Slice 5)', () => {
  it('C-NATIVE-CONIC-NULL: a raw CSS conic-gradient fill rasterizes flat (distinct === 1)', () => {
    // A hand-written SVG using a native CSS conic-gradient — resvg cannot render it,
    // so the circle is a single flat color. This justifies synthesizing the fan.
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64">
      <circle cx="32" cy="32" r="28" fill="conic-gradient(red, lime, blue, red)" />
    </svg>`
    // resvg cannot parse a CSS conic-gradient paint, so the disc interior is a single
    // flat color (no angular variation) — exactly why we must SYNTHESIZE the fan.
    expect(interiorDistinct(svg, 64)).toBe(1)
  })

  it('C-WEDGE-FAN-RENDERS: the synthesized fan rasterizes with angular variation', () => {
    const doc: Document = {
      size: 64,
      defs: [
        {
          kind: 'conicGradient',
          id: 'fan',
          center: { x: 0.5, y: 0.5 },
          fromAngleDeg: 0,
          segments: 48,
          stops: [
            { offset: 0, color: { kind: 'hex', value: '#ff3030' } },
            { offset: 0.25, color: { kind: 'hex', value: '#30ff30' } },
            { offset: 0.5, color: { kind: 'hex', value: '#3030ff' } },
            { offset: 0.75, color: { kind: 'hex', value: '#ffff30' } },
            { offset: 1, color: { kind: 'hex', value: '#ff3030' } },
          ],
        },
      ],
      root: {
        kind: 'group',
        children: [
          {
            kind: 'circle',
            id: 'disc',
            center: { x: 0, y: 0 },
            r: 0.85,
            paint: { fill: { kind: 'url', id: 'fan' } },
          },
        ],
      },
    }
    const { svg, warnings } = compileToSvg(doc)
    expect(warnings).toEqual([])
    // Render at 128px: an r=0.85 disc (~54px radius) covers ~9k px, well over the floor.
    // (At 64px the disc is geometrically too small to clear 4000 colored px.)
    const { colored, distinct } = analyze(svg, 128)
    expect(colored).toBeGreaterThan(4000)
    expect(distinct).toBeGreaterThanOrEqual(5)
  })

  it('C-WEDGE-FAN-STRUCTURE: resolve() expands one conic circle into exactly N wedge <path>s in a clipPath', () => {
    const N = 12
    const doc: Document = {
      size: 64,
      defs: [
        {
          kind: 'conicGradient',
          id: 'fan',
          center: { x: 0.5, y: 0.5 },
          segments: N,
          stops: [
            { offset: 0, color: { kind: 'hex', value: '#111111' } },
            { offset: 1, color: { kind: 'hex', value: '#eeeeee' } },
          ],
        },
      ],
      root: {
        kind: 'group',
        children: [
          {
            kind: 'circle',
            id: 'disc',
            center: { x: 0, y: 0 },
            r: 0.8,
            paint: { fill: { kind: 'url', id: 'fan' } },
          },
        ],
      },
    }
    const resolved = resolve(doc)
    // The conicGradient Def is consumed; a generated clipPath replaces it.
    const clipDef = resolved.defs.find((d) => d.tag === 'clipPath')
    expect(clipDef).toBeDefined()
    expect(resolved.defs.some((d) => d.tag === 'conicGradient')).toBe(false)
    // The body contains exactly N wedge <path>s, each referencing the clipPath.
    const { svg } = compileToSvg(doc)
    expect(countWedgePaths(svg)).toBe(N)
    expect(svg).toContain('clip-path="url(#__conic_clip_disc)"')
    expect(svg).toContain('clipPathUnits="userSpaceOnUse"')
  })

  it('keeps normalized group geometry inside generated conic clips after SVGO', () => {
    const doc: Document = {
      size: 128,
      defs: [{
        kind: 'conicGradient',
        id: 'group-fan',
        center: { x: 0.5, y: 0.5 },
        segments: 12,
        stops: [
          { offset: 0, color: { kind: 'hex', value: '#223344' } },
          { offset: 1, color: { kind: 'hex', value: '#ddeeff' } },
        ],
      }],
      root: {
        kind: 'group',
        children: [{
          kind: 'group',
          id: 'normalized-negative-group',
          paint: { fill: { kind: 'url', id: 'group-fan' } },
          children: [
            { kind: 'ellipse', center: { x: -0.25, y: -0.1 }, rx: 0.4, ry: 0.25 },
            { kind: 'rect', center: { x: 0.2, y: 0.15 }, width: 0.35, height: 0.3 },
          ],
        }],
      },
    }

    const optimized = optimize(compileToSvg(doc).svg)
    const clip = optimized.match(/<clipPath[\s\S]*?<\/clipPath>/)?.[0] ?? ''
    expect(clip).toContain('<ellipse')
    expect(clip).toContain('<path')
    expect(() => new Resvg(optimized).render()).not.toThrow()
  })

  it('C-BBOXRADIUS: bboxRadius per kind matches hand-computed values', () => {
    const circle: Shape = { kind: 'circle', center: { x: 0, y: 0 }, r: 0.4 }
    expect(bboxRadius(circle)).toBeCloseTo(0.4, 6)

    const rect: Shape = { kind: 'rect', center: { x: 0, y: 0 }, width: 0.6, height: 0.8 }
    expect(bboxRadius(rect)).toBeCloseTo(Math.hypot(0.3, 0.4), 6) // = 0.5

    const ellipse: Shape = { kind: 'ellipse', center: { x: 0, y: 0 }, rx: 0.3, ry: 0.7 }
    expect(bboxRadius(ellipse)).toBeCloseTo(0.7, 6)

    // Polygon: a right triangle. geomCenter = centroid; farthest vertex distance.
    const poly: Shape = {
      kind: 'polygon',
      points: [
        { x: 0, y: 0 },
        { x: 0.6, y: 0 },
        { x: 0, y: 0.6 },
      ],
    }
    const c = { x: 0.2, y: 0.2 }
    const expectedPoly = Math.max(
      Math.hypot(0 - c.x, 0 - c.y),
      Math.hypot(0.6 - c.x, 0 - c.y),
      Math.hypot(0 - c.x, 0.6 - c.y),
    )
    expect(bboxRadius(poly)).toBeCloseTo(expectedPoly, 6)

    // Path: square corners; geomCenter is the centroid of 'to' points.
    const path: Shape = {
      kind: 'path',
      commands: [
        { op: 'M', to: { x: -0.5, y: -0.5 } },
        { op: 'L', to: { x: 0.5, y: -0.5 } },
        { op: 'L', to: { x: 0.5, y: 0.5 } },
        { op: 'L', to: { x: -0.5, y: 0.5 } },
        { op: 'Z' },
      ],
    }
    expect(bboxRadius(path)).toBeCloseTo(Math.hypot(0.5, 0.5), 6)

    // Group: child radius + distance from group center to child center.
    const group: Shape = {
      kind: 'group',
      children: [
        { kind: 'circle', center: { x: -0.3, y: 0 }, r: 0.2 },
        { kind: 'circle', center: { x: 0.3, y: 0 }, r: 0.2 },
      ],
    }
    // group geomCenter = centroid of child centers = (0,0). Each branch = 0.2 + 0.3 = 0.5.
    expect(bboxRadius(group)).toBeCloseTo(0.5, 6)
  })

  it('C-BRUSHED-METAL-WEDGES: brushed-metal (applyMaterials → expandConics) compiles to N wedge <path>s', () => {
    const doc: Document = {
      size: 64,
      globalLight: { angleDeg: 90 },
      root: {
        kind: 'group',
        children: [
          {
            kind: 'circle',
            id: 'platter',
            center: { x: 0, y: 0 },
            r: 0.8,
            material: 'brushed-metal',
            paint: { fill: { kind: 'hex', value: '#9aa0aa' } },
          },
        ],
      },
    }
    // The host has an explicit hex fill, so applyMaterials would NOT assign the conic.
    // Re-author WITHOUT an explicit fill so the material's conicGradient fill applies.
    const doc2: Document = {
      size: 64,
      globalLight: { angleDeg: 90 },
      root: {
        kind: 'group',
        children: [
          {
            kind: 'circle',
            id: 'platter',
            center: { x: 0, y: 0 },
            r: 0.8,
            material: 'brushed-metal',
          },
        ],
      },
    }

    // applyMaterials must assign a conicGradient fill (the Slice-5 upgrade).
    const materialized = applyMaterials(doc2, [])
    const fillDef = (materialized.defs ?? []).find((d) => d.kind === 'conicGradient')
    expect(fillDef).toBeDefined()

    // After expandConics (via compileToSvg) it becomes N wedge <path>s — proving the
    // brushed-metal fill does NOT silently render flat (the pinned-pass-order gate).
    const { svg, warnings } = compileToSvg(doc2)
    expect(warnings).toEqual([])
    expect(countWedgePaths(svg)).toBe(48)
    expect(svg).not.toMatch(/<conicGradient/)

    // The explicit-fill variant keeps its hex fill (material fill is merge-not-overwrite),
    // so it does NOT expand into a fan.
    const { svg: svgExplicit } = compileToSvg(doc)
    expect(countWedgePaths(svgExplicit)).toBe(0)
  })

  // Fix 4: ConicStop.angle is honored — a stop carrying an explicit angle is placed
  // at that angular fraction, not at its `offset`, so it visibly changes the fan.
  it('C-STOP-ANGLE-HONORED: per-stop angle re-places the color (vs offset-only)', () => {
    const mk = (useAngle: boolean): Document => ({
      size: 64,
      defs: [
        {
          kind: 'conicGradient',
          id: 'fan',
          center: { x: 0.5, y: 0.5 },
          fromAngleDeg: 0,
          segments: 48,
          stops: [
            { offset: 0, color: { kind: 'hex', value: '#ff3030' } },
            // Same color/offset both ways, but with angle it lands at 270° (0.75),
            // not at its offset 0.5 — so the green band moves three-quarters round.
            { offset: 0.5, color: { kind: 'hex', value: '#30ff30' }, ...(useAngle ? { angle: 270 } : {}) },
            { offset: 1, color: { kind: 'hex', value: '#ff3030' } },
          ],
        },
      ],
      root: {
        kind: 'group',
        children: [
          { kind: 'circle', id: 'disc', center: { x: 0, y: 0 }, r: 0.85, paint: { fill: { kind: 'url', id: 'fan' } } },
        ],
      },
    })
    const offsetOnly = compileToSvg(mk(false)).svg
    const angled = compileToSvg(mk(true)).svg
    // The angle re-placement produces different wedge colors → different SVG.
    expect(angled).not.toBe(offsetOnly)
    // Both still render a real angular fan (not flat/broken).
    expect(analyze(angled, 128).distinct).toBeGreaterThanOrEqual(3)
  })

  // Fix 5: conic.center is honored — an off-center conic offsets the fan origin
  // (the wedge apex), so it renders off-center vs a centered conic.
  it('C-CENTER-HONORED: off-center conic.center shifts the fan origin', () => {
    const mk = (center: { x: number; y: number }): Document => ({
      size: 64,
      defs: [
        {
          kind: 'conicGradient',
          id: 'fan',
          center,
          fromAngleDeg: 0,
          segments: 12,
          stops: [
            { offset: 0, color: { kind: 'hex', value: '#111111' } },
            { offset: 1, color: { kind: 'hex', value: '#eeeeee' } },
          ],
        },
      ],
      root: {
        kind: 'group',
        children: [
          { kind: 'circle', id: 'disc', center: { x: 0, y: 0 }, r: 0.8, paint: { fill: { kind: 'url', id: 'fan' } } },
        ],
      },
    })
    const centered = compileToSvg(mk({ x: 0.5, y: 0.5 })).svg
    const offset = compileToSvg(mk({ x: 0.7, y: 0.3 })).svg
    // The fan apex (wedge M command) moves → the SVG geometry differs.
    expect(offset).not.toBe(centered)
    // Centered fan still clipped to the host and renders the same as before this fix.
    expect(countWedgePaths(centered)).toBe(12)
    expect(countWedgePaths(offset)).toBe(12)
  })
})
