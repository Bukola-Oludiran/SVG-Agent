// Slice 2.5 — shared OKLCH color micro-module.
//
// Authored ONCE here. Slice 3 (`applyMaterials`) and Slice 8a both merely CONSUME
// these helpers — neither owns `color.ts`. `colorToCss` in `resolve.ts` stays
// untouched; this module is a pure, side-effect-free perceptual-color utility.
//
// All operations work in OKLCH (perceptually uniform): lightness nudges lock hue
// and chroma, interpolation is perceptual, and ramps are perceptually even in
// lightness. Outputs are gamut-clamped sRGB hex so resvg renders them faithfully.

import { converter, formatHex, clampChroma, type Oklch } from 'culori'

const toOklch = converter('oklch')
const toRgb = converter('rgb')

const clamp01 = (n: number): number => Math.max(0, Math.min(1, n))

/** Parse any CSS color into OKLCH; throws on an unparseable input. */
function parseOklch(hex: string): Oklch {
  const c = toOklch(hex)
  if (!c) throw new Error(`color.ts: unparseable color "${hex}"`)
  return c
}

/**
 * Convert an OKLCH color to an in-gamut sRGB hex string.
 * `clampChroma` walks chroma down (preserving lightness/hue) until the color is
 * displayable in sRGB, so the result is always a valid 6-digit hex.
 */
function oklchToHex(c: Oklch): string {
  return formatHex(clampChroma(c, 'oklch', 'rgb'))
}

/**
 * OKLCH lightness (0..1) of any CSS color, or `null` if culori can't parse it
 * (e.g. `none`, a gradient `url(#…)`, an unresolved palette ref). Perceptually
 * uniform — use this instead of a luma heuristic when deciding dark-mode lifts.
 */
export function oklchLightness(css: string): number | null {
  const c = toOklch(css)
  return c ? c.l : null
}

/**
 * OKLCH lightness-only nudge. Locks hue and chroma; shifts L by `dL` (clamped to
 * [0,1]). `shade(hex, +0.1)` lightens, `shade(hex, -0.1)` darkens. Always in-gamut.
 */
export function shade(hex: string, dL: number): string {
  const c = parseOklch(hex)
  const l = Math.max(0, Math.min(1, c.l + dL))
  return oklchToHex({ ...c, l })
}

/**
 * Perceptual interpolation between two colors in OKLCH at `t` in [0,1].
 * `t=0` → `a`, `t=1` → `b`. Hue takes the shortest path around the wheel.
 */
export function lerpOklch(a: string, b: string, t: number): string {
  const tc = Math.max(0, Math.min(1, t))
  const ca = parseOklch(a)
  const cb = parseOklch(b)
  const l = ca.l + (cb.l - ca.l) * tc
  const c = ca.c + (cb.c - ca.c) * tc

  // Hue interpolation: take the shortest arc. Either endpoint may lack a hue
  // (achromatic), in which case we carry the defined one through.
  const ha = ca.h
  const hb = cb.h
  let h: number | undefined
  if (ha === undefined && hb === undefined) {
    h = undefined
  } else if (ha === undefined) {
    h = hb
  } else if (hb === undefined) {
    h = ha
  } else {
    let delta = hb - ha
    if (delta > 180) delta -= 360
    if (delta < -180) delta += 360
    h = ha + delta * tc
  }

  return oklchToHex({ mode: 'oklch', l, c, ...(h === undefined ? {} : { h }) })
}

/**
 * `n` perceptually-even lightness stops spanning a small range around `hex`.
 * The stops are strictly monotonic in OKLCH lightness (dark → light), with hue
 * and chroma held fixed. For `n=1`, returns `[hex]`. Useful for skeuomorphic
 * material ramps (bevels, gradients). Each stop is a valid in-gamut hex.
 */
export function ramp(hex: string, n: number): string[] {
  if (n <= 0) return []
  const base = parseOklch(hex)
  if (n === 1) return [oklchToHex(base)]

  // Span ±0.25 L around the base, clamped to [0.02, 0.98] so endpoints stay
  // distinct and in-gamut. Even spacing in L is perceptually even by OKLCH design.
  const lo = Math.max(0.02, base.l - 0.25)
  const hi = Math.min(0.98, base.l + 0.25)
  const stops: string[] = []
  for (let i = 0; i < n; i++) {
    const l = lo + ((hi - lo) * i) / (n - 1)
    stops.push(oklchToHex({ ...base, l }))
  }
  return stops
}

// ---- WCAG contrast (legibility) ------------------------------------------
// Use THESE for legibility pass/fail decisions — NOT oklchLightness. OKLCH lightness mis-reads
// mid-tone saturated inks (e.g. #2563eb≈0.55) as "light", so a lightness gate would wrongly pass an
// illegible pairing. The WCAG relative-luminance contrast ratio is the correct visibility metric (the
// same caveat is documented in finalize/variations.ts).

/** WCAG 2.x relative luminance (0..1) of any CSS color; treats an unparseable color as black (0). */
export function relativeLuminance(css: string): number {
  const c = toRgb(css)
  if (!c) return 0
  const lin = (u: number): number => (u <= 0.03928 ? u / 12.92 : Math.pow((u + 0.055) / 1.055, 2.4))
  return 0.2126 * lin(clamp01(c.r)) + 0.7152 * lin(clamp01(c.g)) + 0.0722 * lin(clamp01(c.b))
}

/** WCAG contrast ratio (1..21) between two colors — order-independent. AA body text ≥ 4.5, AA large ≥ 3. */
export function contrastRatio(a: string, b: string): number {
  const la = relativeLuminance(a)
  const lb = relativeLuminance(b)
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05)
}

/** Pick the candidate with the highest WCAG contrast against `bg` (default: near-black vs white). */
export function pickInk(bg: string, candidates: readonly string[] = ['#111111', '#ffffff']): string {
  let best = candidates[0]!
  let bestC = -1
  for (const c of candidates) {
    const r = contrastRatio(c, bg)
    if (r > bestC) {
      bestC = r
      best = c
    }
  }
  return best
}

/**
 * Derive a legible, on-brand palette from ONE seed brand color. Deterministic; every output is valid
 * in-gamut hex. `contrastRatio(ink, bg) >= 4.5` (WCAG AA body text) holds BY CONSTRUCTION: a dark
 * brand-tinted ink is tried first, with a true near-black/white fallback guaranteeing the gate.
 * `bg` is a near-white brand tint (paper), `brand` the normalized seed, `accent` a contrasting brand tone.
 */
export function derivePalette(seedHex: string): { brand: string; bg: string; ink: string; accent: string } {
  const base = parseOklch(seedHex)
  const brand = oklchToHex(base)
  const bg = oklchToHex({ ...base, l: 0.97, c: Math.min(base.c ?? 0, 0.03) })
  const tintedInk = oklchToHex({ ...base, l: 0.22, c: Math.min(base.c ?? 0, 0.08) })
  const ink = contrastRatio(tintedInk, bg) >= 4.5 ? tintedInk : pickInk(bg)
  const accent = oklchToHex({ ...base, l: clamp01((base.l ?? 0.5) < 0.5 ? (base.l ?? 0.5) + 0.18 : (base.l ?? 0.5) - 0.18) })
  return { brand, bg, ink, accent }
}
