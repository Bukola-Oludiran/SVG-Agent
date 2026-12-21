import { type P, type V, dist, lerp } from './space'
import type { Face } from './visibility'

/** Each ring starts at +Z. The last strip has two valid coordinates at
 * the seam. Preserve its winding through trims and lens subdivision. */
type Address = { x: number; run: number; length: number }
function continuous(a: Address, nearEnd: boolean) {
  return nearEnd && a.run < 1e-10 ? a.length : a.run
}
export class ArcChart {
  readonly sheets = new WeakMap<Face, P[][]>()
  private nodes: Address[] = []
  constructor(rings: ((turn: number) => V)[], count: number) {
    // Match the vertices exactly. Use substeps between them to measure the
    // curved travel even if the artist asked for a coarse visible mesh.
    const step = Math.ceil(256 / count)
    for (const ring of rings) {
      let a = ring(0),
        run = 0
      const row: Address[] = []
      for (let j = 0; j < count; j++) {
        row.push({ x: a[0], run, length: 0 })
        for (let k = 1; k <= step; k++) {
          const b = ring((j + k / step) / count)
          run += dist(a, b)
          a = b
        }
      }
      for (const q of row) {
        q.length = run
        this.nodes.push(q)
      }
    }
  }
  split(k: number, i: number, j: number, t: number) {
    const a = this.nodes[i],
      b = this.nodes[j]
    if (!a || !b) return // A cap center has no wrap coordinates.
    const end = a.run > a.length / 2 || b.run > b.length / 2
    this.nodes[k] = {
      x: lerp(a.x, b.x, t),
      length: lerp(a.length, b.length, t),
      run: lerp(continuous(a, end), continuous(b, end), t),
    }
  }
  facet(f: Face, i: number, j: number, k: number) {
    const a = this.nodes[i],
      b = this.nodes[j],
      c = this.nodes[k]
    if (!a || !b || !c) return
    const row = [a, b, c],
      end = row.some((v) => v.run > v.length / 2)
    // The positive and negative maps meet at zero. Together they allow a
    // graphic to travel from the seam in either direction by one full lap.
    this.sheets.set(
      f,
      [0, 1].map((n) => row.map((v) => [v.x, continuous(v, end) - n * v.length] as P)),
    )
  }
}
