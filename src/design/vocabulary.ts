// B2 — design-intent vocabulary. Executable artistic relationships over anchors (B1): the artist thinks
// in "join these so they read as one (perpendicular / tangent)", "nest this inside that", "echo this
// motif" — not raw beziers. joinPerpendicular is the generalized TREE3 bell/connectTail. All deterministic.

import type { Group, Paint, PathCmd, PathShape, Shape, Transform, Vec2 } from '../ir/types'
import { bboxOfPoints, type BBox } from '../geometry'
import * as v from '../geometry/vec'
import type { Anchor, AnchorMap, Part } from './anchors'
import { nearestAnchors } from './anchors'

const M = (to: Vec2): PathCmd => ({ op: 'M', to })
const C = (c1: Vec2, c2: Vec2, to: Vec2): PathCmd => ({ op: 'C', c1, c2, to })

export interface JoinOpts {
  paint?: Paint
  k1?: number // how far the connector leaves `from` (× chord length, default 0.5)
  k2?: number // how far it eases into `to` (× chord length, default 0.5)
}

/** Orient `dir` to point the same way as `toward` (flip if opposed); returns a unit vector. */
function orient(dir: Vec2, toward: Vec2): Vec2 {
  const u = v.normalize(dir)
  return v.dot(u, toward) >= 0 ? u : v.scale(u, -1)
}

/**
 * A cubic connector that LEAVES `from` along its edge and ARRIVES perpendicular to `to`'s edge (along
 * to.normal) — the generalized bell/connectTail. The headline "reads as one" join: the wave-tail
 * meeting its neighbour at 90°. Falls back to the chord direction when an anchor lacks a frame.
 */
export function joinPerpendicular(from: Anchor, to: Anchor, opts: JoinOpts = {}): PathShape {
  const d = v.dist(from.point, to.point) || 1
  const k1 = opts.k1 ?? 0.5
  const k2 = opts.k2 ?? 0.5
  const fdir = from.tangent ? orient(from.tangent, v.sub(to.point, from.point)) : v.normalize(v.sub(to.point, from.point))
  const ndir = to.normal ? orient(to.normal, v.sub(from.point, to.point)) : v.normalize(v.sub(from.point, to.point))
  const c1 = v.add(from.point, v.scale(fdir, k1 * d))
  const c2 = v.add(to.point, v.scale(ndir, k2 * d))
  return { kind: 'path', commands: [M(from.point), C(c1, c2, to.point)], ...(opts.paint ? { paint: opts.paint } : {}) }
}

/** Like joinPerpendicular but arrives TANGENT to `to` (a flowing merge rather than a 90° butt). */
export function joinTangent(from: Anchor, to: Anchor, opts: JoinOpts = {}): PathShape {
  const d = v.dist(from.point, to.point) || 1
  const k1 = opts.k1 ?? 0.5
  const k2 = opts.k2 ?? 0.5
  const fdir = from.tangent ? orient(from.tangent, v.sub(to.point, from.point)) : v.normalize(v.sub(to.point, from.point))
  const tdir = to.tangent ? orient(to.tangent, v.sub(from.point, to.point)) : v.normalize(v.sub(from.point, to.point))
  const c1 = v.add(from.point, v.scale(fdir, k1 * d))
  const c2 = v.add(to.point, v.scale(tdir, k2 * d))
  return { kind: 'path', commands: [M(from.point), C(c1, c2, to.point)], ...(opts.paint ? { paint: opts.paint } : {}) }
}

/** Connect two parts so they read as ONE: nearest anchor pair, joined perpendicular (default) or tangent. */
export function readsAsOne(a: Part, b: Part, opts: JoinOpts & { mode?: 'perpendicular' | 'tangent' } = {}): PathShape {
  const { from, to } = nearestAnchors(a, b)
  return opts.mode === 'tangent' ? joinTangent(from, to, opts) : joinPerpendicular(from, to, opts)
}

