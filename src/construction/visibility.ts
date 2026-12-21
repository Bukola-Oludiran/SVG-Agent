// Vector hidden-line removal. Clip each edge against candidate triangles on
// the drawing plane. In pinhole view 1/depth is affine there. In parallel
// view use -depth. No bitmap sampling, resolution dependence or pixel mask.
import {FacePartition} from './face-partition'
import { FragmentBins } from './fragments'
import {
  type Pixel,
  type P,
  type V,
  det,
  lerp,
  lerp2,
  distance2,
  clamp,
  norm,
  length,
  sub,
  cross,
  dot,
  type Camera,
} from './space'
export type Tri = [Pixel, Pixel, Pixel]
/** A design applied directly to a substrate facet. Clip each piece to the
 * visible part of that same facet. A painted mark has no separate thickness. */
export type Print = {
  id: string
  order: number
  color: string
  inkFill?: string
  polys: P[][]
  masks?: P[][]
  meter?: { px2: number }
}
export interface Face {
  prints?: Print[]
  owner: string
  id: string
  tri: Tri
  area: number
  normal: V
  normals?: V[]
  contact?: boolean
  inkFill?: string
  paint: string
  lo: P
  hi: P
  depth: number
}
export function face(
  cam: Camera,
  a: V,
  b: V,
  c: V,
  tri: Tri,
  owner: string,
  id: string,
  paint: string,
): Face | undefined {
  const [u, v, w] = tri
  const area = det(u.p, v.p, w.p)
  if (Math.abs(area) < 1e-13) return
  const n = cross(sub(b, a), sub(c, a))
  if (length(n) < 1e-9) return
  // A cut skin can expose either side.
  const normal = norm(dot(n, cam.toEye(a)) < 0 ? [-n[0], -n[1], -n[2]] : n)
  return {
    owner,
    id,
    tri,
    area,
    normal,
    paint,
    depth: (u.depth + v.depth + w.depth) / 3,
    lo: [Math.min(u.p[0], v.p[0], w.p[0]), Math.min(u.p[1], v.p[1], w.p[1])],
    hi: [Math.max(u.p[0], v.p[0], w.p[0]), Math.max(u.p[1], v.p[1], w.p[1])],
  }
}
type Interval = [number, number]
// Signed barycentric coordinates along the clipping segment are linear.
// Intersect their three non-negative half intervals and the positive depth gap.
export function hiddenInterval(s: Pixel, t: Pixel, f: Face, bias = 0, behind = false): Interval | undefined {
  const [a, b, c] = f.tri
  let lo = 0,
    hi = 1
  const u = det(b.p, c.p, s.p) / f.area,
    v = det(c.p, a.p, s.p) / f.area,
    w = 1 - u - v
  const x = det(b.p, c.p, t.p) / f.area,
    y = det(c.p, a.p, t.p) / f.area,
    z = 1 - x - y
  const sign = behind ? -1 : 1
  const sa = sign * (u * a.q + v * b.q + w * c.q - s.q) - bias
  const sb = sign * (x * a.q + y * b.q + z * c.q - t.q) - bias
  if ((sa <= 0 && sb <= 0) || (u < 0 && x < 0) || (v < 0 && y < 0) || (w < 0 && z < 0)) return
  function keep(i: number, j: number) {
    if (i < 0) lo = Math.max(lo, i / (i - j))
    else if (j < 0) hi = Math.min(hi, i / (i - j))
  }
  keep(u, x)
  keep(v, y)
  keep(w, z)
  keep(sa, sb)
  if (lo + 1e-10 < hi) return [lo, hi]
  return
}
/** Liang-Barsky slab clip. Also used for guide rays to off-page VPs. */
export function clip([x, y]: P, [u, v]: P, limit = 1, extend = false): Interval | undefined {
  let a = extend ? -Infinity : 0,
    b = extend ? Infinity : 1
  for (const [p, q] of [
    [x, u - x],
    [y, v - y],
  ] as P[]) {
    if (Math.abs(q) < 1e-13) {
      if (Math.abs(p) > limit) return
      continue
    }
    const r = (-limit - p) / q,
      s = (limit - p) / q
    a = Math.max(a, Math.min(r, s))
    b = Math.min(b, Math.max(r, s))
  }
  return a + 1e-12 < b && Number.isFinite(a + b) ? [a, b] : undefined
}
export function viewport(a: P, b: P, extend = false, limit = 1): P[] {
  const i = clip(a, b, limit, extend)
  return i ? [lerp2(a, b, i[0]), lerp2(a, b, i[1])] : []
}
const divisions = 48
const slot = (p: number, n = divisions) => clamp(Math.floor(((p + 1) * n) / 2), 0, n - 1)
const subdivisions = 10
const subslot = (p: number, i: number) =>
  clamp(slot(p, divisions * subdivisions) - i * subdivisions, 0, subdivisions - 1)
