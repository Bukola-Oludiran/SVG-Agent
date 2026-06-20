// The authoring coordinate space and its mapping to SVG pixel space.
//
// Authoring space: normalized, CENTER-ORIGIN, Y-UP.
//   x ∈ [-1, 1] left→right, y ∈ [-1, 1] bottom→top, (0,0) = optical center.
// So `center` is (0,0); "mirror across the vertical axis" is x → -x; a point and
// its mirror share |x|. The LLM reasons here; it never touches pixels.
//
// SVG/pixel space: origin top-left, y DOWN, square viewBox 0..size.
//
// `npMatrix(size)` is the ONE place the conversion (uniform scale by size/2 +
// y-flip + recenter) happens. Everything else composes in normalized space.

import type { Mat, Vec2 } from './mat'
import { compose, translate, scale, apply } from './mat'

export type { Vec2 } from './mat'

export const DEFAULT_SIZE = 512

/** Normalized → pixel affine for a square viewBox of `size`. */
export function npMatrix(size: number): Mat {
  // pixel = translate(size/2) ∘ scale(size/2, -size/2)
  //   x' = (size/2)·x + size/2     (x=-1→0, 0→size/2, 1→size)
  //   y' = -(size/2)·y + size/2    (y=1→0 top, 0→size/2, -1→size bottom)
  return compose(translate(size / 2, size / 2), scale(size / 2, -size / 2))
}

/** Convert a normalized point to a pixel point. */
export function toPixel(p: Vec2, size: number): Vec2 {
  return apply(npMatrix(size), p)
}

/** Convert a normalized length (radius, stroke width, …) to pixels. */
export function toPixelLen(d: number, size: number): number {
  return d * (size / 2)
}

/** Named anchors in normalized space (y-up: north = +y). */
export const ANCHORS: Record<string, Vec2> = {
  center: { x: 0, y: 0 },
  n: { x: 0, y: 1 },
  s: { x: 0, y: -1 },
  e: { x: 1, y: 0 },
  w: { x: -1, y: 0 },
  ne: { x: 1, y: 1 },
  nw: { x: -1, y: 1 },
  se: { x: 1, y: -1 },
  sw: { x: -1, y: -1 },
}

export function anchor(name: string): Vec2 {
  const a = ANCHORS[name]
  if (!a) throw new Error(`unknown anchor: ${name}`)
  return { ...a }
}

/** Point on a construction ring of radius `r` at `angleDeg` (y-up, 0° = east, CCW). */
export function ring(r: number, angleDeg: number): Vec2 {
  const t = (angleDeg * Math.PI) / 180
  return { x: r * Math.cos(t), y: r * Math.sin(t) }
}

// ---- Construction frame: grid + golden-ratio ----------------------------
// Shared by the author-space snapper (resolve.ts) AND the critic overlay
// (overlay.ts) so author-space == critic-space. TWO distinct representations are
// kept on purpose (see GOLDEN_SNAP_RINGS vs OVERLAY_GOLDEN_RINGS below).

export const PHI = 1.618033988749895
export const DEFAULT_GRID_DIVISIONS = 8

/** Quantize to 6 dp — the codec's `num()` precision (xml.ts:68, toFixed(6)) — so
 *  snap targets coincide to the byte with round-tripped authored values, and the
 *  snapper is idempotent (snap∘snap = snap). Avoids "-0". */
export function round6(n: number): number {
  const r = Math.abs(n) < 1e-9 ? 0 : n
  return Number(r.toFixed(6))
}

// Overlay rings — MUST stay the EXACT 3-dp literals overlay.ts already renders,
// or the finalize_raster overlay snapshot/contains checks drift (0.6180339887… ≠
// 0.618). These are the visual guides, NOT snap targets.
export const OVERLAY_GOLDEN_RINGS = [0.382, 0.618, 0.8] as const

// Snap targets — pre-quantized to 6 dp so snap∘roundTrip∘snap is bit-stable and
// idempotent. PHI-derived (full precision, then round6), distinct from the
// visual overlay literals above.
export const GOLDEN_SNAP_RINGS = [round6(1 - 1 / PHI), round6(1 / PHI), 0.8] as const
