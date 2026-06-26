// B3 — construction guides (the artist's gesture-first scaffold). The IR already has resolver-level
// `grid` Defs + shape `snap`/`snapTo` + `goldenRatio` constraints (invisible lattices). This adds the
// artist-facing pieces those don't cover: the thirds/golden POWER POINTS as placeable anchors, and a
// PERSPECTIVE primitive — "put the smallest spiral on the perspective line, receding" was pure
// eyeballing in TREE3. Pure, deterministic, normalized y-up (extent = half-viewBox, default 1).

import type { LineShape, Paint, Shape, Vec2 } from '../ir/types'
import * as v from '../geometry/vec'
import type { AnchorMap } from './anchors'

const pt = (x: number, y: number): { point: Vec2 } => ({ point: { x, y } })

/** Rule-of-thirds power points (the 4 strong focal spots) + center, as anchors to place focal parts on. */
export function thirds(extent = 1): AnchorMap {
  const e = extent / 3
  return { center: pt(0, 0), tl: pt(-e, e), tr: pt(e, e), bl: pt(-e, -e), br: pt(e, -e) }
}

/** Golden-section power points: the four 1/φ cuts of the ±extent square (φ ≈ 1.618 → cut at 0.236·extent). */
export function goldenRatioPoints(extent = 1): AnchorMap {
  const g = (2 / ((1 + Math.sqrt(5)) / 2) - 1) * extent // 2/φ − 1 ≈ 0.236
  return { center: pt(0, 0), tl: pt(-g, g), tr: pt(g, g), bl: pt(-g, -g), br: pt(g, -g) }
}

/** A point a fraction `depth`∈[0,1] of the way from `base` (foreground) toward the `vanishing` point. */
export function perspectivePoint(vanishing: Vec2, base: Vec2, depth: number): Vec2 {
  return v.lerp(base, vanishing, depth)
}

/** Size falloff with depth — EXPONENTIAL (natural perspective): near at depth 0, far at depth 1. */
export function perspectiveScale(depth: number, near = 1, far = 0.15): number {
  return near * Math.pow(far / near, Math.min(Math.max(depth, 0), 1))
}

export interface RecedeStep {
  point: Vec2
  scale: number
  depth: number
}

/**
 * Lay out `count` stations receding from `base` toward `vanishing` — each with its point + perspective
 * scale. Pair with placeAt() to drop a motif at each: the TREE3 "spirals on the receding perspective
 * line, smaller toward the trunk" becomes two lines.
 */
export function recede(vanishing: Vec2, base: Vec2, count: number, opts: { maxDepth?: number; near?: number; far?: number } = {}): RecedeStep[] {
  const n = Math.max(0, Math.floor(count))
  const maxD = opts.maxDepth ?? 0.85
  const out: RecedeStep[] = []
  for (let i = 0; i < n; i++) {
    const depth = n === 1 ? 0 : (i / (n - 1)) * maxD
    out.push({ point: perspectivePoint(vanishing, base, depth), scale: perspectiveScale(depth, opts.near, opts.far), depth })
  }
  return out
}

const guidePaint = (paint?: Paint): Paint => paint ?? { stroke: { kind: 'hex', value: '#9ca3af' }, strokeWidth: 0.004, fill: { kind: 'none' }, strokeDasharray: [0.02, 0.02] }

/** Renderable rule-of-thirds frame (2 vertical + 2 horizontal dashed lines) — the visible scaffold. */
export function thirdsLines(extent = 1, paint?: Paint): LineShape[] {
  const e = extent / 3
  const p = guidePaint(paint)
  return [
    { kind: 'line', a: { x: -e, y: -extent }, b: { x: -e, y: extent }, paint: p },
    { kind: 'line', a: { x: e, y: -extent }, b: { x: e, y: extent }, paint: p },
    { kind: 'line', a: { x: -extent, y: -e }, b: { x: extent, y: -e }, paint: p },
    { kind: 'line', a: { x: -extent, y: e }, b: { x: extent, y: e }, paint: p },
  ]
}

/** Renderable perspective lines: one dashed line from each `base` to the `vanishing` point. */
export function perspectiveLines(vanishing: Vec2, bases: Vec2[], paint?: Paint): Shape[] {
  const p = guidePaint(paint)
  return bases.map((b) => ({ kind: 'line', a: b, b: vanishing, paint: p }))
}
