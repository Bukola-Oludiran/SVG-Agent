import {
  emptyMotion,
  parseProject,
  type PropertyTrack,
} from '../../src/motion/core'
export const ink = '#141329',
  gold = '#ffb632',
  milk = '#fff1c1',
  mint = '#6fffea',
  pink = '#fa5e55',
  navy = '#242140',
  teal = '#0d9295',
  skin = '#ac503e',
  light = '#ef8556',
  dark = '#562838'
export const P = (d: string, c = ink, s = '', w = 3, id = '') =>
  `<path ${id ? 'id="' + id + '" ' : ''}fill="${c}" d="${d}" ${s ? 'stroke="' + s + '" stroke-width="' + w + '"' : ''}/>`
export const L = (d: string, c = ink, w = 3) => P(d, 'none', c, w)
export const E = (
  x: number,
  y: number,
  r: number,
  c = ink,
  h = r,
  s = '',
  w = 3,
) =>
  `<ellipse cx="${x}" cy="${y}" rx="${r}" ry="${h}" fill="${c}" ${s ? 'stroke="' + s + '" stroke-width="' + w + '"' : ''}/>`
export const R = (
  x: number,
  y: number,
  w: number,
  h: number,
  c = ink,
  r = 0,
  s = '',
  b = 3,
) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${c}" ${s ? 'stroke="' + s + '" stroke-width="' + b + '"' : ''}/>`
export const G = (id: string, body: string, a = '') =>
  `<g ${id ? 'id="' + id + '" data-motion-units="document"' : ''} ${a}>${body}</g>`
export const at = (x: number, y: number, body: string, s = 1, h = s, rot = 0) =>
  G(
    '',
    body,
    `transform="translate(${x} ${y}) rotate(${rot}) scale(${s} ${h})"`,
  )
export const fade = (alpha: number, body: string) =>
  G('', body, `opacity="${alpha}"`)
export const many = (n: number, cb: (i: number) => string) =>
  Array.from({ length: n }, (_, i) => cb(i)).join('')
export const star = (x: number, y: number, r: number, c = milk) =>
  at(x, y, P('M0 -12Q1 -1 10 0Q1 1 0 12Q-1 1 -10 0Q-1 -1 0 -12Z', c), r / 12)
export const grad = (id: string, a: string, b: string, end = '1') =>
  `<linearGradient id="${id}" x2="0" y2="${end}"><stop stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`
export const glow = (x: number, y: number, r: number, c = gold) =>
  `<radialGradient id="lit${x}t${y}"><stop stop-color="${c}" stop-opacity=".5"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient>` +
  E(x, y, r, `url(#lit${x}t${y})`)
export type Keys = number[][]
export class Scene {
  tracks: PropertyTrack[] = []
  constructor(
    public start: number,
    public duration: number,
  ) {}
  k(
    id: string,
    property: PropertyTrack['property'],
    points: Keys,
    pivot?: number[],
    ease: PropertyTrack['keys'][number]['ease'] = 'sine.inOut',
  ) {
    this.tracks.push({
      id: id + '-' + property,
      target: id,
      property,
      keys: points.map(([frame, v]) => ({
        time: frame! / 24,
        value: property === 'y' ? -v! : v!,
        ease,
      })),
      ...(pivot
        ? {
            pivot: {
              kind: 'point',
              space: 'document',
              x: pivot[0]!,
              y: pivot[1]!,
            },
          }
        : {}),
    })
  }
  turn(id: string, x: number, y: number, k: Keys) {
    this.k(id, 'rotation', k, [x, y])
  }
  scale(id: string, x: number, y: number, k: Keys) {
    for (const p of ['scaleX', 'scaleY'] as const) this.k(id, p, k, [x, y])
  }
  move(
    id: string,
    k: Keys,
    e: PropertyTrack['keys'][number]['ease'] = 'sine.inOut',
  ) {
    for (const [j, p] of (['x', 'y'] as const).entries())
      this.k(
        id,
        p,
        k.map((v) => [v[0]!, v[j + 1]!]),
        undefined,
        e,
      )
  }
  show(id: string, k: Keys) {
    this.k(id, 'visible', k, undefined, 'hold')
  }
  project(art: string) {
    const source = `<svg xmlns="http://www.w3.org/2000/svg" width="1920" height="1080" viewBox="0 0 960 540" stroke-linecap="round" stroke-linejoin="round"><defs>${grad('sky', '#162147', '#78508b') + grad('floor', '#353454', '#13162d') + grad('bus', '#ffcf46', '#e16422') + grad('cape', '#745bd6', '#312357') + grad('visor', '#143951', '#377281') + grad('shade', '#1c8289', '#13425d') + grad('pack', '#ffb159', '#c34a36')}</defs>${art}</svg>`
    const ids = [...source.matchAll(/ id="([^"]+)"/g)].map((m) => m[1])
    if (new Set(ids).size !== ids.length)
      throw Error('duplicate ' + ids.filter((id, i) => ids.indexOf(id) !== i))
    return parseProject({
      version: 1,
      source: { kind: 'svg', text: source },
      asset: { kind: 'svg', source },
      motion: {
        ...emptyMotion(),
        previewDuration: this.duration / 24,
        tracks: this.tracks,
      },
    })
  }
}
// A tiny sign painter's alphabet. No system fonts in the pictures.
const type: Record<string, string> = {
  A: 'M0 10L3 0L6 10M1 7H5',
  B: 'M0 10V0H4Q8 2 4 5H0H4Q8 7 4 10Z',
  C: 'M6 1Q0 -3 0 5Q0 13 6 9',
  D: 'M0 0V10H2Q6 10 6 5Q6 0 2 0Z',
  E: 'M6 0H0V10H6M0 5H5',
  F: 'M6 0H0V10M0 5H5',
  G: 'M6 1Q0 -3 0 5Q0 12 6 9V5H4',
  H: 'M0 0V10M6 0V10M0 5H6',
  I: 'M3 0V10',
  J: 'M6 0V7Q5 12 0 9',
  K: 'M0 0V10M6 0L0 6M2 4L6 10',
  L: 'M0 0V10H6',
  M: 'M0 10V0L3 6L6 0V10',
  N: 'M0 10V0L6 10V0',
  O: 'M3 0Q0 0 0 5Q0 10 3 10Q6 10 6 5Q6 0 3 0',
  P: 'M0 10V0H4Q8 3 4 6H0',
  R: 'M0 10V0H4Q8 3 4 5H0M2 5L6 10',
  S: 'M6 1C0 -3 -2 4 3 5C8 6 6 13 0 9',
  T: 'M0 0H6M3 0V10',
  U: 'M0 0V7Q3 13 6 7V0',
  V: 'M0 0L3 10L6 0',
  W: 'M0 0L1 10L3 5L5 10L6 0',
  X: 'M0 0L6 10M6 0L0 10',
  Y: 'M0 0L3 5L6 0M3 5V10',
  Z: 'M0 0H6L0 10H6',
  '7': 'M0 0H6L2 10',
  '2': 'M0 1Q5 -2 6 2L0 10H6',
}
export const text = (
  str: string,
  x: number,
  y: number,
  size: number,
  c = milk,
  w = 1.8,
) =>
  at(
    x,
    y,
    many(str.length, (i) =>
      str[i] === ' ' ? '' : at(i * 9, 0, L(type[str[i]!]!, c, w)),
    ),
    size,
  )
