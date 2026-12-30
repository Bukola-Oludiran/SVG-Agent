// Merge visible same-material polygons before writing SVG. Internal edges
// cancel in opposite pairs. A clipped facet can meet two others at a T, so
// split the remaining long edges at collinear endpoints before tracing them.
// Both operations preserve the winding number, including holes and islands.
import { type P, det, distance2 } from './space'
import { oriented } from './media'
type Edge = [number, number]
const precision = 1e7
const integer = 2 ** 25
const key = (x: number, y: number) => Math.round(x * precision) * integer + Math.round(y * precision)
function add(open: Map<number, Map<number, number>>, a: number, b: number) {
  if (a === b) return
  const other = open.get(b)
  const n = other?.get(a)
  if (n) {
    if (n > 1) other!.set(a, n - 1)
    else other!.delete(a)
    return
  }
  let row = open.get(a)
  if (!row) open.set(a, (row = new Map()))
  row.set(b, (row.get(b) ?? 0) + 1)
}
function* edges(open: Map<number, Map<number, number>>): Generator<Edge> {
  for (const [a, row] of open) for (const [b, n] of row) for (let i = 0; i < n; i++) yield [a, b]
}
const tol = 2.2 / precision
export function boundaries(polys: P[][]) {
  const points: P[] = [],
    ids = new Map<number, number>()
  const vertex = ([x, y]: P) => {
    const k = key(x, y),
      known = ids.get(k)
    if (known !== undefined) return known
    const i = points.length
    points.push([Math.round(x * precision) / precision, Math.round(y * precision) / precision])
    ids.set(k, i)
    return i
  }
  let open = new Map<number, Map<number, number>>()
  for (const poly of polys) {
    if (poly.length < 3) continue
    const vs = oriented(poly).map(vertex)
    let prev = vs[vs.length - 1]!
    for (const i of vs) {
      add(open, prev, i)
      prev = i
    }
  }
  const first = [...edges(open)]
  if (first.length >= 5) {
    const alive = new Set(first.map((e) => e[0]))
    const bins = Math.min(220, Math.max(4, Math.floor(Math.sqrt(alive.size))))
    const cells = new Map<number, number[]>()
    const bin = (t: number) => Math.min(bins, Math.max(0, Math.floor(((t + 1) * bins) / 2)))
    for (const i of alive) {
      const [x, y] = points[i]!,
        id = bin(y) * (bins + 1) + bin(x)
      if (!cells.has(id)) cells.set(id, [])
      cells.get(id)!.push(i)
    }
    open = new Map()
    // A busy patch of hair can occupy a single cell. Charging every
    // vertex in it for every short edge used to starve later contacts
    // of their split budget, leaving internal diagonals in the brush rim.
    // Index dense cells lazily on the shorter axis of the query box.
    const ordered = [new Map<number, number[]>(), new Map<number, number[]>()] as const
    const lower = (xs:number[], axis:0|1, value:number) => {
      let a=0,b=xs.length
      while(a<b){
        const mid=(a+b)>>>1
        if(points[xs[mid]!]![axis]<value)a=mid+1
        else b=mid
      }
      return a
    }
    // Keep a finite guard against malformed inputs with many shared spans.
    let budget = first.length * 120 + 3000
    for (const [a, b] of first) {
      const p = points[a]!,
        q = points[b]!,
        d = distance2(p, q)
      const hits: Edge[] = []
      if (d > tol * 2 && budget > 0) {
        const minX = bin(Math.min(p[0], q[0]) - tol),
          minY = bin(Math.min(p[1], q[1]) - tol)
        const maxX = bin(Math.max(p[0], q[0]) + tol),
          maxY = bin(Math.max(p[1], q[1]) + tol)
        outer: for (let i = minY; i <= maxY; i++)
          for (let j = minX; j <= maxX; j++) {
            const id=i*(bins+1)+j
            let cell = cells.get(id)
            if (--budget < 0) break outer
            if (!cell) continue
            let start=0,end=cell.length
            if(end>48){
              const axis=Math.abs(p[0]-q[0])<Math.abs(p[1]-q[1])?0:1
              const map=ordered[axis]
              let sorted=map.get(id)
              if(!sorted){
                sorted=cell.slice().sort((a,b)=>points[a]![axis]-points[b]![axis])
                map.set(id,sorted)
              }
              cell=sorted
              start=lower(cell,axis,Math.min(p[axis],q[axis])-tol)
              end=lower(cell,axis,Math.max(p[axis],q[axis])+2*tol)
              budget-=2*Math.ceil(Math.log2(cell.length))
            }
            budget-=end-start
            if (budget < 0) break outer
            for(let k=start;k<end;k++){
              const c=cell[k]!
              if (c === a || c === b) continue
              const r = points[c]!
              if (Math.abs(det(p, q, r)) > tol * d) continue
              const t = ((r[0] - p[0]) * (q[0] - p[0]) + (r[1] - p[1]) * (q[1] - p[1])) / d
              if (t > tol && t < d - tol) hits.push([t, c])
            }
          }
      }
      let prev = a
      for (const [, id] of hits.sort((u, v) => u[0] - v[0])) {
        add(open, prev, id)
        prev = id
      }
      add(open, prev, b)
    }
  }
  const loops: P[][] = []
  for (const [start, row] of open)
    while (row.size) {
      const loop = [points[start]!]
      let current = start
      do {
        const choices = open.get(current)!
        let next = choices.keys().next().value!
        if (choices.size > 1 && loop.length > 1) {
          const p = loop[loop.length - 2]!,
            q = points[current]!
          let best = -Infinity
          for (const end of choices.keys()) {
            const r = points[end]!
            const theta = Math.atan2(
              det(p, q, r),
              (q[0] - p[0]) * (r[0] - q[0]) + (q[1] - p[1]) * (r[1] - q[1]),
            )
            if (theta > best) {
              best = theta
              next = end
            }
          }
        }
        const n = choices.get(next)!
        if (n > 1) choices.set(next, n - 1)
        else choices.delete(next)
        current = next
        if (current !== start) loop.push(points[current]!)
      } while (current !== start)
      if (loop.length >= 3) {
        // A shared edge may survive quantization as a thin loop which
        // doubles back on itself. A fill outline would stroke it as a
        // hairline, even though its width is below the joining tolerance.
        const p = loop[0]!
        let area = 0,
          span = 0
        for (let i = 1; i < loop.length; i++) {
          area += det(p, loop[i - 1]!, loop[i]!)
          span = Math.max(span, distance2(p, loop[i]!))
        }
        if (Math.abs(area) > tol * span) loops.push(loop)
      }
    }
  return loops
}
