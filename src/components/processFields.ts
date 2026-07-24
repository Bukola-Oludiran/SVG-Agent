import type { Group, Paint, Vec2 } from '../ir/types'
import { hashId, mulberry32 } from '../compile/prng'

export type ProcessFieldKind = 'halftone' | 'stipple' | 'pixel'
export type ProcessFieldTone = 'flat' | 'linear' | 'radial'

export interface ProcessFieldOpts {
  kind: ProcessFieldKind
  center?: Vec2
  width: number
  height: number
  columns: number
  rows: number
  /** Optional row-major tone values. Exactly rows×columns entries in 0..1. */
  values?: readonly number[]
  tone?: ProcessFieldTone
  angleDeg?: number
  minTone?: number
  maxTone?: number
  density?: number
  seed?: number
  maxDotsPerCell?: number
  id?: string
  paint?: Paint
}

const MAX_FIELD_CELLS = 4096
const MAX_FIELD_MARKS = 4096

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value))
}

function assertFinitePositive(name: string, value: number): void {
  if (!Number.isFinite(value) || value <= 0) throw new Error(`${name} must be finite and > 0`)
}

function toneAt(opts: ProcessFieldOpts, row: number, column: number): number {
  const explicit = opts.values?.[row * opts.columns + column]
  if (explicit != null) return clamp01(explicit)
  const min = clamp01(opts.minTone ?? (opts.tone === 'flat' || !opts.tone ? 0.65 : 0.08))
  const max = clamp01(opts.maxTone ?? (opts.tone === 'flat' || !opts.tone ? min : 0.92))
  if ((opts.tone ?? 'flat') === 'flat') return min
  const nx = ((column + 0.5) / opts.columns) * 2 - 1
  const ny = 1 - ((row + 0.5) / opts.rows) * 2
  let amount: number
  if (opts.tone === 'radial') {
    amount = 1 - Math.min(1, Math.hypot(nx, ny) / Math.SQRT2)
  } else {
    const theta = ((opts.angleDeg ?? 0) * Math.PI) / 180
    const projection = nx * Math.cos(theta) + ny * Math.sin(theta)
    amount = clamp01(projection / Math.SQRT2 + 0.5)
  }
  return clamp01((min + (max - min) * amount) * (opts.density ?? 1))
}

/**
 * Deterministically lower a governed print/pixel process field into ordinary editable MoonXML IR.
 * The result is bounded, contains no filters or raster data, and is stable for a fixed option set.
 */
export function processField(opts: ProcessFieldOpts): Group {
  assertFinitePositive('width', opts.width)
  assertFinitePositive('height', opts.height)
  if (opts.center && (!Number.isFinite(opts.center.x) || !Number.isFinite(opts.center.y))) throw new Error('center must contain finite coordinates')
  if (opts.tone && !(['flat', 'linear', 'radial'] as const).includes(opts.tone)) throw new Error('tone must be flat, linear, or radial')
  if (opts.angleDeg != null && !Number.isFinite(opts.angleDeg)) throw new Error('angleDeg must be finite')
  for (const [name, value] of [['minTone', opts.minTone], ['maxTone', opts.maxTone], ['density', opts.density]] as const) {
    if (value != null && (!Number.isFinite(value) || value < 0 || value > 1)) throw new Error(`${name} must be from 0 to 1`)
  }
  if (opts.seed != null && !Number.isFinite(opts.seed)) throw new Error('seed must be finite')
  if (!Number.isInteger(opts.columns) || opts.columns < 1 || opts.columns > 64) throw new Error('columns must be an integer from 1 to 64')
  if (!Number.isInteger(opts.rows) || opts.rows < 1 || opts.rows > 64) throw new Error('rows must be an integer from 1 to 64')
  const cells = opts.columns * opts.rows
  if (cells > MAX_FIELD_CELLS) throw new Error(`process field exceeds the ${MAX_FIELD_CELLS}-cell budget`)
  if (opts.values && opts.values.length !== cells) throw new Error(`values must contain exactly ${cells} row-major entries`)
  if (opts.values?.some((value) => !Number.isFinite(value) || value < 0 || value > 1)) throw new Error('values must contain only numbers from 0 to 1')
  const maxDots = opts.maxDotsPerCell ?? 3
  if (!Number.isInteger(maxDots) || maxDots < 1 || maxDots > 6) throw new Error('maxDotsPerCell must be an integer from 1 to 6')

  const center = opts.center ?? { x: 0, y: 0 }
  const cellWidth = opts.width / opts.columns
  const cellHeight = opts.height / opts.rows
  const minCell = Math.min(cellWidth, cellHeight)
  const children: Group['children'] = []
  const random = mulberry32((opts.seed ?? 1) ^ hashId(opts.id ?? `${opts.kind}-field`))
  const childId = (row: number, column: number, dot?: number): string | undefined =>
    opts.id ? `${opts.id}-r${row}c${column}${dot == null ? '' : `d${dot}`}` : undefined

  for (let row = 0; row < opts.rows; row++) {
    for (let column = 0; column < opts.columns; column++) {
      const tone = toneAt(opts, row, column)
      if (tone <= 0) continue
      const x = center.x - opts.width / 2 + (column + 0.5) * cellWidth
      const y = center.y + opts.height / 2 - (row + 0.5) * cellHeight
      if (opts.kind === 'halftone') {
        const r = minCell * 0.47 * Math.sqrt(tone)
        children.push({ kind: 'circle', center: { x, y }, r, ...(childId(row, column) ? { id: childId(row, column) } : {}) })
      } else if (opts.kind === 'pixel') {
        if (tone < 0.5) continue
        children.push({
          kind: 'rect', center: { x, y }, width: cellWidth, height: cellHeight,
          ...(childId(row, column) ? { id: childId(row, column) } : {}),
        })
      } else {
        const exactDots = tone * maxDots
        const dotCount = Math.floor(exactDots) + (random() < exactDots % 1 ? 1 : 0)
        for (let dot = 0; dot < dotCount; dot++) {
          if (children.length >= MAX_FIELD_MARKS) throw new Error(`process field exceeds the ${MAX_FIELD_MARKS}-mark budget`)
          const margin = 0.16
          const dx = (random() - 0.5) * cellWidth * (1 - margin * 2)
          const dy = (random() - 0.5) * cellHeight * (1 - margin * 2)
          const r = minCell * (0.065 + random() * 0.045)
          children.push({
            kind: 'circle', center: { x: x + dx, y: y + dy }, r,
            ...(childId(row, column, dot) ? { id: childId(row, column, dot) } : {}),
          })
        }
      }
    }
  }

  return {
    kind: 'group',
    ...(opts.id ? { id: opts.id } : {}),
    ...(opts.paint ? { paint: opts.paint } : {}),
    children,
  }
}

export const halftoneField = (opts: Omit<ProcessFieldOpts, 'kind'>): Group => processField({ ...opts, kind: 'halftone' })
export const stippleField = (opts: Omit<ProcessFieldOpts, 'kind'>): Group => processField({ ...opts, kind: 'stipple' })
export const pixelGrid = (opts: Omit<ProcessFieldOpts, 'kind'>): Group => processField({ ...opts, kind: 'pixel' })
