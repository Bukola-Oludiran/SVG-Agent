import { type P, type V, dot, sub, X, Y, Z, det, dist, lerp2, close } from './space'
import { type Part, type Stroke, type Surface } from './board'
import { positiveHalf, substantial, type Face, type Print } from './visibility'

/** Project a design along local -Z onto a single-valued front surface. Work
 * with the very triangles that went through the lens, including any splits.
 * Each transfer lives on its host. A pupil, seam or badge can never float
 * outside the silhouette or show through a nearer piece of the drawing. */
type Plane = [number, number, number]
type Tile = { host: Face; lo: P; hi: P; planes: Plane[]; xyz: (a: P) => V; screen: (a: P) => P }
const value = ([x, y]: P, [a, b, c]: Plane) => a * x + b * y + c
function planes(ps: P[], area: number): Plane[] {
  return ps.map(([x, y], i) => {
    const [s, t] = ps[(i + 1) % ps.length]!
    return [(y - t) / area, (s - x) / area, (x * t - s * y) / area]
  })
}
const flat = ([x, y]: V): P => [x, y]
const min = (ps: P[]): P => [Math.min(...ps.map((p) => p[0])), Math.min(...ps.map((p) => p[1]))]
const max = (ps: P[]): P => [Math.max(...ps.map((p) => p[0])), Math.max(...ps.map((p) => p[1]))]
function overlap({ lo, hi }: Tile, [x, y]: P, [s, t]: P) {
  return x <= hi[0] && y <= hi[1] && s >= lo[0] && t >= lo[1]
}
/** A later design can cover the edge of an earlier one even in the
 * ink-only view. Work in triangle coordinates so a wrap can cover a
 * projection (and vice versa), independent of camera foreshortening. */
function barycentric(tile: Tile, p: P): P {
  return [value(p, tile.planes[2]!), value(p, tile.planes[0]!)]
}
function uncovered(tile: Tile, p: P, q: P, start: number, end: number, order: number) {
  const a = barycentric(tile, p),
    b = barycentric(tile, q)
  let parts: P[] = [[start, end]]
  for (const top of tile.host.prints ?? []) {
    if (top.order <= order) continue
    for (const poly of top.masks ?? []) {
      let u = start,
        v = end
      const area = poly.reduce((d, r, i) => d + det([0, 0], r, poly[(i + 1) % poly.length]!), 0)
      if (Math.abs(area) < 1e-14) continue
      for (const edge of planes(poly, area)) {
        if (!edge[0] && !edge[1]) continue
        const x = value(a, edge),
          y = value(b, edge)
        if (x < -1e-9 && y < -1e-9) {
          u = end
          break
        }
        if (x < -1e-9) u = Math.max(u, x / (x - y))
        if (y < -1e-9) v = Math.min(v, x / (x - y))
      }
      if (u >= v - 1e-9) continue
      const next: P[] = []
      for (const [l, r] of parts) {
        if (u > l + 1e-9) next.push([l, Math.min(u, r)])
        if (v < r - 1e-9) next.push([Math.max(v, l), r])
      }
      parts = next
      if (!parts.length) return parts
    }
  }
  return parts
}
/** The visible islands left by the depth pass are convex. Intersect
 * each with the projected design. Adjacent edges will cancel in SVG. */
