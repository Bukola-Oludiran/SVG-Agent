import { z } from 'zod'
import { finite, hex, path, M, L, C, Z, xy, color } from './art'
import { mixHex } from '../ir/lighting'
import type { Def, PathCmd, Shape } from '../ir/types'

const node = z
  .object({ y: finite.min(-10).max(10), slope: finite.min(-8).max(8).default(0), color: hex })
  .strict()
export const gradientMesh = z
  .object({
    columns: z.array(finite.min(-10).max(10)).min(2).max(8),
    rows: z.array(z.array(node).min(2).max(8)).min(2).max(8),
    tolerance: finite.positive().max(255).default(3),
    maxStrips: finite.int().min(1).max(192).default(96),
    fallback: z.tuple([hex, hex]).optional(),
  })
  .strict()
  .superRefine(({ columns: x, rows }, ctx) => {
    const issue = (message: string) => ctx.addIssue({ code: 'custom', message })
    if (x.some((v, i) => i > 0 && v - x[i - 1]! < 0.001))
      return issue('Mesh columns must increase from left to right')
    for (const [j, row] of rows.entries()) {
      if (row.length !== x.length) return issue('Each mesh row needs one shared node per column')
      if ((j === 0 || j === rows.length - 1) && row.some((n) => n.y !== row[0]!.y || n.slope !== 0))
        return issue('Keep the outer mesh rows horizontal')
      if (!j) continue
      // Differences of corresponding Bernstein coefficients bound the gap over the entire edge.
      const prev = rows[j - 1]!
      for (const [i, p] of row.entries()) {
        const q = prev[i]!
        for (const k of [i - 1, i, i + 1]) {
          if (x[k] === undefined) continue
          if (p.y - q.y + ((p.slope - q.slope) * (x[k]! - x[i]!)) / 3 < 0.0001)
            return issue('Folded or degenerate Bézier row in mesh')
        }
      }
    }
  })
export type GradientMesh = z.infer<typeof gradientMesh>
export type MeshBudget = { strips: number; stops: number }
type Row = GradientMesh['rows'][number]
const lerp = (a: number, b: number, t: number) => a + (b - a) * t
const edge = (row: Row, x: number[], i: number, reverse = false) => {
  const k = reverse ? i - 1 : i + 1,
    a = row[i]!,
    b = row[k]!,
    u = x[i]!,
    v = x[k]!,
    d = (v - u) / 3
  return C(u + d, a.y + a.slope * d, v - d, b.y - b.slope * d, v, b.y)
}
function band(bottom: Row, top: Row, x: number[]) {
  const last = x.length - 1
  const commands: PathCmd[] = [M(x[0]!, bottom[0]!.y)]
  for (let i = 0; i < last; i++) commands.push(edge(bottom, x, i))
  commands.push(L(x[last]!, top[last]!.y))
  for (let i = last; i > 0; i--) commands.push(edge(top, x, i, true))
  return [...commands, Z]
}
export function compileMesh(
  id: string,
  input: z.input<typeof gradientMesh>,
  budget: MeshBudget = { strips: 192, stops: 1536 },
) {
  const { columns: x, rows, maxStrips, tolerance, fallback } = gradientMesh.parse(input)
  const parts: Shape[] = [],
    defs: Def[] = []
  const last = x.length - 1,
    top = rows.at(-1)!,
    bottom = rows[0]!
  let delta = 0
  for (const [j, row] of rows.slice(1).entries())
    for (const [i, p] of row.entries()) {
      const prev = rows[j]![i]!.color
      for (const k of [1, 3, 5])
        delta = Math.max(
          delta,
          Math.abs(parseInt(prev.slice(k, k + 2), 16) - parseInt(p.color.slice(k, k + 2), 16)),
        )
    }
  // Bilinear sRGB. Sampling a strip at its midpoint incurs half its vertical
  // range, plus rounding to 8-bit stops. All patches use the same subdivisions.
  const depth = tolerance <= 0.5 ? Infinity : Math.max(1, Math.ceil(delta / (2 * (tolerance - 0.5))))
  const strips = depth * (rows.length - 1)
  const reason =
    strips > maxStrips || strips > budget.strips || strips * x.length > budget.stops
      ? strips > 192
        ? 'color tolerance'
        : 'strip or stop budget'
      : undefined
  if (reason) {
    const [a, b] = fallback ?? [bottom[0]!.color, top[last]!.color]
    const name = id + '-linear'
    defs.push({
      kind: 'linearGradient',
      id: name,
      from: xy(0, 0),
      to: xy(0, 1),
      stops: [
        { offset: 0, color: color(a) },
        { offset: 1, color: color(b) },
      ],
    })
    parts.push(path(id + '-fallback', band(bottom, top, x), name))
    return { parts, defs, report: { mode: 'linear' as const, reason, strips: 1, stops: 2 } }
  }
  budget.strips -= strips
  budget.stops -= strips * x.length
  function at(t: number) {
    const j = Math.min(rows.length - 2, Math.floor(t / depth)),
      v = t / depth - j
    return rows[j]!.map((p, i) => {
      const q = rows[j + 1]![i]!
      return { y: lerp(p.y, q.y, v), slope: lerp(p.slope, q.slope, v), color: mixHex(p.color, q.color, v) }
    })
  }
  for (let k = 0; k < strips; k++) {
    const name = id + '-ramp-' + k
    defs.push({
      kind: 'linearGradient',
      id: name,
      from: xy(0, 0),
      to: xy(1, 0),
      stops: at(k + 0.5).map((p, i) => ({
        offset: (x[i]! - x[0]!) / (x[last]! - x[0]!),
        color: color(p.color),
      })),
    })
    // Extend to the far edge so even subpixel bands have an opaque underpaint.
    // Place opacity and clipping on the group, once.
    parts.push({ ...path(id + '-band-' + k, band(at(k), top, x), name), meshBand: true })
  }
  return {
    parts,
    defs,
    report: {
      mode: 'mesh' as const,
      subdivisions: depth,
      strips,
      stops: strips * x.length,
      channelError: delta / (2 * depth) + 0.5,
    },
  }
}
