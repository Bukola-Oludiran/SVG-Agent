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
