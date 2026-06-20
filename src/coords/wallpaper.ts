// The 17 plane crystallographic (wallpaper) symmetry groups, as data. A wallpaper group is one new
// SymmetryOp arm whose symmetryInstances() returns Mat[] = (the group's unit-cell point isometries =
// "cosets") × (a rows×cols translation lattice over the basis (v1,v2)). This module is the SINGLE
// source of the group table + the reflection/glide helpers, imported by BOTH resolve.ts AND
// booleans.ts (so the boolean kernel's independent symmetryMats copy can't silently drift to [IDENT]).
//
// Pure + deterministic (no Date/Math.random). Helpers are LOCAL (not re-exported from mat.ts, which
// stays byte-identical). Coords: normalized center-origin y-up; compose(...)'s LAST arg applies first.

import { type Mat, type Vec2, IDENT, compose, rotate, rotateAround, scale, translate } from './mat'

export type WallpaperGroup =
  | 'p1' | 'p2' | 'pm' | 'pg' | 'cm' | 'pmm' | 'pmg' | 'pgg' | 'cmm'
  | 'p4' | 'p4m' | 'p4g' | 'p3' | 'p3m1' | 'p31m' | 'p6' | 'p6m'

export interface Cell {
  a: Vec2
  b: Vec2
}

export const WALLPAPER_GROUPS: readonly WallpaperGroup[] = [
  'p1', 'p2', 'pm', 'pg', 'cm', 'pmm', 'pmg', 'pgg', 'cmm', 'p4', 'p4m', 'p4g', 'p3', 'p3m1', 'p31m', 'p6', 'p6m',
]

/** Canonical order (number of unit-cell cosets) per group — the count invariant. */
export const WALLPAPER_ORDER: Record<WallpaperGroup, number> = {
  p1: 1, p2: 2, pm: 2, pg: 2, cm: 2, pmm: 4, pmg: 4, pgg: 4, cmm: 4,
  p4: 4, p4m: 8, p4g: 8, p3: 3, p3m1: 6, p31m: 6, p6: 6, p6m: 12,
}

// ── master isometry helpers ────────────────────────────────────────────────────────
/** Reflection across a line through the origin at angle `theta` (deg, y-up). det=-1; involution.
 * θ=0 → scale(1,-1) (across the x-axis); θ=90 → scale(-1,1) (across the y-axis). */
export function reflectLine(theta: number): Mat {
  return compose(rotate(2 * theta), scale(1, -1))
}
/** Reflection across a line at angle `theta` through point `p`. */
export function reflectAround(theta: number, p: Vec2): Mat {
  return compose(translate(p.x, p.y), reflectLine(theta), translate(-p.x, -p.y))
}
/** Glide reflection: reflect across the line through origin at `theta`, then translate by `t`
 * (which the callers pass as HALF a lattice vector parallel to the axis, so glide∘glide = translate(2t)
 * = a pure lattice vector). */
export function glide(t: Vec2, theta: number): Mat {
  return compose(translate(t.x, t.y), reflectLine(theta))
}
const half = (v: Vec2): Vec2 => ({ x: v.x / 2, y: v.y / 2 })

/** The lattice basis for a group from the authored cell. The author supplies the two basis vectors
 * directly (incl. the primitive-rhombic basis for cm/cmm and the 120° basis for the hex groups), so
 * this is identity today; kept as a seam for per-family derivation/validation later. */
export function latticeBasis(_group: WallpaperGroup, cell: Cell): { v1: Vec2; v2: Vec2 } {
  return { v1: cell.a, v2: cell.b }
}

/** Per-group GENERATORS (a small set whose closure mod lattice is the unit-cell coset list). Listing
 * generators is far less error-prone than hand-listing every coset; closeGroup() then computes the
 * full group deterministically + provably-closed. Offsets are DERIVED from the basis (v1,v2). */
