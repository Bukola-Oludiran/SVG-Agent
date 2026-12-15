import type { Color, Def, EllipseShape, Group, PathCmd, PathShape, Shape } from '../ir/types'
import { z } from 'zod'

export const hex = z.string().regex(/^#[0-9a-f]{6}$/i)
export const finite = z.number().finite()
export const unit = finite.min(0).max(1)
export const signed = finite.min(-1).max(1)
export const pair = z.tuple([finite, finite])
export type Point = [number, number]
export const xy = (x: number, y: number) => ({ x, y })
export const M = (x: number, y: number): PathCmd => ({ op: 'M', to: xy(x, y) })
export const L = (x: number, y: number): PathCmd => ({ op: 'L', to: xy(x, y) })
export const Q = (a: number, b: number, x: number, y: number): PathCmd => ({
  op: 'Q',
  c: xy(a, b),
  to: xy(x, y),
})
export const C = (a: number, b: number, c: number, d: number, x: number, y: number): PathCmd => ({
  op: 'C',
  c1: xy(a, b),
  c2: xy(c, d),
  to: xy(x, y),
})
export const Z: PathCmd = { op: 'Z' }
export const color = (value: string): Color =>
  value === 'none'
    ? { kind: 'none' }
    : value.startsWith('#')
      ? { kind: 'hex', value }
      : { kind: 'url', id: value }
export const paint = (fill: string, stroke = 'none', strokeWidth = 0.01) => ({
  fill: color(fill),
  stroke: color(stroke),
  ...(stroke === 'none'
    ? {}
    : { strokeWidth, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const }),
})
export const path = (
  id: string,
  commands: PathCmd[],
  fill: string,
  stroke?: string,
  width?: number,
): PathShape => ({ id, kind: 'path', commands, paint: paint(fill, stroke, width) })
export const ink = (
  id: string,
  commands: PathCmd[],
  fill: string,
  width: number,
  pressure?: number[],
): PathShape => ({ ...path(id, commands, fill), brush: { type: 'ink', brush: 'anime-ink', width, pressure } })
export const oval = (
  id: string,
  x: number,
  y: number,
  rx: number,
  ry: number,
  fill: string,
  stroke?: string,
  width?: number,
): EllipseShape => ({ id, kind: 'ellipse', center: xy(x, y), rx, ry, paint: paint(fill, stroke, width) })
export const group = (id: string, children: Shape[], clip?: string): Group => ({
  id,
  kind: 'group',
  children,
  clip,
  documentUnits: true,
})
export const gradient = (id: string, colors: string[]): Def => ({
  kind: 'linearGradient',
  id,
  from: xy(0, 0),
  to: xy(0, 1),
  stops: colors.map((v, i) => ({ offset: i / (colors.length - 1), color: color(v) })),
})
export const star = (id: string, x: number, y: number, r: number, fill: string) =>
  path(
    id,
    [
      M(x, y + r),
      Q(x + 0.07 * r, y + 0.06 * r, x + 0.73 * r, y),
      Q(x + 0.05 * r, y - 0.05 * r, x, y - r),
      Q(x - 0.05 * r, y - 0.05 * r, x - 0.73 * r, y),
      Q(x - 0.05 * r, y + 0.05 * r, x, y + r),
      Z,
    ],
    fill,
  )
export interface Drawing {
  parts: Shape[]
  defs?: Def[]
  controls?: unknown
}
