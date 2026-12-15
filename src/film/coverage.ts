import { z } from 'zod'
import type { FilmProject } from './core'
import { place, type TraceFrame } from './trace'
import type { Point } from '../motion/spaces'

const id = z.string().trim().min(1).max(128)
const frame = z.number().int().nonnegative()
const point = z.tuple([z.number().finite(), z.number().finite()])
const part = z.object({ target: id, point }).strict()
const strip = z
  .object({
    id,
    shot: id,
    start: frame,
    end: frame,
    front: part,
    under: part,
    from: point,
    to: point,
    edgePx: z.number().finite().min(0).max(8).default(0),
    minOverlap: z.number().min(0).max(1),
    maxPivotPx: z.number().finite().nonnegative().optional(),
    cropWidth: z.number().int().min(64).max(1024).default(320),
    openings: z
      .array(z.object({ pose: id, start: frame, end: frame }).strict())
      .default([]),
  })
  .strict()
const schema = z
  .object({ version: z.literal(1), checks: z.array(strip).min(1).max(32) })
  .strict()
export type CoverageCheck = z.infer<typeof strip>
export function parseCoverage(input: unknown, film: FilmProject) {
  const plan = schema.parse(input)
  if (new Set(plan.checks.map((c) => c.id)).size !== plan.checks.length)
    throw Error('Duplicate coverage check')
  let count = 0
  for (const c of plan.checks) {
    const shot = film.shots.find((s) => s.id === c.shot)
    if (!shot || c.end <= c.start || c.end > shot.durationFrames)
      throw Error('Invalid shot interval for ' + c.id)
    if (
      c.front.target === c.under.target ||
      c.from.every((n, i) => n === c.to[i])
    )
      throw Error('Use two parts and a nonzero strip')
    let last = c.start
    for (const o of c.openings) {
      if (o.start < last || o.end <= o.start || o.end > c.end)
        throw Error('Invalid opening in ' + c.id)
      last = o.end
    }
    count += c.end - c.start
  }
  if (count > 360) throw Error('Select at most 360 check frames per review')
  return plan
}
export function coverageTrace(c: CoverageCheck, film: FilmProject) {
  let offset = 0
  for (const shot of film.shots) {
    if (shot.id === c.shot) break
    offset += shot.durationFrames
  }
  const start = offset + c.start,
    end = offset + c.end
  return {
    version: 1,
    start,
    end,
    pairs: [
      {
        id: c.id,
        subject: c.front,
        support: c.under,
        tolerance: 0,
        contacts: [[start, end]],
      },
    ],
  }
}
// The local segment follows the foreground in M85 composition coordinates.
// Trim only the declared endpoints. Sample each remaining pixel cell once.
export function positions(
  c: CoverageCheck,
  row: TraceFrame,
  width: number,
  height: number,
) {
  const mark = row.measurements[0]!.subject
  if (!mark.matrix) return []
  const a = place(mark.matrix, c.from),
    b = place(mark.matrix, c.to)
  const dx = b[0] - a[0],
    dy = b[1] - a[1],
    length = Math.hypot(dx, dy)
  const inside = length - 2 * c.edgePx
  if (!Number.isFinite(inside) || inside < 1 || inside > 2048) return []
  const pixels = new Map<string, Point>()
  const n = Math.ceil(inside)
  for (let i = 0; i < n; i++) {
    const t = (c.edgePx + (inside * (i + 0.5)) / n) / length
    const x = Math.floor(a[0] + t * dx),
      y = Math.floor(a[1] + t * dy)
    if (x < 0 || x >= width || y < 0 || y >= height) return []
    pixels.set(x + ',' + y, [x, y])
  }
  return Array.from(pixels.values())
}
export type Hit = {
  front: boolean
  under: boolean
  layer: 'front' | 'under' | 'neither'
  delta: number
}
export type Status = 'pass' | 'fail' | 'unverified' | 'allowed'
export interface Reading {
  status: Status
  reason: string
  pivotPx?: number
  overlap?: number
  missingPx?: number
  uncoveredPx?: number
  layer?: Hit['layer'] | 'mixed'
  changed?: number
  samples?: number
  pose?: string
}
export function classify(
  c: CoverageCheck,
  local: number,
  pivotPx: number | undefined,
  hits: Hit[],
  issue?: string,
): Reading {
  if (
    issue ||
    !hits.length ||
    pivotPx === undefined ||
    !Number.isFinite(pivotPx)
  )
    return {
      status: 'unverified',
      reason: issue || 'No measurable samples',
      pivotPx,
    }
  const pose = c.openings.find((o) => o.start <= local && local < o.end)?.pose
  const overlap = hits.filter((h) => h.front && h.under).length / hits.length
  // Allow small differences from raster rounding. A stacked opaque pair
  // with reversed paint order still fails even if both colours are identical.
  const changed = hits.filter((h) => h.delta > 8).length
  const uncoveredPx = hits.filter(
    (h) => !h.front || h.layer !== 'front' || h.delta > 8,
  ).length
  const missingPx = hits.filter((h) => !(h.front && h.under)).length
  const layer = hits.every((h) => h.layer === hits[0]!.layer)
    ? hits[0]!.layer
    : 'mixed'
  const result = (status: Status, reason: string): Reading => ({
    status,
    reason,
    pivotPx,
    overlap,
    missingPx,
    uncoveredPx,
    changed,
    samples: hits.length,
    layer,
    pose,
  })
  if (c.maxPivotPx !== undefined && pivotPx > c.maxPivotPx)
    return result('fail', 'Pivot separation')
  if (hits.some((h) => h.layer === 'under' && h.front && h.under))
    return result('fail', 'Reversed layer order')
  if (uncoveredPx || overlap < c.minOverlap) {
    if (pose) return result('allowed', 'Intentional opening · ' + pose)
    if (uncoveredPx)
      return result(
        'fail',
        changed ? 'Underlying paint shows through' : 'Foreground coverage lost',
      )
    return result('fail', 'Insufficient fill overlap')
  }
  return result('pass', 'Coverage intact')
}
export interface Sample extends Reading {
  frame: number
  shotFrame: number
  projectFrame: number
}
export function summarize(rows: Sample[], fps: number) {
  if (!rows.length || rows.some((r, i) => r.frame !== rows[0]!.frame + i))
    throw Error('Incomplete coverage sequence')
  const failed = rows.filter((r) => r.status === 'fail')
  const unknown = rows.filter((r) => r.status === 'unverified')
  const runs: { start: number; end: number; status: Status }[] = []
  for (const r of rows) {
    const last = runs.at(-1)
    if (last?.status === r.status) last.end++
    else runs.push({ start: r.frame, end: r.frame + 1, status: r.status })
  }
  const severity = (r: Sample) =>
    r.reason === 'Pivot separation'
      ? r.pivotPx!
      : Math.max(r.uncoveredPx!, r.missingPx!)
  const worst = failed.reduce<Sample | undefined>(
    (a, r) => (!a || severity(r) > severity(a) ? r : a),
    undefined,
  )
  return {
    ok: !failed.length && !unknown.length,
    first: failed[0]?.frame,
    firstProjectFrame: failed[0]?.projectFrame,
    worst: worst?.frame,
    worstProjectFrame: worst?.projectFrame,
    firstUnknown: unknown[0]?.frame,
    unverified: unknown.length,
    failed: failed.length,
    seconds: failed.length / fps,
    runs,
  }
}