export class Visibility {
  private readonly largeScene: boolean
  private readonly partition?:FacePartition
  private bins: Face[][] = Array.from({ length: divisions * divisions }, () => [])
  private tiles = new Map<number, Face[][]>()
  private checks = 0
  private stamps = new Map<Face, number>()
  private call = 0
  private fragments = 0
  constructor(faces: Face[]) {
    this.largeScene = faces.length >= 512
    if(faces.length>85000){
      this.partition=new FacePartition(faces)
      return
    }
    let entries = 0
    for (const f of faces) {
      if (f.lo[0] > 1 || f.lo[1] > 1 || f.hi[0] < -1 || f.hi[1] < -1) continue
      const x0 = slot(f.lo[0]),
        x1 = slot(f.hi[0]),
        y0 = slot(f.lo[1]),
        y1 = slot(f.hi[1])
      if ((entries += (x1 - x0 + 1) * (y1 - y0 + 1)) > 3500000)
        throw Error('Too many overlapping surfaces. Split the study into smaller views.')
      for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) this.bins[j * divisions + i]!.push(f)
    }
    // A full figure may contain thousands of small surfaces in a single
    // coarse cell (for instance a face with glasses). Only split dense
    // cells with enough small features to justify the extra references.
    for (const [index, bin] of this.bins.entries()) {
      bin.sort((a, b) => Math.abs(b.area) - Math.abs(a.area))
      if (bin.length < 144) continue
      const i = index % divisions,
        j = Math.floor(index / divisions)
      const ranges = bin.map(
        (f) => [subslot(f.lo[0], i), subslot(f.hi[0], i), subslot(f.lo[1], j), subslot(f.hi[1], j)] as const,
      )
      const size = ranges.reduce((n, [x, u, y, v]) => n + (u - x + 1) * (v - y + 1), 0)
      if (size > bin.length * 15 || entries + size > 3500000) continue
      entries += size
      const cells: Face[][] = Array.from({ length: subdivisions ** 2 }, () => [])
      for (const [k, [x, u, y, v]] of ranges.entries()) {
        for (let row = y; row <= v; row++)
          for (let col = x; col <= u; col++) cells[row * subdivisions + col]!.push(bin[k]!)
      }
      this.tiles.set(index, cells)
    }
  }
  private *candidates(x0: number, x1: number, y0: number, y1: number) {
    if(this.partition){yield* this.partition.query(x0,x1,y0,y1);return}
    for (let j = slot(y0); j <= slot(y1); j++)
      for (let i = slot(x0); i <= slot(x1); i++) {
        const index = j * divisions + i
        const grid = this.tiles.get(index)
        if (grid) {
          const l = subslot(x0, i),
            r = subslot(x1, i),
            b = subslot(y0, j),
            t = subslot(y1, j)
          if ((r - l + 1) * (t - b + 1) <= 36) {
            for (let row = b; row <= t; row++)
              for (let col = l; col <= r; col++) yield grid[row * subdivisions + col]!
            continue
          }
        }
        yield this.bins[index]!
      }
  }

  // Mark the common curve where two unlike surfaces actually touch.
  // Depth equality is a straight line inside a projected triangle pair.
  contacts(base: Face, ortho: boolean) {
    const {
      lo: [x0, y0],
      hi: [x1, y1],
    } = base
    const used = new Set<Face>(),
      s = depthPlane(base)
    const edges: Pixel[][] = []
    for (const bin of this.candidates(x0, x1, y0, y1)) {
      if ((this.checks += bin.length) > 45000000) throw Error('Too many contact intersections')
      for (const f of bin) {
        if (
          f.id === base.id ||
          (f.contact && f.id < base.id) ||
          f.hi[0] <= x0 ||
          f.hi[1] <= y0 ||
          f.lo[0] >= x1 ||
          f.lo[1] >= y1 ||
          used.has(f)
        )
          continue
        used.add(f)
        const v = depthPlane(f)
        const gap: Plane = [s[0] - v[0], s[1] - v[1], s[2] - v[2]]
        const ds = base.tri.map((t) => side(t.p, gap))
        if (Math.min(...ds) > 0 || Math.max(...ds) < 0 || Math.max(...ds) - Math.min(...ds) < 1e-10) continue
        const hits: P[] = []
        for (let k = 0; k < 3; k++) {
          const a = ds[k]!,
            b = ds[(k + 1) % 3]!
          if (a === 0) hits.push(base.tri[k]!.p)
          if (a * b < 0) hits.push(lerp2(base.tri[k]!.p, base.tri[(k + 1) % 3]!.p, a / (a - b)))
        }
        if (hits.length !== 2) continue
        let a = hits[0]!,
          b = hits[1]!,
          skip = false
        for (const h of planes(f)) {
          const da = side(a, h),
            db = side(b, h)
          if (da < 0 && db < 0) {
            skip = true
            break
          }
          if (da < 0) a = lerp2(a, b, da / (da - db))
          else if (db < 0) b = lerp2(a, b, da / (da - db))
        }
        if (!skip && distance2(a, b) > 0.00004)
          edges.push(
            [a, b].map((p) => {
              const q = side(p, s)
              return { p, q, depth: ortho ? -q : 1 / q }
            }),
          )
      }
    }
    return edges
  }
  // Subtract only those pieces of other triangles that are actually nearer.
  // This keeps intersections and cutaways editable without a painter's-order hack.
  patches(base: Face, covered?: P[][], bias=1e-9, skipSelf=false): P[][] {
    const {
      lo: [x0, y0],
      hi: [x1, y1],
    } = base
    if (x1 < -1 || x0 > 1 || y1 < -1 || y0 > 1) return []
    let initial = base.tri.map((t) => t.p)
    if (x0 < -1 || x1 > 1 || y0 < -1 || y1 > 1) {
      for (const h of pagePlanes) initial = positiveHalf(initial, h)
      if (initial.length < 3) return []
    }
    const source = depthPlane(base)
    const minQ = Math.min(...base.tri.map((v) => v.q))
    if (!this.largeScene || (x1 - x0) * (y1 - y0) <= 0.16)
      return this.region(base, initial, source, minQ, x0, x1, y0, y1,covered,bias,skipSelf)
    // A horizon, floor or wall may span the page behind thousands of
    // small features. Clip it into contiguous, disjoint regions, retaining
    // the exact same affine depth plane. Paint boundaries cancel the cuts.
    const loX = Math.max(-1, x0),
      loY = Math.max(-1, y0),
      hiX = Math.min(1, x1),
      hiY = Math.min(1, y1)
    const nx = Math.ceil((hiX - loX) / 0.4),
      ny = Math.ceil((hiY - loY) / 0.4)
    const output: P[][] = []
    for (let i = 0; i < nx; i++)
      for (let j = 0; j < ny; j++) {
        const l = lerp(loX, hiX, i / nx),
          r = lerp(loX, hiX, (i + 1) / nx)
        const b = lerp(loY, hiY, j / ny),
          t = lerp(loY, hiY, (j + 1) / ny)
        let polygon = initial
        if (i > 0) polygon = positiveHalf(polygon, [1, 0, -l])
        if (i + 1 < nx) polygon = positiveHalf(polygon, [-1, 0, r])
        if (j > 0) polygon = positiveHalf(polygon, [0, 1, -b])
        if (j + 1 < ny) polygon = positiveHalf(polygon, [0, -1, t])
        if (substantial(polygon)) output.push(...this.region(base, polygon, source, minQ, l, r, b, t,covered,bias,skipSelf))
      }
    return output
  }
  private region(
    base: Face,
    initial: P[],
    source: Plane,
    minQ: number,
    x0: number,
    x1: number,
    y0: number,
    y1: number,
    covered: P[][]|undefined,
    bias: number,
    skipSelf:boolean,
  ): P[][] {
    const call = ++this.call
    let parts = [initial]
    let index: FragmentBins | undefined
    for (const bin of this.candidates(x0, x1, y0, y1)) {
      if ((this.checks += bin.length) > 45000000)
        throw Error('Too many painted intersections. Split the drawing.')
      for (const f of bin) {
        if (
          f === base ||
          (skipSelf&&f.id===base.id) ||
          f.hi[0] <= x0 ||
          f.hi[1] <= y0 ||
          f.lo[0] >= x1 ||
          f.lo[1] >= y1 ||
          this.stamps.get(f) === call
        )
          continue
        this.stamps.set(f, call)
        if (f.tri.every((p) => p.q <= minQ)) continue
        const occ = depthPlane(f)
        const depth: Plane = [occ[0] - source[0], occ[1] - source[1], occ[2] - source[2] - bias]
        if (base.tri.every((t) => side(t.p, depth) <= 0)) continue
        const h = planes(f)
        h.push(depth)
        if (h.some((k) => base.tri.every((t) => side(t.p, k) <= 1e-13))) continue
        if (!index && parts.length >= 32) index = new FragmentBins([x0, y0], [x1, y1], parts)
        const next: P[][] = []
        const local = index?.query(f.lo, f.hi)
        if ((this.checks += local?.visits ?? parts.length) > 45000000)
          throw Error('Too many polygon comparisons. Split the study.')
        for (const poly of local?.parts ?? parts) {
          if (h.some((k) => poly.every((p) => side(p, k) <= 1e-13))) {
            if (!index) next.push(poly)
            continue
          }
          // Half-space rejection alone misses a separating axis from the
          // subject triangle. Avoid splitting a polygon for a disjoint mask.
          let overlap = poly
          for (const k of h) {
            overlap = positiveHalf(overlap, k)
            if (overlap.length < 3) break
          }
          if (!substantial(overlap)) {
            if (!index) next.push(poly)
            continue
          }
          // Each overlap is taken from the remaining visible region.
          // In a light view these disjoint pieces are cast shadows.
          if(covered){
            if(covered.length>=18000)throw Error('Simplify the shadow receiver.')
            covered.push(overlap)
          }
          if (index) index.remove(poly)
          let crop = poly
          for (const k of h) {
            const neg = positiveHalf(crop, [-k[0], -k[1], -k[2]])
            if (substantial(neg)) {
              if (index) index.insert(neg)
              else next.push(neg)
              // Count newly cut polygons, not the unchanged pieces
              // tested against a disjoint triangle on a later pass.
              this.fragments++
            }
            crop = positiveHalf(crop, k)
            if (!substantial(crop)) break
          }
        }
        const count = index?.size ?? next.length
        if (count === 0) return []
        if (this.fragments > 1800000 || count > 1600)
          throw Error(
            'Too many fragments. Simplify the painted study. ' + base.id + ' ' + count + ' ' + this.fragments,
          )
        if (!index) parts = next
      }
    }
    return (index?.all() ?? parts).filter(substantial)
  }
  visible(s: Pixel, t: Pixel, bias: number, ignore?: string, behind?: string | ReadonlySet<string>, side=0): Interval[] {
    const boundary = clip(s.p, t.p)
    if (!boundary) return []
    const a = lerp2(s.p, t.p, boundary[0]),
      b = lerp2(s.p, t.p, boundary[1])
    const x0 = Math.min(a[0], b[0]),
      x1 = Math.max(a[0], b[0]),
      y0 = Math.min(a[1], b[1]),
      y1 = Math.max(a[1], b[1])
    const call = ++this.call
    let parts: Interval[] = [boundary]
    for (const bin of this.candidates(x0, x1, y0, y1)) {
      if ((this.checks += bin.length) > 45000000)
        throw Error('Too many intersections. Reduce the number of visible parts.')
      for (const f of bin) {
        if (
          (behind !== undefined && (typeof behind==='string'?f.id!==behind:!behind.has(f.id))) ||
          f.id === ignore ||
          f.hi[0] < x0 ||
          f.hi[1] < y0 ||
          f.lo[0] > x1 ||
          f.lo[1] > y1 ||
          this.stamps.get(f) === call
        )
          continue
        this.stamps.set(f, call)
        if(side!==0&&f.tri.every(pt=>side*det(a,b,pt.p)<=distance2(a,b)*2e-10))continue
        const hidden = hiddenInterval(s, t, f, bias, behind !== undefined)
        if (!hidden) continue
        const next: Interval[] = []
        for (const [x, y] of parts) {
          if (hidden[1] <= x || hidden[0] >= y) next.push([x, y])
          else {
            if (hidden[0] > x) next.push([x, hidden[0]])
            if (hidden[1] < y) next.push([hidden[1], y])
          }
        }
        if (next.length === 0) return []
        parts = next
      }
    }
    return parts
  }
  stroke(
    ps: Pixel[],
    bias: number,
    orthographic: boolean,
    ignore?: string,
    inside?: { host: string | ReadonlySet<string>; trails: P[][]; envelope?: boolean },
  ) {
    // Convert the world-unit ink lift to the current affine depth unit.
    const trails: P[][] = []
    for (let i = 1; i < ps.length; i++) {
      const a = ps[i - 1]!,
        b = ps[i]!
      if (distance2(a.p, b.p) < 1e-8) continue
      const delta = orthographic ? bias : Math.pow(lerp(a.q, b.q, 0.5), 2) * bias
      const emit = (to: P[][], x: number, y: number) => {
        if (y <= x) return
        const p = lerp2(a.p, b.p, x),
          q = lerp2(a.p, b.p, y)
        if (distance2(p, q) < 1e-7) return
        const tail = to[to.length - 1]
        if (tail && distance2(tail[tail.length - 1]!, p) < 1e-6) tail.push(q)
        else to.push([p, q])
      }
      const lift = Math.max(1e-11, delta)
      const seen = this.visible(a, b, lift, ignore)
      // A nose is a silhouette in profile and a lighter overlap in a
      // three-quarter view. Intersect visible runs with the intervals
      // where the same shape has no surface behind this contour.
      let outside = inside && seen.length ? this.visible(a,b,lift,undefined,inside.host,inside.envelope?1:0) : undefined
      if(inside?.envelope&&outside){
        // In profile two mirrored folds can project to exactly the same
        // line. The back fold alone cannot turn a real rim into a crease.
        // Keep the union of intervals exposed on either side.
        const other=this.visible(a,b,lift,undefined,inside.host,-1)
        const union:Interval[]=[]
        for(const [u,v] of [...outside,...other].sort((x,y)=>x[0]-y[0])){
          const last=union.at(-1)
          if(last&&last[1]>=u-1e-12)last[1]=Math.max(last[1],v)
          else union.push([u,v])
        }
        outside=union
      }
      for (const [x, y] of seen) {
        if (!outside || !inside) {
          emit(trails, x, y)
          continue
        }
        let start = x
        for (const [u, v] of outside) {
          if (v <= start || u >= y) continue
          emit(inside.trails, start, u)
          emit(trails, Math.max(start, u), Math.min(y, v))
          start = Math.min(y, v)
          if (start >= y) break
        }
        emit(inside.trails, start, y)
      }
    }
    return trails
  }
}

