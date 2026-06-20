import { describe, expect, it } from 'vitest'
import { compileToSvg, resolve } from '../src/compile/resolve'
import { extrudeGeometry, FLATTEN_TOL } from '../src/compile/booleans'
import { oklchLightness } from '../src/compile/color'
import type { Document, Shape } from '../src/ir/types'

const BASE = '#5b6bff'
const square: Shape = {
  kind: 'rect',
  center: { x: 0, y: 0 },
  width: 0.6,
  height: 0.6,
  paint: { fill: { kind: 'hex', value: BASE } },
}
const circle: Shape = { kind: 'circle', center: { x: 0, y: 0 }, r: 0.4, paint: { fill: { kind: 'hex', value: BASE } } }
const ext = (over: Partial<Extract<Shape, { kind: 'extrude' }>> = {}): Extract<Shape, { kind: 'extrude' }> => ({
  kind: 'extrude',
  child: square,
  depth: 0.18,
  angleDeg: 315,
  ...over,
})
const docOf = (s: Shape, light = { angleDeg: 90, intensity: 1, elevation: 45 }): Document => ({
  size: 256,
  globalLight: light,
  root: { kind: 'group', children: [s] },
})
// All path fills in document order. By construction lowerExtrude emits: band (if any), then the
// facets in geo.facets order, then the top face LAST — so fills[0]=band, fills[-1]=top.
const pathFills = (svg: string): string[] =>
  [...svg.matchAll(/<path\b[^>]*\bfill="([^"]+)"/g)].map((m) => m[1]!).filter((f) => f.startsWith('#'))

describe('extrude — geometry / compile', () => {
  it('an extrude lowers to multiple path fills (band + sides + top), strictly more than 1', () => {
    const { svg, warnings } = compileToSvg(docOf(ext()))
    expect(warnings).toHaveLength(0)
    const paths = (svg.match(/<path/g) ?? []).length
    expect(paths).toBeGreaterThan(1)
    // a square (axis-aligned, d down-right) has exactly 2 visible walls → band + 2 + top = 4
    expect(paths).toBe(4)
  })

  it('depth=0 lowers to a single flat face (no walls), NaN-free', () => {
    const { svg, warnings } = compileToSvg(docOf(ext({ depth: 0 })))
    expect(warnings).toHaveLength(0)
    expect((svg.match(/<path/g) ?? []).length).toBe(1)
    expect(svg).not.toContain('NaN')
  })

  it('produces NaN-free SVG for normal, deep, and area-less-child extrudes', () => {
    const deep = compileToSvg(docOf(ext({ depth: 0.5 })))
    expect(deep.svg).not.toContain('NaN')
    // a line child encloses no area → warn-and-drop (like a boolean line operand), never NaN
    const line = compileToSvg(docOf(ext({ child: { kind: 'line', a: { x: -0.3, y: 0 }, b: { x: 0.3, y: 0 } } })))
    expect(line.svg).not.toContain('NaN')
    expect(line.warnings.some((w) => w.includes('no geometry'))).toBe(true)
  })

  it('deterministic: same extrude doc → deep-equal resolve() and identical SVG', () => {
    const d = docOf(ext())
    expect(resolve(d)).toEqual(resolve(d))
    expect(compileToSvg(d).svg).toBe(compileToSvg(d).svg)
    // the pure kernel is deep-equal too
    expect(extrudeGeometry(circle, 0.2, 315, FLATTEN_TOL)).toEqual(extrudeGeometry(circle, 0.2, 315, FLATTEN_TOL))
  })

  it('the kernel sweeps a non-empty silhouette; an empty child yields nothing', () => {
    expect(extrudeGeometry(square, 0.2, 315, FLATTEN_TOL).top.length).toBeGreaterThan(0)
    expect(extrudeGeometry(square, 0.2, 315, FLATTEN_TOL).facets.length).toBeGreaterThan(0)
    const empty = extrudeGeometry({ kind: 'line', a: { x: 0, y: 0 }, b: { x: 0.3, y: 0 } }, 0.2, 315, FLATTEN_TOL)
    expect(empty.top).toEqual([])
    expect(empty.facets).toEqual([])
  })
})

