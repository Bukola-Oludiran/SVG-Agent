import { describe, expect, it } from 'vitest'
import { compose, scale, IDENT, type Mat, type Vec2 } from '../src/coords/mat'
import {
  cosets,
  reflectLine,
  glide,
  WALLPAPER_GROUPS,
  WALLPAPER_ORDER,
  type WallpaperGroup,
} from '../src/coords/wallpaper'

// A representative cell basis per group's lattice family (the author supplies these; the closure
// property must hold for them). Hex uses a 120° basis; cm/cmm a primitive rhombic basis.
const BASIS: Record<WallpaperGroup, { v1: Vec2; v2: Vec2 }> = (() => {
  const rect = { v1: { x: 2, y: 0 }, v2: { x: 0, y: 2 } }
  const hex = { v1: { x: 2, y: 0 }, v2: { x: -1, y: Math.sqrt(3) } }
  const rhombic = { v1: { x: 1, y: 1 }, v2: { x: 1, y: -1 } }
  const oblique = { v1: { x: 2, y: 0 }, v2: { x: 0, y: 2 } } // p1/p2 close for any basis; use rect
  const fam: Record<WallpaperGroup, { v1: Vec2; v2: Vec2 }> = {
    p1: oblique, p2: oblique,
    pm: rect, pg: rect, pmm: rect, pmg: rect, pgg: rect,
    cm: rhombic, cmm: rhombic,
    p4: rect, p4m: rect, p4g: rect,
    p3: hex, p3m1: hex, p31m: hex, p6: hex, p6m: hex,
  }
  return fam
})()

const EPS = 1e-6
const round = (n: number): number => Math.round(n / EPS) * EPS
// Reduce a translation (e,f) to its fractional lattice coordinate in basis (v1,v2), each mod 1 → [-0.5,0.5).
function fracInBasis(e: number, f: number, v1: Vec2, v2: Vec2): [number, number] {
  const det = v1.x * v2.y - v2.x * v1.y
  const a = (e * v2.y - v2.x * f) / det
  const b = (v1.x * f - e * v1.y) / det
  const frac = (x: number): number => {
    let r = x - Math.round(x)
    if (Math.abs(r - 0.5) < EPS || Math.abs(r + 0.5) < EPS) r = -0.5 // canonicalize the ±0.5 tie
    return round(r)
  }
  return [frac(a), frac(b)]
}
// Signature = exact linear part + fractional lattice translation (so two cosets that differ only by a
// lattice vector collapse to the same signature — the quotient element).
function sig(m: Mat, v1: Vec2, v2: Vec2): string {
  const [fa, fb] = fracInBasis(m[4], m[5], v1, v2)
  return `${round(m[0])},${round(m[1])},${round(m[2])},${round(m[3])}|${fa},${fb}`
}

