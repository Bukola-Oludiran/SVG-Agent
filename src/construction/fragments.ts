import { type P, clamp } from './space'

/** A large background face may be cut into many convex islands. Use
 * local cells for the resulting polygons, indexing each by every cell
 * its bounds intersect. Bounds can only reject a pair. The analytic
 * depth and edge tests still decide which parts of a polygon survive. */
export class FragmentBins {
  private readonly entries = new Map<P[], Set<P[]>[]>()
  private readonly grid = new Map<number, Set<P[]>>()
  private readonly broad = new Set<P[]>()
  private readonly horizontal: (x: number) => number
  private readonly vertical: (y: number) => number
  get size() {
    return this.entries.size
  }
  constructor(lo: P, hi: P, initial: P[][]) {
    const axis = (a: number, b: number) => {
      const origin = Math.max(a, -1),
        span = Math.max(0.00001, Math.min(b, 1) - origin)
      return (p: number) => clamp(Math.floor((24 * (p - origin)) / span), 0, 23)
    }
    this.horizontal = axis(lo[0], hi[0])
    this.vertical = axis(lo[1], hi[1])
    for (const p of initial) this.insert(p)
  }
  insert(p: P[]) {
    let l = 23,
      r = 0,
      b = 23,
      t = 0
    for (const [x, y] of p) {
      const i = this.horizontal(x),
        j = this.vertical(y)
      l = Math.min(i, l)
      r = Math.max(i, r)
      b = Math.min(j, b)
      t = Math.max(j, t)
    }
    const cells: Set<P[]>[] = []
    const put = (cell: Set<P[]>) => {
      cell.add(p)
      cells.push(cell)
    }
    if ((r - l + 1) * (t - b + 1) > 24) put(this.broad)
    else
      for (let j = b; j <= t; j++)
        for (let i = l; i <= r; i++) {
          const key = 24 * j + i
          let set = this.grid.get(key)
          if (!set) this.grid.set(key, (set = new Set()))
          put(set)
        }
    this.entries.set(p, cells)
  }
  remove(p: P[]) {
    for (const set of this.entries.get(p)!) set.delete(p)
    this.entries.delete(p)
  }
  all() {
    return [...this.entries.keys()]
  }
  query(lo: P, hi: P) {
    const l = this.horizontal(lo[0]),
      r = this.horizontal(hi[0]),
      b = this.vertical(lo[1]),
      t = this.vertical(hi[1])
    const tiles = (r - l + 1) * (t - b + 1)
    // Always take a snapshot before writing fragments from this cut.
    if (tiles > Math.min(this.size, 64)) return { parts: this.all(), visits: this.size }
    const selected = new Set(this.broad)
    let visits = this.broad.size
    for (let j = b; j <= t; j++)
      for (let i = l; i <= r; i++) {
        const cell = this.grid.get(24 * j + i)
        if (!cell) continue
        visits += cell.size
        for (const p of cell) selected.add(p)
      }
    return { parts: selected, visits }
  }
}
