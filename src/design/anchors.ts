// B1 — semantic anchors. The deepest TREE3 lesson: the human directed via named landmarks ("the side
// of the bump", "the neighbour's spine", "the mouth") that did not exist as addressable geometry. An
// Anchor is such a landmark — a point with an optional OUTWARD normal + edge tangent — so the design
// vocabulary (B2) can join to it perpendicularly/tangentially. A Part bundles a component's shapes with
// its anchor map. All normalized, y-up (top = +y).

import type { Shape, Vec2 } from '../ir/types'
import type { BBox } from '../geometry'

/** A named landmark on a Part. `normal` points OUT of the part here; `tangent` runs along the local edge. */
export interface Anchor {
  point: Vec2
  tangent?: Vec2 // unit, along the local edge
  normal?: Vec2 // unit, pointing OUT of the part at this anchor
}

export type AnchorMap = Record<string, Anchor>

/** A component + its semantic anchors — the unit the design vocabulary composes over. */
export interface Part {
  shapes: Shape[]
  anchors: AnchorMap
}

// Param order mirrors the Anchor interface (point, tangent, normal) so call sites read consistently.
export const anchor = (point: Vec2, tangent?: Vec2, normal?: Vec2): Anchor => ({
  point,
  ...(tangent ? { tangent } : {}),
  ...(normal ? { normal } : {}),
})

const K = Math.SQRT1_2
const diag = (sx: number, sy: number): Vec2 => ({ x: sx * K, y: sy * K })

/** The 9 box anchors (center + 4 sides + 4 corners) of a bbox. Side/corner normals point OUTWARD and
 *  side tangents run along the edge — so "the left / top / corner of X" becomes an orientable point. */
export function boxAnchors(b: BBox): AnchorMap {
  const { minX, minY, maxX, maxY, cx, cy } = b
  return {
    center: { point: { x: cx, y: cy } },
    e: { point: { x: maxX, y: cy }, normal: { x: 1, y: 0 }, tangent: { x: 0, y: 1 } },
    w: { point: { x: minX, y: cy }, normal: { x: -1, y: 0 }, tangent: { x: 0, y: 1 } },
    n: { point: { x: cx, y: maxY }, normal: { x: 0, y: 1 }, tangent: { x: 1, y: 0 } }, // y-up: top = maxY
    s: { point: { x: cx, y: minY }, normal: { x: 0, y: -1 }, tangent: { x: 1, y: 0 } },
    ne: { point: { x: maxX, y: maxY }, normal: diag(1, 1) },
    nw: { point: { x: minX, y: maxY }, normal: diag(-1, 1) },
    se: { point: { x: maxX, y: minY }, normal: diag(1, -1) },
    sw: { point: { x: minX, y: minY }, normal: diag(-1, -1) },
  }
}

/** On-circle anchors (cardinals + 45° corners), each with an outward radial normal. For a circle these
 *  coincide with the bbox anchors, but expressing them analytically keeps them exact + intent-named. */
export function circleAnchors(c: Vec2, r: number): AnchorMap {
  return {
    center: { point: c },
    e: { point: { x: c.x + r, y: c.y }, normal: { x: 1, y: 0 }, tangent: { x: 0, y: 1 } },
    w: { point: { x: c.x - r, y: c.y }, normal: { x: -1, y: 0 }, tangent: { x: 0, y: 1 } },
    n: { point: { x: c.x, y: c.y + r }, normal: { x: 0, y: 1 }, tangent: { x: 1, y: 0 } },
    s: { point: { x: c.x, y: c.y - r }, normal: { x: 0, y: -1 }, tangent: { x: 1, y: 0 } },
    ne: { point: { x: c.x + r * K, y: c.y + r * K }, normal: diag(1, 1) },
    nw: { point: { x: c.x - r * K, y: c.y + r * K }, normal: diag(-1, 1) },
    se: { point: { x: c.x + r * K, y: c.y - r * K }, normal: diag(1, -1) },
    sw: { point: { x: c.x - r * K, y: c.y - r * K }, normal: diag(-1, -1) },
  }
}

/** Nearest anchor pair between two parts (by point distance) — the basis for readsAsOne. */
export function nearestAnchors(a: Part, b: Part): { from: Anchor; to: Anchor; fromKey: string; toKey: string } {
  if (!Object.keys(a.anchors).length || !Object.keys(b.anchors).length) {
    throw new Error('nearestAnchors: both parts must have at least one anchor')
  }
  let best = Infinity
  let fk = ''
  let tk = ''
  for (const [ka, av] of Object.entries(a.anchors)) {
    for (const [kb, bv] of Object.entries(b.anchors)) {
      const d = (av.point.x - bv.point.x) ** 2 + (av.point.y - bv.point.y) ** 2
      if (d < best) {
        best = d
        fk = ka
        tk = kb
      }
    }
  }
  return { from: a.anchors[fk]!, to: b.anchors[tk]!, fromKey: fk, toKey: tk }
}
