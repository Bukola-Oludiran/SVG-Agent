import type { PropertyTrack } from '../../src/motion/types'
export type Point = [number, number]
export type Curve = (f: number) => number
export const tau = Math.PI * 2,
  sin = Math.sin,
  cos = Math.cos
export const round = (x: number) => Math.round(x * 1000) / 1000
export const ramp = (f: number, a: number, b: number) =>
  0.5 - 0.5 * cos(Math.max(0, Math.min(1, (f - a) / (b - a))) * Math.PI)
export const many = (n: number, fn: (i: number) => string) =>
  Array.from({ length: n }, (_, i) => fn(i)).join('')
export const path = (d: string, c: string, a = '') =>
  `<path fill="${c}" d="${d}" ${a}/>`
export const line = (d: string, c: string, w: number, a = '') =>
  path(
    d,
    'none',
    `stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${a}`,
  )
export const dot = (x: number, y: number, r: number, c: string, a = '') =>
  `<circle cx="${round(x)}" cy="${round(y)}" r="${r}" fill="${c}" ${a}/>`
export const oval = (
  x: number,
  y: number,
  rx: number,
  ry: number,
  c: string,
  a = '',
) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${c}" ${a}/>`
export const rect = (
  x: number,
  y: number,
  w: number,
  h: number,
  c: string,
  a = '',
) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}" ${a}/>`
export const g = (id: string, body: string, x = 0, y = 0, s = 1, a = '') =>
  `<g ${id ? 'id="' + id + '" data-motion-units="document"' : ''} transform="translate(${round(x)} ${round(y)}) scale(${s})" ${a}>${body}</g>`
export const op = (x: number) => 'opacity="' + round(x) + '"'
export const ink = '#101d33',
  cream = '#fff1cf',
  ochre = '#ffb12e',
  plum = '#502c46',
  coral = '#ed5741',
  turq = '#3cb9b4'
export function grad(id: string, colors: string[], radial = false) {
  const tag = radial ? 'radialGradient' : 'linearGradient'
  return `<${tag} id="${id}" ${radial ? '' : 'x1="0%" x2="0%" y1="0%" y2="100%"'}>${colors.map((c, i) => `<stop offset="${i / (colors.length - 1)}" stop-color="${c.slice(0, 7)}" stop-opacity="${c.slice(7) || 1}"/>`).join('')}</${tag}>`
}
export class Timing {
  tracks: PropertyTrack[] = []
  constructor(
    readonly i: number,
    readonly n: number,
    readonly start: number,
    readonly revised: boolean,
  ) {}
  track(
    id: string,
    property: PropertyTrack['property'],
    fn: Curve,
    stride = 4,
  ) {
    const keys = []
    for (let f = 0; f < this.n + stride; f += stride) {
      const frame = Math.min(this.n, f)
      const key = { time: frame / 24, value: round(fn(frame)) }
      if (
        keys.length > 1 &&
        keys.at(-1)!.value === key.value &&
        keys.at(-2)!.value === key.value
      )
        keys.pop()
      keys.push(key)
      if (frame === this.n) break
    }
    if (
      keys.every(
        (k) =>
          k.value ===
          (['opacity', 'scaleX', 'scaleY'].includes(property) ? 1 : 0),
      )
    )
      return
    this.tracks.push({
      id: id + '-' + property,
      target: id,
      property,
      keys,
      ...(['rotation', 'scaleX', 'scaleY'].includes(property)
        ? { pivot: { kind: 'root' as const } }
        : {}),
    })
  }
  xy(id: string, fn: (f: number) => Point, stride = 4) {
    this.track(id, 'x', (f) => fn(f)[0], stride)
    this.track(id, 'y', (f) => -fn(f)[1], stride)
  }
  rot(id: string, fn: Curve, stride = 4) {
    this.track(id, 'rotation', fn, stride)
  }
  opacity(id: string, fn: Curve, stride = 3) {
    this.track(id, 'opacity', fn, stride)
  }
}