function generators(group: WallpaperGroup, v1: Vec2, v2: Vec2): Mat[] {
  const gx = half(v1) // half-step along v1 (glide along the v1 axis, θ=0)
  const gy = half(v2) // half-step along v2 (glide along the v2 axis, θ=90)
  switch (group) {
    case 'p1':
      return []
    case 'p2':
      return [rotate(180)]
    case 'pm':
      return [scale(-1, 1)] // vertical mirror
    case 'pg':
      return [glide(gy, 90)] // vertical glide
    case 'cm':
      return [reflectLine(0)] // mirror along the centered-cell axis (primitive rhombic basis)
    case 'pmm':
      return [scale(-1, 1), scale(1, -1)]
    case 'pmg':
      // A vertical mirror + a half-turn OFF the mirror line (at quarter-v1); their product is the glide.
      return [scale(-1, 1), rotateAround(180, { x: v1.x / 4, y: v1.y / 4 })]
    case 'pgg':
      // TWO perpendicular glides (NO mirrors); the half-turn emerges as their product. (Generating from
      // [r180, one glide] instead produces a TRUE mirror line — that is pmg, not pgg.)
      return [glide(gx, 0), glide(gy, 90)]
    case 'cmm':
      return [reflectLine(0), reflectLine(90)] // two mirrors on the rhombic basis ⇒ + the half-turn
    case 'p4':
      return [rotate(90)]
    case 'p4m':
      return [rotate(90), reflectLine(0)] // C4 + a mirror ⇒ D4 (true mirrors)
    case 'p4g':
      // C4 + a DIAGONAL glide (along (v1+v2)/2 at 45°; glide²=v1+v2=lattice). A through-origin axis
      // glide would create half-axis translations and blow the order to 16; the diagonal glide closes
      // at the canonical order 8 and is a genuine glide (det −1, along-axis translation) → p4g, not p4m.
      return [rotate(90), glide({ x: (v1.x + v2.x) / 2, y: (v1.y + v2.y) / 2 }, 45)]
    case 'p3':
      return [rotate(120)]
    case 'p3m1':
      return [rotate(120), reflectLine(90)] // mirror axis ⟂ v1
    case 'p31m':
      return [rotate(120), reflectLine(0)] // mirror axis ‖ v1
    case 'p6':
      return [rotate(60)]
    case 'p6m':
      return [rotate(60), reflectLine(0)]
  }
}

/** Reduce a Mat's translation into the fundamental cell (fractional lattice coords), keeping the
 * linear part exact — the canonical representative of its coset mod the lattice. */
function reduceToCell(m: Mat, v1: Vec2, v2: Vec2): Mat {
  const det = v1.x * v2.y - v2.x * v1.y
  if (Math.abs(det) < 1e-12) return m // degenerate (collinear/zero-area) basis → no reduction, never NaN
  const a = (m[4] * v2.y - v2.x * m[5]) / det
  const b = (v1.x * m[5] - m[4] * v1.y) / det
  const fa = a - Math.floor(a + 1e-9)
  const fb = b - Math.floor(b + 1e-9)
  return [m[0], m[1], m[2], m[3], fa * v1.x + fb * v2.x, fa * v1.y + fb * v2.y]
}
function matKey(m: Mat): string {
  const r = (n: number) => Math.round(n / 1e-6) * 1e-6
  return m.map(r).join(',')
}

/** The unit-cell coset list = the closure of the group's generators modulo the lattice. Deterministic
 * (BFS in a fixed generator order); guaranteed finite for valid wallpaper generators (capped at 64 as
 * a safety net — a correct group is ≤12). The closure-mod-lattice test is the correctness gate. */
export function cosets(group: WallpaperGroup, v1: Vec2, v2: Vec2): Mat[] {
  const gens = generators(group, v1, v2)
  const out: Mat[] = [IDENT]
  const seen = new Set<string>([matKey(reduceToCell(IDENT, v1, v2))])
  // BFS closure: keep composing every known element by every generator until nothing new appears.
  for (let i = 0; i < out.length && out.length < 64; i++) {
    for (const g of gens) {
      const c = reduceToCell(compose(g, out[i]!), v1, v2)
      const k = matKey(c)
      if (!seen.has(k)) {
        seen.add(k)
        out.push(c)
      }
    }
  }
  return out
}