describe('extrude — shading discriminator (the light-driven claim)', () => {
  // For a circle the visible facets sample a continuous arc of normals → a clean discriminator.
  // svg fills are [band, ...facets (in geo.facets order), top], so facet fills line up with normals.
  const facetData = (light: { angleDeg: number; intensity?: number }) => {
    const geo = extrudeGeometry(circle, 0.22, 315, FLATTEN_TOL)
    const block = ext({ child: circle, depth: 0.22, angleDeg: 315 })
    const fills = pathFills(compileToSvg(docOf(block, { angleDeg: light.angleDeg, intensity: light.intensity ?? 1, elevation: 45 })).svg)
    const band = oklchLightness(fills[0]!)!
    const top = oklchLightness(fills[fills.length - 1]!)!
    const facetFills = fills.slice(1, -1)
    expect(facetFills.length).toBe(geo.facets.length)
    const t = (light.angleDeg * Math.PI) / 180
    const L = { x: Math.cos(t), y: Math.sin(t) }
    const facets = geo.facets.map((f, i) => ({ dot: f.n[0] * L.x + f.n[1] * L.y, L: oklchLightness(facetFills[i]!)! }))
    return { band, top, facets }
  }

  it('the light-aligned side is strictly lighter than the anti-aligned side (monotone in n·L)', () => {
    const { facets } = facetData({ angleDeg: 0 }) // light → +x
    const aligned = facets.reduce((a, b) => (b.dot > a.dot ? b : a))
    const anti = facets.reduce((a, b) => (b.dot < a.dot ? b : a))
    expect(aligned.L).toBeGreaterThan(anti.L + 1e-3)
  })

  it('the top face is strictly lighter than every side; the band is ≤ every side', () => {
    const { band, top, facets } = facetData({ angleDeg: 0 })
    const maxSide = Math.max(...facets.map((f) => f.L))
    const minSide = Math.min(...facets.map((f) => f.L))
    expect(top).toBeGreaterThan(maxSide + 1e-9)
    expect(band).toBeLessThanOrEqual(minSide + 1e-9)
  })

  it('the brightest side tracks the light: rotating the light flips which facet is lightest', () => {
    const a = facetData({ angleDeg: 0 }) // light → +x (right)
    const b = facetData({ angleDeg: 270 }) // light → −y (down)
    const argmax = (fs: { L: number }[]) => fs.reduce((bi, f, i, arr) => (f.L > arr[bi]!.L ? i : bi), 0)
    expect(argmax(a.facets)).not.toBe(argmax(b.facets))
  })

  it('NEGATIVE CONTROL: intensity=0 collapses the side contrast vs intensity=1 (non-vacuous)', () => {
    const spread = (fs: { L: number }[]) => Math.max(...fs.map((f) => f.L)) - Math.min(...fs.map((f) => f.L))
    const lit = facetData({ angleDeg: 0, intensity: 1 })
    const flat = facetData({ angleDeg: 0, intensity: 0 })
    expect(spread(flat.facets)).toBeLessThan(spread(lit.facets))
  })

  it('NEGATIVE CONTROL: a flat (non-extruded) shape renders exactly one fill lightness', () => {
    const { svg } = compileToSvg(docOf(square))
    const all = [...svg.matchAll(/\bfill="(#[0-9a-fA-F]{6})"/g)].map((m) => m[1]!)
    const Ls = new Set(all.map((f) => oklchLightness(f)!.toFixed(4)))
    expect(Ls.size).toBe(1)
  })
})

describe('extrude — base color resolution', () => {
  it('shades the CHILD fill when the extrude node has none (forgiving authoring)', () => {
    const fills = pathFills(compileToSvg(docOf(ext())).svg) // paint is on the child square
    // blue base ⇒ shades are blue-ish, not the #888888 gray fallback
    for (const f of fills) expect(f.toLowerCase()).not.toBe('#888888')
    expect(oklchLightness(fills[fills.length - 1]!)!).toBeGreaterThan(oklchLightness(fills[0]!)!)
  })

  it('the node fill WINS over the child fill', () => {
    const node = ext({ child: square, paint: { fill: { kind: 'hex', value: '#ff0000' } } })
    const fills = pathFills(compileToSvg(docOf(node)).svg)
    // red base ⇒ top face hue is red-ish (high R channel), not blue
    const top = fills[fills.length - 1]!
    const r = parseInt(top.slice(1, 3), 16)
    const bch = parseInt(top.slice(5, 7), 16)
    expect(r).toBeGreaterThan(bch)
  })

  it('an EXPLICIT none fill on the node still falls through to the child color (not the gray fallback)', () => {
    const node = ext({ child: square, paint: { fill: { kind: 'none' } } })
    const fills = pathFills(compileToSvg(docOf(node)).svg)
    // child is blue ⇒ faces are blue-ish, NOT the #888888 gray fallback (b channel dominates)
    const top = fills[fills.length - 1]!
    const r = parseInt(top.slice(1, 3), 16)
    const bch = parseInt(top.slice(5, 7), 16)
    expect(bch).toBeGreaterThan(r)
  })
})

describe('extrude — concave silhouette (painter order / robustness)', () => {
  // An L-shaped (reflex-cornered) polygon: visible walls can overlap in projection.
  const lShape: Shape = {
    kind: 'polygon',
    points: [
      { x: -0.3, y: -0.3 },
      { x: 0.3, y: -0.3 },
      { x: 0.3, y: 0 },
      { x: 0, y: 0 },
      { x: 0, y: 0.3 },
      { x: -0.3, y: 0.3 },
    ],
    paint: { fill: { kind: 'hex', value: BASE } },
  }
  it('a concave extrude lowers cleanly (NaN-free, >1 path) and is deterministic', () => {
    const d = docOf(ext({ child: lShape, depth: 0.2, angleDeg: 315 }))
    const { svg, warnings } = compileToSvg(d)
    expect(warnings).toHaveLength(0)
    expect(svg).not.toContain('NaN')
    expect((svg.match(/<path/g) ?? []).length).toBeGreaterThan(1)
    expect(compileToSvg(d).svg).toBe(svg) // deterministic painter order
  })
})
