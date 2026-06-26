// Open-stroke geometry module (src/geometry): arc-length sampling, tangent/normal frames, path
// intersection + trim (the TREE3 "bleed" fix), even distribution, and centerline → filled outline.
// All normalized y-up; deterministic. Verifies analytic correctness on straight lines + determinism.

import { describe, it, expect } from 'vitest'
import type { PathCmd } from '../src/ir/types'
import {
  vec,
  sampleAt,
  pointTangentNormal,
  lengthOf,
  bbox,
  segIntersect,
  pathIntersect,
  trimAtIntersection,
  distributeAlong,
  offsetPath,
} from '../src/geometry'

const M = (x: number, y: number): PathCmd => ({ op: 'M', to: { x, y } })
const L = (x: number, y: number): PathCmd => ({ op: 'L', to: { x, y } })
const hLine: PathCmd[] = [M(-0.5, 0), L(0.5, 0)] // length 1, along +x
const vLine: PathCmd[] = [M(0, -0.5), L(0, 0.5)] // length 1, along +y

describe('vec', () => {
  it('perp is the +90° left normal (y-up)', () => {
    const n = vec.perp({ x: 1, y: 0 })
    expect(n.x).toBeCloseTo(0, 12) // -0 is fine; fmt() normalizes it at the emit boundary
    expect(n.y).toBeCloseTo(1, 12)
    expect(vec.normalize({ x: 3, y: 4 })).toEqual({ x: 0.6, y: 0.8 })
    expect(vec.dist({ x: -0.5, y: 0 }, { x: 0.5, y: 0 })).toBe(1)
  })
})

describe('path sampling', () => {
  it('sampleAt is arc-length parameterized (t=0.5 → midpoint)', () => {
    const p = sampleAt(hLine, 0.5)!
    expect(p.x).toBeCloseTo(0, 9)
    expect(p.y).toBeCloseTo(0, 9)
    expect(sampleAt(hLine, 0)!.x).toBeCloseTo(-0.5, 9)
    expect(sampleAt(hLine, 1)!.x).toBeCloseTo(0.5, 9)
  })

  it('returns null off-range', () => {
    expect(sampleAt(hLine, 1.5)).toBeNull()
    expect(sampleAt(hLine, -0.1)).toBeNull()
  })

  it('tangent/normal: +x tangent → left normal +y', () => {
    const f = pointTangentNormal(hLine, 0.5)!
    expect(f.tangent.x).toBeCloseTo(1, 9)
    expect(f.tangent.y).toBeCloseTo(0, 9)
    expect(f.normal.x).toBeCloseTo(0, 9)
    expect(f.normal.y).toBeCloseTo(1, 9)
  })

  it('lengthOf + bbox of a straight line', () => {
    expect(lengthOf(hLine)).toBeCloseTo(1, 9)
    const b = bbox(hLine)!
    expect(b.width).toBeCloseTo(1, 9)
    expect(b.height).toBeCloseTo(0, 9)
  })
})

describe('intersection + trim', () => {
  it('segIntersect finds the crossing point', () => {
    const h = segIntersect({ x: -1, y: 0 }, { x: 1, y: 0 }, { x: 0, y: -1 }, { x: 0, y: 1 })!
    expect(h.point.x).toBeCloseTo(0, 9)
    expect(h.point.y).toBeCloseTo(0, 9)
    expect(h.tA).toBeCloseTo(0.5, 9)
  })

  it('parallel segments → null', () => {
    expect(segIntersect({ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 0, y: 1 }, { x: 1, y: 1 })).toBeNull()
  })

  it('pathIntersect: a horizontal and vertical line cross once at the origin', () => {
    const hits = pathIntersect(hLine, vLine)
    expect(hits.length).toBe(1)
    expect(hits[0]!.point.x).toBeCloseTo(0, 6)
    expect(hits[0]!.point.y).toBeCloseTo(0, 6)
    expect(hits[0]!.sA).toBeCloseTo(0.5, 6)
  })

  it('trimAtIntersection keeps the BEFORE side, stopping AT the crossing (the bleed fix)', () => {
    const trimmed = trimAtIntersection(hLine, vLine, 'before')!
    const last = trimmed[trimmed.length - 1]!
    // ends exactly at the crossing (0,0) — never passes through to +x
    expect(last.op === 'L').toBe(true)
    if (last.op === 'L') {
      expect(last.to.x).toBeCloseTo(0, 6)
      expect(last.to.y).toBeCloseTo(0, 6)
    }
    // every kept point has x ≤ 0 (did not bleed past the crossing)
    for (const c of trimmed) if (c.op === 'M' || c.op === 'L') expect(c.to.x).toBeLessThanOrEqual(1e-6)
  })

  it('no intersection → null (caller keeps the original)', () => {
    expect(trimAtIntersection(hLine, [M(0, 0.4), L(0.5, 0.4)], 'before')).toBeNull()
  })
})