type Plane = [number, number, number]
const pagePlanes: Plane[] = [
  [1, 0, 1],
  [0, 1, 1],
  [-1, 0, 1],
  [0, -1, 1],
]
const side = ([x, y]: P, [a, b, c]: Plane) => x * a + y * b + c
function planes(f: Face): Plane[] {
  return f.tri.map((a, i) => {
    const [x, y] = a.p,
      [u, v] = f.tri[(i + 1) % 3]!.p
    return [(y - v) / f.area, (u - x) / f.area, (x * v - y * u) / f.area]
  })
}
function depthPlane(f: Face): Plane {
  const [a, b, c] = f.tri
  const [u, v, w] = planes(f)
  return [0, 1, 2].map((i) => u![i]! * c.q + v![i]! * a.q + w![i]! * b.q) as Plane
}
export function positiveHalf(poly: P[], k: Plane): P[] {
  const cut: P[] = []
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i]!,
      b = poly[(i + 1) % poly.length]!,
      x = side(a, k),
      y = side(b, k)
    if (x >= 0) cut.push(a)
    if (x * y < 0) cut.push(lerp2(a, b, x / (x - y)))
  }
  return cut
}

// Shared edges leave zero-area remnants after depth clipping. A stroked
// zero-area path would resurrect the entire hidden edge as a dark hairline.
export function substantial(poly: P[]) {
  if (poly.length < 3) return false
  let a = 0,
    d = 0
  for (let i = 1; i < poly.length; i++) {
    if (i > 1) a += det(poly[0]!, poly[i - 1]!, poly[i]!)
    d = Math.max(d, distance2(poly[0]!, poly[i]!))
  }
  return Math.abs(a) > Math.max(1e-12, 1e-6 * d)
}
