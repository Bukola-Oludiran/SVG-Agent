// Limb geometry — a filled tube drawn through joints (hip → knee → ankle, shoulder → elbow → wrist, a
// tail, a neck, a branch). The width is given per joint and eases between them; the ends are round
// caps. Pure and deterministic; y-up normalized coordinates like the rest of the IR.
//
// A sharply bent limb's inner edge folds over itself (the offset curve crosses when the bend radius
// is smaller than half the width). This returns the raw ribbon; the compiler self-unions it when it
// lowers a Limb, so the outline stays clean whether it is filled, stroked, or both.

import type { Vec2 } from '../ir/types'

export interface LimbOptions {
  /** Pass a smooth curve through the joints (default) or join them with straight segments. */
  smooth?: boolean
  /** Samples per joint-to-joint segment. */
  samples?: number
}

const CAP_SAMPLES = 12

/** Point on the centerline: segment i (joints i → i+1) at t ∈ [0, 1]. */
function centerline(joints: Vec2[], smooth: boolean) {
  const at = (i: number) => joints[Math.max(0, Math.min(joints.length - 1, i))]!
  return (i: number, t: number): Vec2 => {
    const p1 = at(i),
      p2 = at(i + 1)
    if (!smooth || joints.length < 3) return { x: p1.x + (p2.x - p1.x) * t, y: p1.y + (p2.y - p1.y) * t }
    // Uniform Catmull-Rom through the joints; the end joints are repeated so the curve ends on them.
    const p0 = at(i - 1),
      p3 = at(i + 2),
      t2 = t * t,
      t3 = t2 * t
    const f = (a: number, b: number, c: number, d: number) =>
      0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3)
    return { x: f(p0.x, p1.x, p2.x, p3.x), y: f(p0.y, p1.y, p2.y, p3.y) }
  }
}

const smoothstep = (t: number) => t * t * (3 - 2 * t)

/** The limb's outline as one closed ring (may self-cross at a tight bend; union it to clean). */
export function limbRibbon(joints: Vec2[], widths: number[], opts: LimbOptions = {}): number[][] {
  if (joints.length < 2) throw new Error('A limb needs at least two joints')
  if (widths.length !== 1 && widths.length !== joints.length)
    throw new Error(`A limb needs one width or one per joint (${joints.length}), got ${widths.length}`)
  if (widths.some((w) => !(w > 0))) throw new Error('Limb widths must be positive')
  const width = (i: number, t: number) =>
    widths.length === 1 ? widths[0]! : widths[i]! + (widths[i + 1]! - widths[i]!) * smoothstep(t)
  const point = centerline(joints, opts.smooth ?? true)
  const samples = Math.max(2, Math.round(opts.samples ?? 20))
  const segments = joints.length - 1
  const centers: { p: Vec2; w: number; i: number; t: number }[] = []
  for (let i = 0; i < segments; i++)
    for (let s = i === 0 ? 0 : 1; s <= samples; s++) {
      const t = s / samples
      centers.push({ p: point(i, t), w: width(i, t), i, t })
    }
  const tangent = (k: number): Vec2 => {
    const a = centers[Math.max(0, k - 1)]!.p,
      b = centers[Math.min(centers.length - 1, k + 1)]!.p
    const dx = b.x - a.x,
      dy = b.y - a.y,
      len = Math.hypot(dx, dy)
    if (len < 1e-12) throw new Error('Limb joints must not coincide')
    return { x: dx / len, y: dy / len }
  }
  const left: number[][] = [],
    right: number[][] = []
  centers.forEach(({ p, w }, k) => {
    const d = tangent(k),
      n = { x: -d.y, y: d.x },
      r = w / 2
    left.push([p.x + n.x * r, p.y + n.y * r])
    right.push([p.x - n.x * r, p.y - n.y * r])
  })
  // Round cap around `p` with radius r, from angle a0 to a1 in the (tangent, normal) frame.
  const cap = (k: number, a0: number, a1: number): number[][] => {
    const { p, w } = centers[k]!,
      d = tangent(k),
      n = { x: -d.y, y: d.x },
      r = w / 2,
      out: number[][] = []
    for (let s = 1; s < CAP_SAMPLES; s++) {
      const a = a0 + ((a1 - a0) * s) / CAP_SAMPLES
      out.push([p.x + r * (Math.cos(a) * d.x + Math.sin(a) * n.x), p.y + r * (Math.cos(a) * d.y + Math.sin(a) * n.y)])
    }
    return out
  }
  const last = centers.length - 1
  const ring = [
    ...left,
    ...cap(last, Math.PI / 2, -Math.PI / 2), // around the far end: left → front → right
    ...right.reverse(),
    ...cap(0, (3 * Math.PI) / 2, Math.PI / 2), // around the near end: right → back → left
  ]
  return ring
}