describe('distributeAlong', () => {
  it('inclusive endpoints space evenly with tangent angle 0 on +x line', () => {
    const ps = distributeAlong(hLine, 3, { endpoints: true })
    expect(ps.map((p) => Number(p.at.x.toFixed(6)))).toEqual([-0.5, 0, 0.5])
    for (const p of ps) expect(p.angleDeg).toBeCloseTo(0, 6)
  })

  it('interior placements never touch the ends', () => {
    const ps = distributeAlong(hLine, 3, { endpoints: false })
    expect(ps.map((p) => Number(p.at.x.toFixed(6)))).toEqual([-0.25, 0, 0.25])
  })

  it('tangent angle on a +y line is 90°', () => {
    const ps = distributeAlong(vLine, 1)
    expect(ps[0]!.angleDeg).toBeCloseTo(90, 4)
  })
})

describe('offsetPath (centerline → outline)', () => {
  it('butt-cap stroke of a straight line is a width×length rectangle', () => {
    const out = offsetPath(hLine, 0.05, { cap: 'butt' })
    expect(out[out.length - 1]!.op).toBe('Z') // closed outline
    const b = bbox(out)!
    expect(b.width).toBeCloseTo(1.0, 6) // butt caps don't extend the length
    expect(b.height).toBeCloseTo(0.1, 6) // 2·delta
  })

  it('round caps extend the length by delta at each end', () => {
    const b = bbox(offsetPath(hLine, 0.05, { cap: 'round' }))!
    expect(b.width).toBeCloseTo(1.1, 4)
    expect(b.height).toBeCloseTo(0.1, 4)
  })

  it('is deterministic (byte-identical commands across runs)', () => {
    const a = offsetPath(hLine, 0.04, { cap: 'round' })
    const c = offsetPath(hLine, 0.04, { cap: 'round' })
    expect(JSON.stringify(a)).toBe(JSON.stringify(c))
  })

  it('zero / negative width yields nothing', () => {
    expect(offsetPath(hLine, 0)).toEqual([])
    expect(offsetPath(hLine, -1)).toEqual([])
  })

  it('CLOSED input is offset as a region (grows by 2·delta per side), join threaded', () => {
    const sq: PathCmd[] = [M(-0.25, -0.25), L(0.25, -0.25), L(0.25, 0.25), L(-0.25, 0.25), { op: 'Z' }]
    const out = offsetPath(sq, 0.05, { join: 'miter' })
    expect(out[out.length - 1]!.op).toBe('Z')
    const b = bbox(out)!
    expect(b.width).toBeCloseTo(0.6, 4) // 0.5 + 2·0.05
    expect(b.height).toBeCloseTo(0.6, 4)
    // the join arg is actually threaded: round vs miter differ at the corners
    expect(JSON.stringify(offsetPath(sq, 0.05, { join: 'round' }))).not.toBe(JSON.stringify(out))
  })

  it('a concave open polyline heals to a single closed ring (self-overlap union), deterministic', () => {
    const vee: PathCmd[] = [M(-0.3, 0), L(0, 0.2), L(0.3, 0)]
    const a = offsetPath(vee, 0.06)
    const c = offsetPath(vee, 0.06)
    expect(a.length).toBeGreaterThan(3)
    expect(a[a.length - 1]!.op).toBe('Z')
    expect(JSON.stringify(a)).toBe(JSON.stringify(c)) // heal is deterministic
  })

  it('square caps differ from round caps (both extend the length, different corners)', () => {
    const sq = offsetPath(hLine, 0.05, { cap: 'square' })
    const rd = offsetPath(hLine, 0.05, { cap: 'round' })
    expect(bbox(sq)!.width).toBeCloseTo(1.1, 4)
    expect(JSON.stringify(sq)).not.toBe(JSON.stringify(rd))
  })

  it('clean:false skips the heal (raw ring differs from the unioned default)', () => {
    const raw = offsetPath(hLine, 0.05, { clean: false })
    const def = offsetPath(hLine, 0.05)
    expect(raw.length).toBeGreaterThan(3)
    expect(JSON.stringify(raw)).not.toBe(JSON.stringify(def))
  })

  it('an OPEN first subpath is NOT dropped when a later subpath is closed (subpath-scoped close test)', () => {
    const mixed: PathCmd[] = [M(0, 0), L(1, 0), M(2, 2), L(3, 2), L(3, 3), { op: 'Z' }]
    expect(offsetPath(mixed, 0.05).length).toBeGreaterThan(0) // strokes the open first subpath, not []
  })

  it('a collinear hairpin still produces a stroke (degenerate closed → open fallback)', () => {
    expect(offsetPath([M(0, 0), L(1, 0), L(0, 0)], 0.1).length).toBeGreaterThan(0)
  })

  it('never throws on non-finite geometry — degrades to []', () => {
    expect(() => offsetPath([M(0, 0), L(Infinity, 0)], 0.05)).not.toThrow()
    expect(Array.isArray(offsetPath([M(0, 0), L(Infinity, 0)], 0.05))).toBe(true)
  })
})

