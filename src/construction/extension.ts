import type { Section } from './sections'
import { clamp } from './space'

export type ExtensionEnd = Pick<Section, 'x' | 'low' | 'high' | 'halfWidth'> &
  Partial<Pick<Section, 'offset' | 'power'>>
export type SectionTangent = Omit<Section, 'x'>

/** Extend the surface with its own cubic in station space. The X handle
 * at the join is shared by all rails. Shorten it as needed so the four
 * controls have strictly positive height, width and exponent. The convex
 * hull property keeps each intermediate section valid. */
export function continueSections(start: Section, slopes: SectionTangent, end: ExtensionEnd, sign: 1 | -1) {
  const span = (end.x - start.x) * sign
  if (!(span > 1e-6)) throw Error('An extension must go beyond its end of the original profile')
  if (end.high <= end.low || end.halfWidth <= 0) throw Error('Give the extension a positive height and width')
  const destination: Section = { ...start, ...end }
  let handle = span / 3
  const protect = (value: number, slope: number) => {
    if (slope * sign < 0) handle = Math.min(handle, (0.82 * value) / Math.abs(slope))
  }
  protect(start.halfWidth, slopes.halfWidth)
  protect(start.power, slopes.power)
  protect(start.high - start.low, slopes.high - slopes.low)
  if (!(handle > span * 1e-12)) throw Error('The end tangent is too steep. Add a station before the join.')
  const at = (x: number): Section => {
    const desired = sign * (x - start.x)
    if (desired < -1e-8 || desired > span + 1e-8) throw Error('Requested station outside the extension')
    if (desired <= 0) return { ...start }
    if (desired >= span) return { ...destination }
    // Invert a strictly monotonic Bézier abscissa by bisection. An
    // unshortened handle gives the ordinary linear parameter exactly.
    let a = 0,
      b = 1,
      t = clamp(desired / span)
    if (handle < span / 3)
      for (let i = 0; i < 52; i++) {
        const q = span * t + 3 * (handle - span / 3) * t * (1 - t) ** 2
        if (q < desired) a = t
        else b = t
        t = (a + b) / 2
      }
    const weight = t * t * (3 - 2 * t),
      pull = sign * handle * 3 * t * (1 - t) ** 2
    const value = (key: keyof SectionTangent) =>
      start[key] * (1 - weight) + destination[key] * weight + slopes[key] * pull
    return {
      x,
      low: value('low'),
      high: value('high'),
      halfWidth: value('halfWidth'),
      offset: value('offset'),
      power: value('power'),
    }
  }
  return { at, station: start.x, end: end.x, handle, slopes }
}
