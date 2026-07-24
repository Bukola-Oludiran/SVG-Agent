import type { Paint, PolygonShape, Vec2 } from '../ir/types'
import { hashId, mulberry32 } from '../compile/prng'

export interface TornPaperOpts {
  center?: Vec2
  width: number
  height: number
  teethPerEdge?: number
  roughness?: number
  seed?: number
  id?: string
  paint?: Paint
}

/** Deterministic jagged paper silhouette suitable as a visible paper layer or luminance mask. */
export function tornPaper(opts: TornPaperOpts): PolygonShape {
  if (!Number.isFinite(opts.width) || opts.width <= 0 || !Number.isFinite(opts.height) || opts.height <= 0) throw new Error('torn paper width and height must be finite and > 0')
  const teeth = opts.teethPerEdge ?? 14
  if (!Number.isInteger(teeth) || teeth < 3 || teeth > 64) throw new Error('teethPerEdge must be an integer from 3 to 64')
  const maxRoughness = Math.min(opts.width, opts.height) * 0.12
  const roughness = opts.roughness ?? Math.min(opts.width, opts.height) * 0.025
  if (!Number.isFinite(roughness) || roughness < 0 || roughness > maxRoughness) throw new Error(`roughness must be from 0 to ${maxRoughness}`)
  const c = opts.center ?? { x: 0, y: 0 }
  if (!Number.isFinite(c.x) || !Number.isFinite(c.y)) throw new Error('center must contain finite coordinates')
  const left = c.x - opts.width / 2
  const right = c.x + opts.width / 2
  const bottom = c.y - opts.height / 2
  const top = c.y + opts.height / 2
  const random = mulberry32((opts.seed ?? 1) ^ hashId(opts.id ?? 'torn-paper'))
  const jitter = (): number => (random() * 2 - 1) * roughness
  const points: Vec2[] = []
  for (let i = 0; i < teeth; i++) points.push({ x: left + (opts.width * i) / teeth, y: bottom + jitter() })
  for (let i = 0; i < teeth; i++) points.push({ x: right + jitter(), y: bottom + (opts.height * i) / teeth })
  for (let i = 0; i < teeth; i++) points.push({ x: right - (opts.width * i) / teeth, y: top + jitter() })
  for (let i = 0; i < teeth; i++) points.push({ x: left + jitter(), y: top - (opts.height * i) / teeth })
  return {
    kind: 'polygon',
    points,
    ...(opts.id ? { id: opts.id } : {}),
    ...(opts.paint ? { paint: opts.paint } : {}),
  }
}