/** Extent of a part, derived from its anchor points (always defined since every Part carries anchors). */
function boxOf(part: Part): BBox | null {
  return bboxOfPoints(Object.values(part.anchors).map((a) => a.point))
}

/** Scale + translate inner anchors through `p' = oc + s·(p − ic)` (matches Sanji's TRS transform order:
 *  uniform scale preserves normals/tangents, so directions pass through unchanged). */
function remapAnchors(anchors: AnchorMap, ic: Vec2, oc: Vec2, s: number): AnchorMap {
  const out: AnchorMap = {}
  for (const [k, a] of Object.entries(anchors)) {
    out[k] = { point: { x: oc.x + s * (a.point.x - ic.x), y: oc.y + s * (a.point.y - ic.y) }, ...(a.tangent ? { tangent: a.tangent } : {}), ...(a.normal ? { normal: a.normal } : {}) }
  }
  return out
}

/** Place `inner` centered inside `outer`'s box with `margin` (0..1) slack — a snail nesting in a shell.
 *  Returns the transformed inner (one group) + its anchors remapped through the same transform. */
export function nest(inner: Part, outer: Part, opts: { margin?: number } = {}): Part {
  const margin = Math.min(Math.max(opts.margin ?? 0.1, 0), 0.999)
  const ob = boxOf(outer)
  const ib = boxOf(inner)
  if (!ob || !ib) return inner
  const avail = Math.min(ob.width, ob.height) * (1 - margin)
  const size = Math.max(ib.width, ib.height) || 1
  const s = avail / size
  const ic = { x: ib.cx, y: ib.cy }
  const oc = { x: ob.cx, y: ob.cy }
  const transform: Transform = { translate: { x: oc.x - s * ic.x, y: oc.y - s * ic.y }, scale: s }
  const group: Group = { kind: 'group', transform, children: inner.shapes }
  return { shapes: [group], anchors: remapAnchors(inner.anchors, ic, oc, s) }
}

/** Move (and optionally scale) a part so its `anchor` (default 'center') sits at `target` — the artist's
 *  "put this on that power point / perspective station". Returns the transformed part + remapped anchors. */
export function placeAt(part: Part, target: Vec2, opts: { scale?: number; anchor?: string } = {}): Part {
  const s = opts.scale ?? 1
  const key = opts.anchor ?? 'center'
  const b = boxOf(part)
  const ref = part.anchors[key]?.point ?? (b ? { x: b.cx, y: b.cy } : { x: 0, y: 0 })
  const transform: Transform = { translate: { x: target.x - s * ref.x, y: target.y - s * ref.y }, scale: s }
  const group: Group = { kind: 'group', transform, children: part.shapes }
  return { shapes: [group], anchors: remapAnchors(part.anchors, ref, target, s) }
}

export interface EchoOpts {
  count: number
  scale?: number // per-step multiplier (default 1)
  rotateDeg?: number // per-step rotation (default 0)
  translate?: Vec2 // per-step offset (default 0)
}

/** Repeat a motif N times as INDEPENDENT, addressable copies, each with a cumulative WORLD-space
 *  transform: copy i is scaleⁱ, rotated i·rotateDeg, offset i·translate from the original frame — rhythm /
 *  receding parallax. (Offsets are world-axis, not chained through the rotation; for pure scale+shift
 *  parallax — the common case — this is exactly right.) Returns one group per copy. */
export function echo(part: Part, opts: EchoOpts): Shape[] {
  const out: Shape[] = []
  let s = 1
  let ang = 0
  let tx = 0
  let ty = 0
  for (let i = 0; i < Math.max(0, Math.floor(opts.count)); i++) {
    const transform: Transform = { translate: { x: tx, y: ty }, rotate: ang, scale: s }
    out.push({ kind: 'group', transform, children: part.shapes })
    s *= opts.scale ?? 1
    ang += opts.rotateDeg ?? 0
    tx += opts.translate?.x ?? 0
    ty += opts.translate?.y ?? 0
  }
  return out
}