export function printedPieces(print: Print, visible: P[][]) {
  const out: P[][] = []
  for (const piece of visible) {
    const area = piece.reduce((s, a, i) => s + det([0, 0], a, piece[(i + 1) % piece.length]!), 0)
    if (Math.abs(area) < 1e-15) continue
    const edges = planes(piece, area)
    for (const poly of print.polys) {
      let q = poly
      for (const e of edges) {
        q = positiveHalf(q, e)
        if (q.length < 3) break
      }
      if (substantial(q)) out.push(q)
    }
  }
  return out
}
export class SurfacePrint {
  private tiles: Tile[] = []
  private order = 0
  private meters = new Map<string, { px2: number }>()
  track(id: string) {
    const meter = { owner: this.part.owner, key: this.part.prefix + id + '-area', px2: 0 }
    this.part.board.meters.push(meter)
    this.meters.set(id, meter)
  }
  constructor(
    private part: Part,
    first: number,
    winding: 1 | -1 = 1,
    chart?: WeakMap<Face, P[][]>,
  ) {
    const { cam, frame, size } = part
    const axes = [X, Y, Z].map(part.vector)
    const local = (v: V) => {
      const d = sub(v, frame.at)
      return axes.map((axis) => dot(d, axis) / (size * size)) as V
    }
    const cache = new Map<Face['tri'][number], V>()
    for (let k = first; k < part.board.faces.length; k++) {
      const host = part.board.faces[k]!
      if (host.area * winding <= 0) continue
      const [a, b, c] = host.tri
      const src = host.tri.map((v) => {
        if (!cache.has(v)) cache.set(v, local(cam.atDepth(v.p, v.depth)))
        return cache.get(v)!
      })
      for (const uv of chart ? (chart.get(host) ?? []) : [src.map(flat)]) {
        const area = det(uv[0]!, uv[1]!, uv[2]!)
        if (area * winding <= 1e-12) continue
        const edges = planes(uv, area)
        const xyz = (pt: P): V => {
          const u = value(pt, edges[1]!),
            v = value(pt, edges[2]!),
            w = value(pt, edges[0]!)
          return [0, 1, 2].map((i) => src[0]![i]! * u + src[1]![i]! * v + src[2]![i]! * w) as V
        }
        const screen = (pt: P): P => {
          // Convert 3D barycentrics to drawing-plane weights before mixing.
          const u = value(pt, edges[1]!) * (cam.ortho ? 1 : a.depth)
          const v = value(pt, edges[2]!) * (cam.ortho ? 1 : b.depth)
          const w = value(pt, edges[0]!) * (cam.ortho ? 1 : c.depth)
          return [
            (a.p[0] * u + b.p[0] * v + c.p[0] * w) / (u + v + w),
            (a.p[1] * u + b.p[1] * v + c.p[1] * w) / (u + v + w),
          ]
        }
        this.tiles.push({ host, planes: edges, lo: min(uv), hi: max(uv), xyz, screen })
      }
    }
  }
  /** Split each mark exactly where it crosses a triangular edge.
   * Preserve the pen-up gaps on surfaces facing away from the eye. */
  line(id: string, points: V[], options: Stroke = {}, order?: number) {
    if (!this.part.want(options.layer ?? 'ink')) return
    this.part.board.spend(Math.ceil((points.length * this.tiles.length) / 128))
    const runs: V[][] = []
    for (let j = 1; j < points.length; j++) {
      const a = points[j - 1]!,
        b = points[j]!,
        p = flat(a),
        q = flat(b)
      const lo = min([p, q]),
        hi = max([p, q])
      const bits: { u: number; v: number; tile: Tile }[] = []
      for (const tile of this.tiles) {
        if (!overlap(tile, lo, hi)) continue
        let u = 0,
          v = 1
        for (const edge of tile.planes) {
          const x = value(p, edge),
            y = value(q, edge)
          if (x < -1e-10 && y < -1e-10) {
            u = 1
            break
          }
          if (x < -1e-10) u = Math.max(u, x / (x - y))
          if (y < -1e-10) v = Math.min(v, x / (x - y))
        }
        if (v - u <= 1e-9) continue
        if (order === undefined) bits.push({ u, v, tile })
        else for (const [l, r] of uncovered(tile, p, q, u, v, order)) bits.push({ u: l, v: r, tile })
      }
      let done = 0
      for (const { tile, u, v } of bits.sort((a, b) => a.u - b.u)) {
        if (v <= done + 1e-9) continue
        const start = tile.xyz(lerp2(p, q, Math.max(done, u))),
          end = tile.xyz(lerp2(p, q, v))
        const trail = runs.at(-1)
        if (trail && dist(trail.at(-1)!, start) < 1e-7) trail.push(end)
        else runs.push([start, end])
        done = v
      }
    }
    for (const run of runs)
      this.part.line(id, run, { ...options, lift: this.part.cam.curved ? 0.003 : 0.0001 })
  }
  /** Any convex perimeter, or a sequence of adjacent convex strips. */
  fill(id: string, pieces: V[][], color: string, inkFill?: string, priority?: number) {
    if (!this.part.want('values') && !inkFill && (!priority || !this.part.want('ink'))) return
    this.part.board.spend(Math.ceil((pieces.length * this.tiles.length) / 128))
    const order = priority ?? ++this.order
    const touched = new Map<Face, Print>()
    for (const piece of pieces) {
      const uv = piece.map(flat),
        lo = min(uv),
        hi = max(uv)
      for (const tile of this.tiles) {
        if (!overlap(tile, lo, hi)) continue
        let poly = uv
        for (const edge of tile.planes) {
          poly = positiveHalf(poly, edge)
          if (poly.length < 3) break
        }
        if (poly.length < 3) continue
        const image = poly.map(tile.screen)
        if (!substantial(image)) continue
        this.part.board.spend(image.length)
        let print = touched.get(tile.host)
        if (!print) {
          print = {
            id: this.part.owner + '-' + this.part.prefix + id,
            order,
            color,
            inkFill,
            polys: [],
            meter: this.meters.get(id),
          }
          touched.set(tile.host, print)
          ;(tile.host.prints ??= []).push(print)
        }
        print.polys.push(image)
        if (priority) (print.masks ??= []).push(poly.map((q) => barycentric(tile, q)))
      }
    }
  }
  band(id: string, rows: V[][], options: Surface) {
    const a = rows.map((row) => row[0]!),
      b = rows.map((row) => row.at(-1)!)
    const pieces = a.slice(1).map((v, i) => [a[i]!, v, b[i + 1]!, b[i]!])
    this.fill(id, pieces, options.color ?? '#c9c7bc', options.inkFill)
    if (options.pen !== false)
      this.line(id + '-edge', close([...a, ...b.reverse()]), {
        pen: options.pen ?? 'rim',
        weight: options.weight,
      })
  }
}
