// S4 — envelope warp. A deterministic per-vertex deformation of the WHOLE lowered wordmark (applied
// after the union heal, so the word bends as one piece — unlike onPath's rigid per-glyph placement).
// Proves: bend≈0 is identity (byte-identical); each style deforms in its characteristic direction (arc
// arches, bulge swells the center, flag waves, rise shears); extreme bend stays finite (clamped); it
// composes as a boolean operand; round-trips through MoonXML; and is recursive-schema only.

import { describe, expect, it } from 'vitest'
import { compileToSvg } from '../src/compile/resolve'
import { lowerToRings, FLATTEN_TOL } from '../src/compile/booleans'
import { documentToXml, xmlToDocument } from '../src/ir/xml'
import { validateDocument, documentJsonSchema, documentFlatJsonSchema, DocumentFlatSchema } from '../src/ir/schema'
import type { Document, Shape, WarpStyle } from '../src/ir/types'
import type { MultiPolygon } from 'polygon-clipping'

const INK = { kind: 'hex', value: '#101014' } as const
const docOf = (s: Shape): Document => ({ size: 256, root: { kind: 'group', children: [s] } })
const ot = (content: string, over: Partial<Extract<Shape, { kind: 'outlineText' }>> = {}): Shape => ({
  kind: 'outlineText', at: { x: 0, y: 0 }, content, font: 'grotesk', fontSize: 0.16, anchor: 'middle', paint: { fill: INK }, ...over,
})
const warped = (content: string, style: WarpStyle, bend: number): Shape => ot(content, { warp: { style, bend } })

function verts(mp: MultiPolygon): [number, number][] {
  const out: [number, number][] = []
  for (const poly of mp) for (const ring of poly) for (const [x, y] of ring) out.push([x!, y!])
  return out
}
function bbox(mp: MultiPolygon): { w: number; h: number; minX: number; maxX: number; minY: number; maxY: number } {
  const vs = verts(mp)
  const xs = vs.map((v) => v[0]), ys = vs.map((v) => v[1])
  const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys)
  return { w: maxX - minX, h: maxY - minY, minX, maxX, minY, maxY }
}
const rings = (s: Shape) => lowerToRings(s, FLATTEN_TOL)
const mean = (a: number[]) => a.reduce((s, v) => s + v, 0) / a.length

describe('warp — identity when bend≈0 or absent', () => {
  for (const style of ['arc', 'bulge', 'flag', 'rise'] as WarpStyle[]) {
    it(`style="${style}" bend=0 is byte-identical to no warp`, () => {
      expect(compileToSvg(docOf(warped('ROLLER', style, 0))).svg).toBe(compileToSvg(docOf(ot('ROLLER'))).svg)
    })
  }
})

describe('warp — arc bends the baseline onto an arc', () => {
  const flat = bbox(rings(ot('ARCED')))
  it('a positive bend adds real vertical extent the flat run lacks', () => {
    const a = bbox(rings(warped('ARCED', 'arc', 0.6)))
    expect(a.h).toBeGreaterThan(flat.h + 0.05)
    expect(a.w).toBeGreaterThan(0.1) // still a real band, not collapsed
  })
  it('bend>0 arches ∩ (center rides higher than the ends); the sign matters', () => {
    const a = rings(warped('ARCED', 'arc', 0.6))
    const b = bbox(a)
    const center = verts(a).filter(([x]) => Math.abs(x - (b.minX + b.maxX) / 2) < b.w / 6)
    const edges = verts(a).filter(([x]) => Math.abs(x - (b.minX + b.maxX) / 2) > b.w / 3)
    expect(Math.max(...center.map((v) => v[1]))).toBeGreaterThan(Math.max(...edges.map((v) => v[1])))
    // sign flips the curvature → different geometry
    expect(compileToSvg(docOf(warped('ARCED', 'arc', 0.6))).svg).not.toBe(compileToSvg(docOf(warped('ARCED', 'arc', -0.6))).svg)
  })
})

