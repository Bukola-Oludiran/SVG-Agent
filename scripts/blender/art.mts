// Reuse the pickup robot, counter geometry, mug and joint pivots. Compile
// new set pieces in MoonXML, in the same 1280 x 720 drawing coordinates.
import { readFileSync } from 'node:fs'
import { inspectSvg } from '../../src/project/artwork'
import { stationArt } from '../body/depot.mts'
const {
  layer,
  gradient,
  rect,
  oval,
  dot,
  star,
  repeat,
  at,
  arc,
  m,
  q,
  line,
  path,
  l,
  fade,
  poly,
} = stationArt
const ink = '#153940',
  deep = '#122e38',
  white = '#fff4cb',
  gold = '#ffbb4d',
  mint = '#a7f5d6'
const r = (
  x: number,
  y: number,
  w: number,
  h: number,
  color: string,
  corner = 0,
  stroke = 0,
) => rect(x, y, w, h, color, corner, stroke, ink)
const g = (id: string, content: string) =>
  `<g id="${id}" data-motion-units="document">${content}</g>`
const glow = (x: number, y: number, size: number) =>
  repeat(6, (i) => fade(0.073, dot(x, y, size * (1 - i * 0.135), '#ffec9b')))
function vista() {
  const ridges =
    poly(
      '-220 362,100 236,265 370,467 245,570 325,721 202,813 275,1013 111,1208 295,1350 185,1500 340,1500 610,-220 610',
      '#e58458',
    ) +
    poly('896 207,1013 111,1135 226,1018 155,1002 179,972 166', '#ffce85') +
    poly(
      '-220 410,210 302,474 404,660 283,836 358,1150 243,1500 418,1500 620,-220 620',
      '#bb5950',
    )
  const clouds = repeat(11, (i) => {
    const x = -230 + i * 165,
      y = 124 + ((i * 347) % 183)
    return fade(
      0.42,
      at(
        x,
        y,
        r(-48, -6, 180, 11, white, 6) +
          r(-9, -16, 108, 14, white, 7) +
          r(9, 10, 70, 4, white, 2),
      ),
    )
  })
  const trees = repeat(105, (i) => {
    const x = i * 17 - 215,
      h = 48 + 32 * Math.sin(i * 0.167) + ((i * 71) % 39),
      y = 445 - h
    return poly(
      `${x - 23} 452,${x - 12} ${y + 35},${x - 17} ${y + 38},${x} ${y},${x + 16} ${y + 38},${x + 11} ${y + 35},${x + 24} 452`,
      '#86454a',
    )
  })
  const water =
    r(-230, 437, 1800, 165, 'url(lake)') +
    repeat(65, (i) =>
      r(
        ((i * 159) % 1700) - 210,
        440 + ((i * 29) % 108),
        20 + ((i * 103) % 113),
        3,
        i % 3 ? '#ffba73' : '#ef8859',
        2,
      ),
    )
  const birds = repeat(5, (i) =>
    at(
      513 + 64 * i,
      134 + (i % 3) * 21,
      arc(m(-14, -5) + q(-7, -6, 0, 1) + q(8, -6, 15, -5), '#8d4d43', 3),
      -9,
      i % 2 ? 0.78 : 0.52,
    ),
  )
  return layer(
    glow(890, 244, 265) +
      dot(890, 244, 172, '#fff4c4') +
      clouds +
      ridges +
      trees +
      water +
      birds,
    gradient('lake', '#ffb360', '#ffe891', '#d67b4c'),
  )
}
function lamp() {
  return layer(
    glow(0, 14, 104) +
      line('0 -225,0 -30', ink, 7) +
      r(-16, -43, 32, 35, gold, 7, 6) +
      dot(0, 13, 24, white, 5, ink) +
      path(
        m(-67, 2) +
          q(-51, -33, 0, -30) +
          q(48, -33, 67, 2) +
          l(68, 8) +
          l(-68, 8),
        '#226062',
        6,
        ink,
      ) +
      r(-71, 5, 142, 9, gold, 4, 4) +
      arc(m(-46, -6) + q(-31, -20, -13, -19), '#54a089', 4),
  )
}
function sign() {
  // The disk is 0.155 Blender units in radius. Keep all ink within r = 44.
  const logo = at(
    0,
    0,
    oval(0, 0, 13, 20, gold) +
      arc(m(1, -19) + q(-7, -9, 0, 0) + q(7, 10, -1, 20), ink, 3.6),
    35,
  )
  return layer(
    line('0 -450,0 -41', deep, 5) +
      repeat(9, (i) => dot(0, -53 - i * 32, 4, gold, 2, ink)) +
      dot(0, 0, 44, deep) +
      dot(0, 0, 39, gold) +
      dot(0, 0, 35, '#215459') +
      dot(0, 0, 30, 'none', 1.6, '#ffdd82') +
      logo +
      star(-21, -6, 5, white) +
      star(20, 8, 4, white) +
      arc(m(-23, -22) + q(-12, -33, 0, -32), white, 2),
  )
}
function counter() {
  const beans = repeat(13, (i) =>
    at(
      i < 7 ? 56 + i * 29 : 1011 + i * 15,
      572 + ((i * 31) % 35),
      oval(2, 4, 14, 7, '#c37244') +
        oval(0, 0, 13, 8, '#703636', 2, deep) +
        arc(m(-10, 1) + q(-5, -3, 0, 0) + q(4, 3, 10, 0), '#f39b57', 2),
      i * 71,
    ),
  )
  return layer(
    r(-4, 548, 1290, 180, 'url(wood)', 0, 8) +
      r(-6, 553, 1300, 6, '#ffe297') +
      repeat(28, (i) =>
        r(
          ((i * 173) % 1340) - 65,
          565 + ((i * 11) % 45),
          48 + ((i * 23) % 190),
          3,
          '#f6ab65',
          2,
        ),
      ) +
      r(-10, 621, 1300, 120, '#713839', 0, 8) +
      r(-5, 630, 1300, 8, '#ac5540') +
      repeat(19, (i) =>
        at(
          i * 72,
          688,
          poly('-35 0,0 -31,35 0,0 31', '#924338') +
            poly('-13 0,0 -12,13 0,0 12', '#f18c4c'),
        ),
      ) +
      beans,
    gradient('wood', '#ee995c', '#ffcb80'),
  )
}
function hand() {
  // Inward-facing segmented gripper. The far thumb is behind the mug.
  return layer(
    dot(876, 350, 39, ink) +
      dot(876, 350, 32, '#d06630') +
      r(843, 320, 46, 60, gold, 20) +
      repeat(3, (i) => {
        const y = 316 + 22 * i
        return (
          r(863, y, 43 + (i === 1 ? 5 : 0), 24, ink, 11) +
          r(866, y + 3, 36 + (i === 1 ? 5 : 0), 18, '#ffb944', 8) +
          r(870, y + 5, 23, 5, '#ffe684', 3)
        )
      }) +
      dot(853, 349, 6, ink) +
      dot(853, 349, 3, mint),
  )
}
export function art() {
  const text = readFileSync(
    new URL('../../examples/pickup/cafe.svg', import.meta.url),
    'utf8',
  )
  const { root, byId } = inspectSvg(text)
  const nodes = Array.from(root.childNodes).filter((n) => n.nodeType === 1)
  const span = (i: number, j: number) =>
    nodes
      .slice(i, j)
      .map((n) => n.toString())
      .join('')
  if (
    nodes.length !== 29 ||
    nodes[25] !== byId.get('upper') ||
    nodes[24] !== byId.get('mug')
  )
    throw Error('Expected the cafe pickup artwork')
  const sky = layer(
    r(0, 0, 1280, 585, 'url(dawn)'),
    gradient('dawn', '#ef815b', '#ffca76', '#fbe6b0'),
  )
  const window = layer(
    r(0, 0, 1280, 51, deep) +
      r(0, 51, 1280, 8, '#b96232') +
      r(0, 59, 1280, 4, deep) +
      repeat(2, (i) =>
        at(
          i ? 1250 : 28,
          302,
          r(-24, -302, 48, 605, '#1c484d', 3, 7) +
            r(-16, -290, 5, 594, '#396868', 2) +
            repeat(6, (j) => dot(3, -269 + 98 * j, 6, gold, 3, deep)),
        ),
      ) +
      repeat(19, (i) => dot(91 + i * 61, 25, 4, '#397072')) +
      fade(
        0.11,
        poly('31 64,224 64,56 476,31 476', white) +
          poly('260 64,299 64,60 550,23 550', white),
      ),
  )
  const closed = layer(
    [435, 554]
      .map((x) => arc(m(x - 21, 229) + q(x, 204, x + 21, 229), mint, 10))
      .join(''),
  )
  const half = layer(
    [435, 554].map((x) => r(x - 13, 218, 26, 22, mint, 10)).join(''),
  )
  const head = span(18, 19)
    .replace('id="eyes"', 'id="eyes" data-motion-units="document"')
    .replace('</g>', '</g>' + g('happy', closed) + g('lid', half))
  const upper = span(25, 26).replace(
    /<g id="hand">[\s\S]*?<\/g>/,
    g('hand', hand()),
  )
  const mug = span(24, 25).replace(
    /(<g [^>]*>)/,
    '$1' +
      layer(r(823, 431, 52, 35, gold, 16, 7) + r(838, 436, 25, 6, white, 3)),
  )
  const steam = repeat(3, (i) =>
    g(
      'steam-' + i,
      layer(arc(m(0, 0) + q(-19, -19, 0, -41) + q(19, -62, 0, -86), white, 7)),
    ),
  )
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="720" viewBox="0 0 1280 720">${sky + g('vista', vista()) + window + g('pendant', lamp()) + span(6, 10) + span(16, 18) + head + counter() + g('shade', span(23, 24)) + steam + mug + upper + span(26, 29) + g('medallion', sign())}</svg>`
}
