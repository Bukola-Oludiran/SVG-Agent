// The glyph engine (src/type/glyphs.ts) — the keystone primitive of "type IS geometry". Proves the
// y-up coordinate decision, determinism, the UNION heal (multi-glyph words don't hollow), counter
// holes, and the vendored-font byte hashes (the determinism guard).

import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { glyphRunToMultiPolygon, layoutRun } from '../src/type/glyphs'
import { FONT_SHA256 } from '../src/type/fonts/manifest'
import type { MultiPolygon } from 'polygon-clipping'

const AT = { x: 0, y: 0 }
const OPTS = { fontSize: 0.4 } as const

function bbox(mp: MultiPolygon): { minX: number; minY: number; maxX: number; maxY: number } {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity
  for (const poly of mp) for (const ring of poly) for (const [x, y] of ring) {
    minX = Math.min(minX, x!); minY = Math.min(minY, y!)
    maxX = Math.max(maxX, x!); maxY = Math.max(maxY, y!)
  }
  return { minX, minY, maxX, maxY }
}

function pointInRing(px: number, py: number, r: number[][]): boolean {
  let inside = false
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const xi = r[i]![0]!, yi = r[i]![1]!, xj = r[j]![0]!, yj = r[j]![1]!
    if (yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) inside = !inside
  }
  return inside
}

/** Is (px,py) inside the filled region: inside some polygon's outer ring and none of its holes. */
function inMP(mp: MultiPolygon, px: number, py: number): boolean {
  for (const poly of mp) {
    if (pointInRing(px, py, poly[0]!)) {
      const inHole = poly.slice(1).some((h) => pointInRing(px, py, h))
      if (!inHole) return true
    }
  }
  return false
}

describe('glyph engine — coordinates + determinism', () => {
  it('raw glyph commands are y-UP: "F" sits ON the baseline, "p" hangs BELOW it (no flip)', () => {
    const f = bbox(glyphRunToMultiPolygon('F', 'grotesk', AT, OPTS).mp)
    const p = bbox(glyphRunToMultiPolygon('p', 'grotesk', AT, OPTS).mp)
    expect(f.maxY).toBeGreaterThan(0) // ascender above baseline
    expect(f.minY).toBeGreaterThan(-0.01) // 'F' has no descender → rests on y≈0 (would be <0 if flipped)
    expect(p.minY).toBeLessThan(-0.01) // 'p' descender drops below the baseline (would be >0 if flipped)
  })

  it('is deterministic: same args → deep-equal MultiPolygon', () => {
    const a = glyphRunToMultiPolygon('Sanji', 'grotesk', AT, OPTS)
    const b = glyphRunToMultiPolygon('Sanji', 'grotesk', AT, OPTS)
    expect(a).toEqual(b)
  })

  it('tracking pushes glyphs apart monotonically', () => {
    const o0 = layoutRun('AV', 'grotesk', { fontSize: 0.4, tracking: 0 })
    const o1 = layoutRun('AV', 'grotesk', { fontSize: 0.4, tracking: 0.05 })
    expect(o1[1]!.originX).toBeGreaterThan(o0[1]!.originX) // 2nd glyph starts further right
  })
})

describe('glyph engine — the union heal (multi-glyph correctness)', () => {
  it('"AB" stays TWO solid letters (not hollowed) with the right counter-holes', () => {
    const { mp } = glyphRunToMultiPolygon('AB', 'grotesk', AT, OPTS)
    // Two disjoint letters → two polygons. The single-outer-rest-holes bug would yield 1 polygon
    // with B punched out as a hole; the union heal + even-odd nesting keeps both as solids.
    expect(mp.length).toBe(2)
    // A has 1 counter, B has 2 → hole-counts {1,2} (each polygon = [outer, ...holes]).
    const holeCounts = mp.map((poly) => poly.length - 1).sort()
    expect(holeCounts).toEqual([1, 2])
    // Both outer rings are real positive-area solids (not reversed into holes).
    for (const poly of mp) expect(poly[0]!.length).toBeGreaterThanOrEqual(3)
  })

  it('"O" is a donut: one polygon, one hole, the center is NOT ink', () => {
    const r = glyphRunToMultiPolygon('O', 'grotesk', AT, OPTS)
    expect(r.mp.length).toBe(1)
    expect(r.mp[0]!.length).toBe(2) // outer + one counter hole
    const c = bbox(r.mp)
    const cx = (c.minX + c.maxX) / 2, cy = (c.minY + c.maxY) / 2
    expect(inMP(r.mp, cx, cy)).toBe(false) // center sits in the counter → background
  })

  it('"li" keeps BOTH the i-dot and stems as separate solids (disjoint bodies, not holes)', () => {
    const { mp } = glyphRunToMultiPolygon('li', 'grotesk', AT, OPTS)
    // 'l' is one body; 'i' is two disjoint bodies (dot + stem). All are positive solids — the
    // "largest=outer, rest=holes" heuristic would turn the dot/stem into holes.
    const outerAreas = mp.map((poly) => {
      const r = poly[0]!
      let a = 0
      for (let k = 0; k < r.length; k++) { const n = r[(k + 1) % r.length]!; a += r[k]![0]! * n[1]! - n[0]! * r[k]![1]! }
      return Math.abs(a / 2)
    })
    expect(mp.length).toBeGreaterThanOrEqual(3) // l + i-stem + i-dot, all solids
    expect(outerAreas.every((a) => a > 0)).toBe(true)
  })

  it('every family loads and outlines a word (the full vendored 4-face kit)', () => {
    for (const font of ['grotesk', 'serif', 'mono', 'display'] as const) {
      const { mp } = glyphRunToMultiPolygon('Go', font, AT, OPTS)
      expect(mp.length).toBeGreaterThan(0)
      expect(bbox(mp).maxY).toBeGreaterThan(0)
    }
  })
})

describe('glyph engine — determinism guard', () => {
  it('vendored font bytes match the manifest sha256 (an accidental swap fails loud)', () => {
    for (const [file, expected] of Object.entries(FONT_SHA256)) {
      const bytes = readFileSync(new URL(`../src/type/fonts/${file}`, import.meta.url))
      expect(createHash('sha256').update(bytes).digest('hex')).toBe(expected)
    }
  })
})
