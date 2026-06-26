// Minimal 2D vector ops on the IR's normalized, y-up Vec2. The repo had no shared vec module
// (add/sub lived only as vectorize-private dupes), so this is the first centralized home. Pure and
// deterministic; NO rounding here — callers round at the IR emit boundary (fmt/round6).

import type { Vec2 } from '../ir/types'

export const add = (a: Vec2, b: Vec2): Vec2 => ({ x: a.x + b.x, y: a.y + b.y })
export const sub = (a: Vec2, b: Vec2): Vec2 => ({ x: a.x - b.x, y: a.y - b.y })
export const scale = (a: Vec2, k: number): Vec2 => ({ x: a.x * k, y: a.y * k })
export const dot = (a: Vec2, b: Vec2): number => a.x * b.x + a.y * b.y
export const len = (a: Vec2): number => Math.hypot(a.x, a.y)
export const dist = (a: Vec2, b: Vec2): number => Math.hypot(a.x - b.x, a.y - b.y)
export const lerp = (a: Vec2, b: Vec2, t: number): Vec2 => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t })

export function normalize(a: Vec2): Vec2 {
  const l = Math.hypot(a.x, a.y)
  return l > 1e-12 ? { x: a.x / l, y: a.y / l } : { x: 0, y: 0 }
}

/** Left normal: the tangent rotated +90° CCW in y-up space ((x,y) → (−y,x)). */
export const perp = (a: Vec2): Vec2 => ({ x: -a.y, y: a.x })