describe('warp — bulge / flag / rise', () => {
  it('bulge swells the center upward (maxY grows with +bend, shrinks with −bend)', () => {
    const flat = bbox(rings(ot('IIIII')))
    const plus = bbox(rings(warped('IIIII', 'bulge', 0.6)))
    const minus = bbox(rings(warped('IIIII', 'bulge', -0.6)))
    expect(plus.maxY).toBeGreaterThan(flat.maxY + 0.01)
    expect(plus.maxY).toBeGreaterThan(minus.maxY)
  })
  it('flag WAVES (dips BELOW the flat baseline — a shear/rise never does) and differs from rise', () => {
    const flat = bbox(rings(ot('FLAGWAVE')))
    const flag = bbox(rings(warped('FLAGWAVE', 'flag', 0.6)))
    expect(flag.h).toBeGreaterThan(flat.h + 0.02)
    expect(flag.minY).toBeLessThan(flat.minY - 0.01) // the wave troughs dip below; a monotone rise can't
    expect(bbox(rings(warped('FLAGWAVE', 'rise', 0.6))).minY).toBeGreaterThan(flat.minY - 1e-9) // rise only raises
    expect(compileToSvg(docOf(warped('WAVES', 'flag', 0.5))).svg).not.toBe(compileToSvg(docOf(warped('WAVES', 'rise', 0.5))).svg)
  })
  it('rise shears the baseline up toward the right (right-half mass sits higher)', () => {
    const vs = verts(rings(warped('RISE', 'rise', 0.6))) // anchor middle ⇒ cx≈0
    const leftY = vs.filter(([x]) => x < 0).map((v) => v[1])
    const rightY = vs.filter(([x]) => x > 0).map((v) => v[1])
    expect(mean(rightY)).toBeGreaterThan(mean(leftY))
    // a negative bend reverses the tilt
    const vsNeg = verts(rings(warped('RISE', 'rise', -0.6)))
    expect(mean(vsNeg.filter(([x]) => x > 0).map((v) => v[1]))).toBeLessThan(mean(vsNeg.filter(([x]) => x < 0).map((v) => v[1])))
  })
})

describe('warp — geometry-derived baseline (translation-equivariant, anchor-independent)', () => {
  it('the warp tracks the run, not the `at` origin: at-offset output = origin output translated', () => {
    // Proves yb/cx are derived from the run geometry (minY/bbox), NOT from at — so moving `at` just
    // translates the warped result (it doesn't change its shape). This is the fix for the onPath case.
    const o = bbox(rings(ot('ARCED', { warp: { style: 'arc', bend: 0.6 } })))
    const t = bbox(rings(ot('ARCED', { at: { x: 0.3, y: 0.2 }, warp: { style: 'arc', bend: 0.6 } })))
    expect(Math.abs((t.minX - o.minX) - 0.3)).toBeLessThan(1e-9)
    expect(Math.abs((t.maxX - o.maxX) - 0.3)).toBeLessThan(1e-9)
    expect(Math.abs((t.minY - o.minY) - 0.2)).toBeLessThan(1e-9)
    expect(Math.abs(t.h - o.h)).toBeLessThan(1e-9) // identical shape, just moved
  })
  it('arc still arches with anchor="start" (cx ≠ at.x): center rides above the ends', () => {
    const a = rings(ot('ARCED', { anchor: 'start', warp: { style: 'arc', bend: 0.6 } }))
    const b = bbox(a)
    const cx = (b.minX + b.maxX) / 2
    const center = verts(a).filter(([x]) => Math.abs(x - cx) < b.w / 6)
    const edges = verts(a).filter(([x]) => Math.abs(x - cx) > b.w / 3)
    expect(Math.max(...center.map((v) => v[1]))).toBeGreaterThan(Math.max(...edges.map((v) => v[1])))
  })
})

