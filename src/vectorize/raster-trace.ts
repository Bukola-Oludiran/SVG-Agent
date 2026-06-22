// Deterministic raster→contour geometry: exact pixel-boundary ("crack") tracing of a binary mask into
// closed loops, then Douglas-Peucker simplification. Crack tracing (rather than marching-squares
// interpolation) gives pixel-exact, hole-aware outlines for a binary region; simplification then
// collapses the axis-aligned staircase into a few vertices. Pure + deterministic — no model, no key.

import type { Pt } from './types'

/** Trace every closed boundary loop of a binary mask (truthy = inside). Vertices are pixel-grid CORNERS
 *  in [0..w]×[0..h]. Loops are emitted with inside-on-the-left winding, so outer boundaries and holes
 *  wind oppositely (even-odd fill renders the holes). Disjoint blobs yield separate loops. */
export function traceContours(mask: Uint8Array, w: number, h: number): Pt[][] {
  const inside = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h && mask[y * w + x] !== 0
  const stride = h + 1
  const key = (gx: number, gy: number) => gx * stride + gy
  // directed unit edges, keyed by start corner → list of end corners
  const out = new Map<number, number[]>()
  const add = (ax: number, ay: number, bx: number, by: number) => {
    const k = key(ax, ay)
    const arr = out.get(k)
    if (arr) arr.push(key(bx, by))
    else out.set(k, [key(bx, by)])
  }
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (!inside(x, y)) continue
      if (!inside(x, y - 1)) add(x + 1, y, x, y) // top edge: TR→TL
      if (!inside(x - 1, y)) add(x, y, x, y + 1) // left edge: TL→BL
      if (!inside(x, y + 1)) add(x, y + 1, x + 1, y + 1) // bottom edge: BL→BR
      if (!inside(x + 1, y)) add(x + 1, y + 1, x + 1, y) // right edge: BR→TR
    }
  }
  const unkey = (k: number): Pt => ({ x: Math.floor(k / stride), y: k % stride })
  // Walk directed edges into closed loops. Two same-colour regions that touch only at a CORNER merge
  // into one self-touching (figure-8) loop with a repeated vertex — intentional and harmless: each
  // colour is masked independently, so a pinch only ever joins same-winding lobes and even-odd fill
  // stays pixel-exact.
  const loops: Pt[][] = []
  for (const start of out.keys()) {
    // a corner can begin several loops (touching regions); drain them all
    while ((out.get(start)?.length ?? 0) > 0) {
      const loop: number[] = []
      let cur = start
      for (let guard = 0; guard < w * h * 4 + 4; guard++) {
        const arr = out.get(cur)
        if (!arr || arr.length === 0) break
        const next = arr.pop()!
        if (arr.length === 0) out.delete(cur)
        loop.push(cur)
        cur = next
        if (cur === start) break
      }
      if (loop.length >= 3) loops.push(loop.map(unkey))
    }
  }
  return loops
}

/** Signed area (shoelace) of a closed loop; sign encodes winding, magnitude is the enclosed area. */
export function signedArea(loop: Pt[]): number {
  let a = 0
  for (let i = 0, j = loop.length - 1; i < loop.length; j = i++) {
    a += (loop[j]!.x + loop[i]!.x) * (loop[j]!.y - loop[i]!.y)
  }
  return a / 2
}

/** Perpendicular distance from p to the infinite line through a,b (degenerate a==b → point distance). */
function perpDist(p: Pt, a: Pt, b: Pt): number {
  const dx = b.x - a.x, dy = b.y - a.y
  const len = Math.hypot(dx, dy)
  if (len < 1e-9) return Math.hypot(p.x - a.x, p.y - a.y)
  return Math.abs(dx * (a.y - p.y) - (a.x - p.x) * dy) / len
}

/** Douglas-Peucker on an OPEN polyline (endpoints fixed). Iterative (no recursion-depth risk). */
function douglasPeucker(pts: Pt[], tol: number): Pt[] {
  const n = pts.length
  if (n < 3) return pts.slice()
  const keep = new Uint8Array(n)
  keep[0] = 1
  keep[n - 1] = 1
  const stack: [number, number][] = [[0, n - 1]]
  while (stack.length) {
    const [a, b] = stack.pop()!
    let maxD = -1, idx = -1
    for (let i = a + 1; i < b; i++) {
      const d = perpDist(pts[i]!, pts[a]!, pts[b]!)
      if (d > maxD) { maxD = d; idx = i }
    }
    if (maxD > tol && idx > 0) {
      keep[idx] = 1
      stack.push([a, idx], [idx, b])
    }
  }
  const out: Pt[] = []
  for (let i = 0; i < n; i++) if (keep[i]) out.push(pts[i]!)
  return out
}

/** Simplify a CLOSED loop: anchor at the farthest-from-centroid vertex (a true corner), then DP the
 *  open chain back to that anchor. Returns a loop with ≥3 vertices (or the input if already minimal). */
export function simplifyClosed(loop: Pt[], tol: number): Pt[] {
  if (loop.length <= 3 || tol <= 0) return loop.slice()
  let cx = 0, cy = 0
  for (const p of loop) { cx += p.x; cy += p.y }
  cx /= loop.length; cy /= loop.length
  let anchor = 0, best = -1
  for (let i = 0; i < loop.length; i++) {
    const d = (loop[i]!.x - cx) ** 2 + (loop[i]!.y - cy) ** 2
    if (d > best) { best = d; anchor = i }
  }
  const rotated: Pt[] = []
  for (let i = 0; i <= loop.length; i++) rotated.push(loop[(anchor + i) % loop.length]!) // anchor..anchor (closed)
  const simplified = douglasPeucker(rotated, tol)
  simplified.pop() // drop the duplicated anchor
  return simplified.length >= 3 ? simplified : loop.slice()
}