describe('wallpaper group table — correctness (the whole game)', () => {
  it('there are exactly 17 groups with the canonical coset counts', () => {
    expect(WALLPAPER_GROUPS).toHaveLength(17)
    for (const g of WALLPAPER_GROUPS) {
      const { v1, v2 } = BASIS[g]
      expect(cosets(g, v1, v2)).toHaveLength(WALLPAPER_ORDER[g])
    }
  })

  it('every group is CLOSED modulo the lattice: g∘p ∈ P (mod lattice) for all cosets g,p — all 17', () => {
    for (const g of WALLPAPER_GROUPS) {
      const { v1, v2 } = BASIS[g]
      const P = cosets(g, v1, v2)
      const sigs = new Set(P.map((m) => sig(m, v1, v2)))
      // the quotient must have exactly |P| distinct elements (no two cosets coincide mod lattice)
      expect(sigs.size).toBe(P.length)
      for (const a of P) {
        for (const b of P) {
          const composed = compose(a, b)
          expect(sigs.has(sig(composed, v1, v2)), `${g}: composition left the group`).toBe(true)
        }
      }
    }
  })

  it('NEGATIVE CONTROL: a hand-broken p4 (missing r180/r270) is NOT closed (the test is non-vacuous)', () => {
    const { v1, v2 } = BASIS.p4
    const broken: Mat[] = [IDENT, compose(scale(1, 1))] // {I, I} — drop the rotations
    const sigs = new Set(broken.map((m) => sig(m, v1, v2)))
    // p4's generator r90 takes a member out of this broken set
    const r90 = cosets('p4', v1, v2)[1]!
    let escaped = false
    for (const m of broken) if (!sigs.has(sig(compose(r90, m), v1, v2))) escaped = true
    expect(escaped).toBe(true)
  })

  it('GLIDE squares to a lattice vector for pg/pmg/pgg/p4g', () => {
    for (const g of ['pg', 'pmg', 'pgg', 'p4g'] as WallpaperGroup[]) {
      const { v1, v2 } = BASIS[g]
      const P = cosets(g, v1, v2)
      for (const m of P) {
        const det = m[0] * m[3] - m[1] * m[2]
        if (det < 0 && (Math.abs(m[4]) > EPS || Math.abs(m[5]) > EPS)) {
          // a reflection with a nonzero translation = a glide (or off-axis mirror); its square must be
          // a pure lattice vector (identity linear part + integer lattice translation).
          const sq = compose(m, m)
          expect(round(sq[0])).toBe(1)
          expect(round(sq[3])).toBe(1)
          expect(round(sq[1])).toBe(0)
          expect(round(sq[2])).toBe(0)
          const [fa, fb] = fracInBasis(sq[4], sq[5], v1, v2)
          expect(Math.abs(fa)).toBeLessThan(1e-4)
          expect(Math.abs(fb)).toBeLessThan(1e-4)
        }
      }
    }
  })

  it('pg/pgg are PURE-GLIDE groups (NO mirror line) and p4g contains a genuine glide (label guards)', () => {
    const isReflection = (m: Mat): boolean => m[0] * m[3] - m[1] * m[2] < 0
    // A reflection's square has identity linear part; its RAW translation is (0,0) for a true mirror
    // (incl. offset mirrors) and a NON-ZERO lattice vector for a genuine glide.
    const isGlide = (m: Mat): boolean => {
      const sq = compose(m, m)
      return Math.abs(sq[4]) > EPS || Math.abs(sq[5]) > EPS
    }
    for (const g of ['pg', 'pgg'] as WallpaperGroup[]) {
      const { v1, v2 } = BASIS[g]
      const refl = cosets(g, v1, v2).filter(isReflection)
      expect(refl.length).toBeGreaterThan(0)
      for (const m of refl) expect(isGlide(m), `${g} has a pure mirror line → mislabeled (likely pmg)`).toBe(true)
    }
    // p4g must contain at least one genuine glide (this is what distinguishes it from p4m, all-mirrors).
    const { v1, v2 } = BASIS.p4g
    expect(cosets('p4g', v1, v2).filter(isReflection).some(isGlide)).toBe(true)
    // p4m's reflections are ALL true mirrors (none is a glide).
    const p4m = BASIS.p4m
    expect(cosets('p4m', p4m.v1, p4m.v2).filter(isReflection).every((m) => !isGlide(m))).toBe(true)
  })

  it('p3m1 ≠ p31m: both pass closure but their reflection sets DIFFER (silent-swap guard)', () => {
    const { v1, v2 } = BASIS.p3m1
    const refl = (g: WallpaperGroup): Set<string> =>
      new Set(cosets(g, v1, v2).filter((m) => m[0] * m[3] - m[1] * m[2] < 0).map((m) => sig(m, v1, v2)))
    const a = refl('p3m1')
    const b = refl('p31m')
    expect(a.size).toBe(3)
    expect(b.size).toBe(3)
    // the two reflection-axis families must not coincide
    expect([...a].some((s) => !b.has(s))).toBe(true)
  })

  it('reflectLine: θ=0 is scale(1,-1), θ=90 is scale(-1,1); it is an involution with det -1', () => {
    const e = (m: Mat, n: Mat) => m.every((v, i) => Math.abs(v - n[i]!) < EPS)
    expect(e(reflectLine(0), scale(1, -1))).toBe(true)
    expect(e(reflectLine(90), scale(-1, 1))).toBe(true)
    for (const t of [17, 33, 120]) {
      const r = reflectLine(t)
      expect(r[0] * r[3] - r[1] * r[2]).toBeCloseTo(-1, 9)
      expect(e(compose(r, r), IDENT)).toBe(true)
    }
  })

  it('determinism: cosets() returns deep-equal Mat[] across calls', () => {
    const { v1, v2 } = BASIS.p6m
    expect(cosets('p6m', v1, v2)).toEqual(cosets('p6m', v1, v2))
    void glide
  })
})