describe('warp — robustness', () => {
  for (const style of ['arc', 'bulge', 'flag', 'rise'] as WarpStyle[]) {
    it(`an out-of-range bend is CLAMPED at the engine (defense in depth) for style="${style}" — finite, = bend 1`, () => {
      // compileToSvg operates on an already-typed Document (no schema gate), so this exercises clampBend.
      // The negative-bulge (factor→0 center collapse) is the most degenerate case — must stay finite.
      const { svg, warnings } = compileToSvg(docOf(warped('BIGWORD', style, 10)))
      expect(svg).toContain('<path')
      expect(svg).not.toContain('NaN')
      expect(svg).not.toContain('Infinity')
      expect(warnings).toEqual([])
      expect(svg).toBe(compileToSvg(docOf(warped('BIGWORD', style, 1))).svg) // clamped to the max
      expect(compileToSvg(docOf(warped('BIGWORD', style, -10))).svg).not.toContain('NaN') // and the min
    })
  }
  it('a single-glyph run warps to finite, non-empty geometry (small W, tight arc radius)', () => {
    const { svg, warnings } = compileToSvg(docOf(warped('O', 'arc', 0.8)))
    expect(svg).toContain('<path')
    expect(svg).not.toContain('NaN')
    expect(warnings).toEqual([])
  })
  it('a whitespace-only run (no geometry) is byte-identical warped vs not — the empty-mp guard holds', () => {
    expect(compileToSvg(docOf(warped('   ', 'arc', 0.6))).svg).toBe(compileToSvg(docOf(ot('   '))).svg)
  })
  it("arc at MAX bend keeps a counter intact (the warp is injective ⇒ no re-union needed)", () => {
    // 'O' is an outer ring + a hole. An injective warp can't fold the hole out of the outer; a self-
    // overlapping (non-injective) warp would. Assert the warped 'O' still has a hole CONTAINED in its
    // outer — the topology survives, which is why glyphRunToMultiPolygon skips a post-warp re-heal.
    const mp = lowerToRings(warped('O', 'arc', 1), FLATTEN_TOL)
    const polyWithHole = mp.find((poly) => poly.length >= 2)
    expect(polyWithHole).toBeDefined()
    const outer = polyWithHole![0]!, hole = polyWithHole![1]!
    const cx = mean(hole.map((p) => p[0]!)), cy = mean(hole.map((p) => p[1]!))
    let inside = false // ray-cast: the hole's centroid must lie within the warped outer ring
    for (let i = 0, j = outer.length - 1; i < outer.length; j = i++) {
      const xi = outer[i]![0]!, yi = outer[i]![1]!, xj = outer[j]![0]!, yj = outer[j]![1]!
      if (yi > cy !== yj > cy && cx < ((xj - xi) * (cy - yi)) / (yj - yi) + xi) inside = !inside
    }
    expect(inside).toBe(true)
  })
  it('composes as a boolean operand (an arc-warped word knocked out of a plate)', () => {
    const cut: Shape = { kind: 'boolean', op: 'subtract', paint: { fill: INK }, children: [
      { kind: 'rect', center: { x: 0, y: 0 }, width: 1.4, height: 0.7, rx: 0.06 },
      warped('CO', 'arc', 0.4),
    ] }
    const { svg, warnings } = compileToSvg(docOf(cut))
    expect(warnings).toEqual([])
    expect(svg).toContain('<path')
    expect(svg).not.toContain('NaN')
  })
  it('warp composes on top of onPath text (no crash, finite)', () => {
    const onPathWarp = ot('CURVE', { fontSize: 0.08, onPath: { commands: [{ op: 'M', to: { x: -0.4, y: 0 } }, { op: 'L', to: { x: 0.4, y: 0 } }] }, warp: { style: 'bulge', bend: 0.4 } })
    const { svg, warnings } = compileToSvg(docOf(onPathWarp))
    expect(warnings).toEqual([])
    expect(svg).not.toContain('NaN')
  })
})

describe('warp — back-compat, codec, schema', () => {
  it('absent warp is byte-identical and carries no <Warp> tag', () => {
    const doc = docOf(ot('Plain'))
    expect(documentToXml(doc)).not.toContain('Warp')
    expect(xmlToDocument(documentToXml(doc))).toEqual(doc)
  })
  it('round-trips the warp through MoonXML (with AND without an onPath sibling)', () => {
    const warpOnly = docOf(warped('ROLLER', 'arc', 0.5))
    const xml = documentToXml(warpOnly)
    expect(xml).toContain('<Warp')
    expect(xml).toContain('style="arc"')
    expect(xml).toContain('bend="0.5"')
    expect(xmlToDocument(xml)).toEqual(warpOnly)

    const both = docOf(ot('EST', { fontSize: 0.08, onPath: { commands: [{ op: 'M', to: { x: -0.4, y: 0 } }, { op: 'L', to: { x: 0.4, y: 0 } }] }, warp: { style: 'flag', bend: 0.3 } }))
    expect(xmlToDocument(documentToXml(both))).toEqual(both)
  })
  it('warp is RECURSIVE-schema only — the flat weak-model schema omits it', () => {
    expect(JSON.stringify(documentFlatJsonSchema())).not.toContain('warp')
    expect(JSON.stringify(documentJsonSchema())).toContain('warp')
    expect(validateDocument(docOf(warped('X', 'bulge', 0.5))).ok).toBe(true)
    expect(DocumentFlatSchema.safeParse(docOf(ot('X'))).success).toBe(true) // flat core (no warp) still valid
    // a bad style is rejected by the recursive validator
    expect(validateDocument(docOf(ot('X', { warp: { style: 'twirl' as WarpStyle, bend: 0.5 } }))).ok).toBe(false)
    // an out-of-range bend FAILS LOUD at validation (bounded like intensity/elevation), not silently clamped
    expect(validateDocument(docOf(warped('X', 'arc', 10))).ok).toBe(false)
    expect(validateDocument(docOf(warped('X', 'arc', -1.5))).ok).toBe(false)
  })
})