describe('trimAtIntersection — after branch + multi-crossing order', () => {
  it("keep:'after' returns the segment past the crossing (M at the hit, all x ≥ 0)", () => {
    const after = trimAtIntersection(hLine, vLine, 'after')!
    expect(after[0]!.op).toBe('M')
    if (after[0]!.op === 'M') {
      expect(after[0]!.to.x).toBeCloseTo(0, 6)
    }
    for (const c of after) if (c.op === 'M' || c.op === 'L') expect(c.to.x).toBeGreaterThanOrEqual(-1e-6)
  })

  it('multiple crossings are returned sorted by sA; trim cuts at the FIRST', () => {
    // a single-subpath zig-zag that crosses the vertical line (x=0) twice (pathIntersect reads subpath 0)
    const zig: PathCmd[] = [M(-0.3, -0.2), L(0.3, 0.1), L(-0.3, 0.3)]
    const hits = pathIntersect(zig, vLine)
    expect(hits.length).toBe(2)
    expect(hits[0]!.sA).toBeLessThan(hits[1]!.sA) // ascending arc-length order
    expect(hits[0]!.point.x).toBeCloseTo(0, 6)
    expect(hits[0]!.point.y).toBeCloseTo(-0.05, 4) // first crossing is on the first leg (lower)
    const before = trimAtIntersection(zig, vLine, 'before')!
    const last = before[before.length - 1]!
    if (last.op === 'L') expect(last.to.y).toBeCloseTo(-0.05, 4) // cut at the FIRST hit, not the second
  })
})

describe('distributeAlong — edge semantics', () => {
  it('n=1 always returns the midpoint (endpoints flag ignored)', () => {
    const p = distributeAlong(hLine, 1, { endpoints: true })
    expect(p.length).toBe(1)
    expect(p[0]!.at.x).toBeCloseTo(0, 6)
  })
  it('n≤0 or a zero-length path yields []', () => {
    expect(distributeAlong(hLine, 0)).toEqual([])
    expect(distributeAlong(hLine, -3)).toEqual([])
    expect(distributeAlong([M(0.2, 0.2), L(0.2, 0.2)], 4)).toEqual([])
  })
  it('startOffset trims the spacing span from the start', () => {
    const p = distributeAlong(hLine, 3, { startOffset: 0.25, endpoints: true })
    expect(p[0]!.at.x).toBeCloseTo(-0.25, 6) // start shifted in by 0.25·length
    expect(p[2]!.at.x).toBeCloseTo(0.5, 6) // end unchanged
  })
})
