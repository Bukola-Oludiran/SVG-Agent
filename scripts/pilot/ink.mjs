import { emptyMotion } from '../../src/motion/core.ts'
export const ink = '#13172c',
  paper = '#fff2cc',
  gold = '#ffc45b',
  aqua = '#7affec',
  teal = '#167387',
  rose = '#fa6249'
export const rep = (n, fn) =>
  Array.from({ length: n }, (_, i) => fn(i)).join('')
export const g = (tx, s) => `<g transform="${tx}">${s}</g>`
export const at = (x, y, s, k = 1, r = 0) =>
  g(`translate(${x} ${y}) rotate(${r}) scale(${k})`, s)
export const group = (id, s) =>
  `<g id="${id}" data-motion-units="document">${s}</g>`
export const fade = (o, s) => `<g opacity="${o}">${s}</g>`
const style = (f, c, w) =>
  `fill="${f}"` + (w ? ` stroke="${c}" stroke-width="${w}"` : '')
export const p = (d, f = 'none', c = ink, w = 0) =>
  `<path d="${d}" ${style(f, c, w)}/>`
export const l = (d, c = ink, w = 4) => p(d, 'none', c, w)
export const e = (x, y, r, h, f, c = ink, w = 0) =>
  `<ellipse cx="${x}" cy="${y}" rx="${r}" ry="${h}" ${style(f, c, w)}/>`
export const dot = (x, y, r, f, c = ink, w = 0) => e(x, y, r, r, f, c, w)
export const b = (x, y, w, h, f, r = 0, c = ink, d = 0) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" ${style(f, c, d)}/>`
export const grad = (id) => 'url(#' + id + ')'
export const star = (x, y, s, c = paper) =>
  at(x, y, p('M0-20Q1-2 13 0Q1 1 0 20Q-2 1-13 0Q-2-2 0-20', c), s)
export const glow = (x, y, r) => dot(x, y, r, grad('halo'))
export function gradient(id, colors, rad = false) {
  let name = rad ? 'radialGradient' : 'linearGradient'
  return (
    `<${name} id="${id}" ${rad ? '' : 'x1="0" y1="0" x2="0" y2="1"'}>` +
    colors
      .map(
        (c, i) =>
          `<stop offset="${i / (colors.length - 1)}" stop-color="${c.split('/')[0]}" stop-opacity="${c.split('/')[1] ?? 1}"/>`,
      )
      .join('') +
    `</${name}>`
  )
}
export const defs =
  gradient('halo', ['#fff69a/.77', '#ffb337/.17', '#ff9b36/0'], true) +
  gradient('orb', ['#fffbcb', '#ffdc66', '#f17a28', '#93344a']) +
  gradient('metal', ['#7eb7b5', '#3d6376', '#243651', '#1a233a']) +
  gradient('coat', ['#ff9950', '#ed5437', '#9f3040']) +
  gradient('fur', ['#414060', '#282741', '#191a30']) +
  gradient('glass', ['#205570', '#10243b', '#111a30']) +
  gradient('sky', ['#141333', '#363774', '#a4618b', '#ff9868']) +
  gradient('squall', ['#0d142e', '#203965', '#437190', '#86aabb']) +
  gradient('water', ['#387993', '#19456b', '#142041']) +
  gradient('wood', ['#984939', '#532d38', '#2a2336']) +
  gradient('brass', ['#ffed9b', '#ffa941', '#9d4e32']) +
  gradient('mist', ['#abdee7/.6', '#7087be/0']) +
  gradient('dawn', ['#56467f', '#c96075', '#ffb55e', '#fff6b7'])
export function scene(art, tracks) {
  const source = `<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="720" viewBox="0 0 1280 720" stroke-linecap="round" stroke-linejoin="round"><defs>${defs}</defs>${art}</svg>`
  return {
    version: 1,
    source: { kind: 'svg', text: source },
    asset: { kind: 'svg', source },
    motion: { ...emptyMotion(), previewDuration: 300, tracks },
  }
}
export function animator() {
  const tracks = []
  function tr(target, property, pairs, ease = 'sine.inOut', repeat = false) {
    const keys = [
      ...new Map(
        pairs.map(([time, value]) => [Math.round(time * 2400) / 2400, value]),
      ).entries(),
    ]
      .sort((a, b) => a[0] - b[0])
      .map(([time, value]) => ({ time, value, ease }))
    tracks.push({
      id: target + '-' + property,
      target,
      property,
      keys,
      repeat,
      pivot: { kind: 'root' },
    })
  }
  function loop(id, prop, period, values, ease) {
    tr(
      id,
      prop,
      values.map((v, i) => [(period * i) / (values.length - 1), v]),
      ease,
      true,
    )
  }
  function toggle(id, spans) {
    tr(
      id,
      'visible',
      [
        [0, 0],
        ...spans.flatMap(([s, t]) => [
          [s, 1],
          [t, 0],
        ]),
      ],
      'hold',
    )
  }
  return { tr, loop, toggle, finish: (art) => scene(art, tracks) }
}
