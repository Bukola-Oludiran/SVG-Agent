import { describe, it, expect } from 'vitest'
import type { Document, Shape } from '../src/ir/types'
import { compositionReport, compositionSummary, fitToFrame } from '../src/design/critique'
import { compileToSvg } from '../src/compile/resolve'

const ink = { kind: 'hex' as const, value: '#111111' }
const doc = (children: Shape[]): Document => ({ size: 256, background: { kind: 'hex', value: '#ffffff' }, root: { kind: 'group', children } })

describe('B5 compositionReport — deterministic aesthetics signal', () => {
  it('a centred mark reads as balanced (centroid ≈ origin)', () => {
    const r = compositionReport(doc([{ kind: 'circle', center: { x: 0, y: 0 }, r: 0.4, paint: { fill: ink } }]))
    expect(r.balanced).toBe(true)
    expect(r.balanceOffset).toBeLessThan(0.05)
    expect(r.leftRight).toBeLessThan(0.05)
    expect(r.coverage).toBeGreaterThan(0.1)
  })

  // The falsifiable discriminator: a lopsided composition MUST be flagged, with a recentre note.
  it('a corner-weighted mark is flagged UNBALANCED toward that corner', () => {
    const r = compositionReport(doc([{ kind: 'circle', center: { x: 0.55, y: 0.55 }, r: 0.25, paint: { fill: ink } }]))
    expect(r.balanced).toBe(false)
    expect(r.balanceOffset).toBeGreaterThan(0.4)
    expect(r.centroid.x).toBeGreaterThan(0.3) // mass to the right ...
    expect(r.centroid.y).toBeGreaterThan(0.3) // ... and up (y-up)
    expect(r.notes.some((n) => /recentre/i.test(n))).toBe(true)
  })

  it('discriminates: the centred mark scores better than the lopsided one on balanceOffset', () => {
    const centred = compositionReport(doc([{ kind: 'circle', center: { x: 0, y: 0 }, r: 0.4, paint: { fill: ink } }]))
    const lopsided = compositionReport(doc([{ kind: 'circle', center: { x: 0.55, y: 0.55 }, r: 0.25, paint: { fill: ink } }]))
    expect(centred.balanceOffset).toBeLessThan(lopsided.balanceOffset)
  })

  it('flags a missing weight hierarchy (one stroke weight across many stroked elements)', () => {
    const many: Shape[] = Array.from({ length: 5 }, (_, i) => ({ kind: 'circle', center: { x: -0.4 + i * 0.2, y: 0 }, r: 0.08, paint: { stroke: ink, strokeWidth: 0.01, fill: { kind: 'none' } } }))
    const flat = compositionReport(doc(many))
    expect(flat.weightTiers).toBe(1)
    expect(flat.hasWeightHierarchy).toBe(false)
    expect(flat.notes.some((n) => /weight hierarchy/i.test(n))).toBe(true)
    // add a heavier frame → a second tier → hierarchy satisfied
    const tiered = compositionReport(doc([...many, { kind: 'circle', center: { x: 0, y: 0 }, r: 0.6, paint: { stroke: ink, strokeWidth: 0.02, fill: { kind: 'none' } } }]))
    expect(tiered.weightTiers).toBe(2)
    expect(tiered.hasWeightHierarchy).toBe(true)
  })

  it('flat-fill marks do not get a spurious weight-hierarchy complaint', () => {
    const r = compositionReport(doc([{ kind: 'circle', center: { x: 0, y: 0 }, r: 0.5, paint: { fill: ink } }, { kind: 'rect', center: { x: 0, y: 0 }, width: 0.2, height: 0.2, paint: { fill: { kind: 'hex', value: '#fff' } } }]))
    expect(r.hasWeightHierarchy).toBe(true) // no strokes → no tier requirement
    expect(r.notes.some((n) => /weight hierarchy/i.test(n))).toBe(false)
  })

  it('flags a tiny mark as under-scaled', () => {
    const r = compositionReport(doc([{ kind: 'circle', center: { x: 0, y: 0 }, r: 0.05, paint: { fill: ink } }]))
    expect(r.coverage).toBeLessThan(0.03)
    expect(r.notes.some((n) => /small/i.test(n))).toBe(true)
  })

  it('counts BLACK ink on a transparent (no-background) canvas — the forced-white-bg fix', () => {
    const transparent: Document = { size: 256, root: { kind: 'group', children: [{ kind: 'circle', center: { x: 0, y: 0 }, r: 0.4, paint: { fill: { kind: 'hex', value: '#000000' } } }] } }
    const r = compositionReport(transparent)
    expect(r.coverage).toBeGreaterThan(0.1) // black ink is measured, not dropped as background
    expect(r.balanced).toBe(true)
  })

  it('is deterministic (same doc → identical report)', () => {
    const d = doc([{ kind: 'circle', center: { x: 0.1, y: -0.1 }, r: 0.3, paint: { fill: ink } }])
    expect(JSON.stringify(compositionReport(d))).toBe(JSON.stringify(compositionReport(d)))
  })

  // The bug fix: a light mark on a DARK brand background must measure the MARK, not the full-frame
  // background fill. Before the detectBackground fix this reported coverage ≈ 1.0 → false "over-scaled".
  it('measures the mark, not the brand background (dark-bg logo is not 100% coverage)', () => {
    const dark: Document = {
      size: 256,
      background: { kind: 'hex', value: '#0a0a0a' },
      root: { kind: 'group', children: [{ kind: 'circle', center: { x: 0, y: 0 }, r: 0.2, paint: { fill: { kind: 'hex', value: '#f5f5f5' } } }] },
    }
    const r = compositionReport(dark)
    expect(r.coverage).toBeLessThan(0.3) // the small mark, NOT the ~1.0 of the background fill
    expect(r.notes.some((n) => /breathing room|>60%|heavy/i.test(n))).toBe(false)
  })

  it('fitToFrame reframes an under-scaled mark to fill the canvas (zooms the viewBox in)', () => {
    const dark: Document = {
      size: 256,
      background: { kind: 'hex', value: '#0a0a0a' },
      root: { kind: 'group', children: [{ kind: 'circle', center: { x: 0, y: 0 }, r: 0.15, paint: { fill: { kind: 'hex', value: '#f5f5f5' } } }] },
    }
    const { svg } = compileToSvg(dark)
    const fitted = fitToFrame(svg)
    const side = (s: string) => parseFloat(s.match(/viewBox="-?[\d.]+ -?[\d.]+ (-?[\d.]+) /)![1]!)
    expect(side(fitted)).toBeLessThan(side(svg)) // zoomed in → mark fills more of the frame
    const after = compositionReport({ ...dark }) // sanity: report still works post-change
    expect(after.coverage).toBeGreaterThan(0)
  })

  it('compositionSummary renders the numbers for the critic prompt', () => {
    const s = compositionSummary(compositionReport(doc([{ kind: 'circle', center: { x: 0.55, y: 0.55 }, r: 0.25, paint: { fill: ink } }])))
    expect(s).toMatch(/MEASURED COMPOSITION/)
    expect(s).toMatch(/UNBALANCED/)
  })
})
