// The bay on the night side of Aurelia. The MoonXML parent converts stage
// coordinates to the compiler grid. Each returned layer keeps its own defs.
import { xmlToDocument } from '../../src/ir/xml'
import { compileToSvg } from '../../src/compile/resolve'

const ink = '#241a39',
  navy = '#1c2247',
  blue = '#304069',
  lilac = '#797cad',
  teal = '#147f90',
  mint = '#6dffde',
  ice = '#defef0',
  paper = '#fff2d9',
  honey = '#ffc25b',
  orange = '#f7793d'
function layer(body: string, defs = '') {
  const xml = `<Document size="1000"><Defs>${defs}</Defs><Root><Group translate="-1 1" scale=".002 -.002" strokeLinecap="round" strokeLinejoin="round">${body}</Group></Root></Document>`
  const { svg, warnings } = compileToSvg(xmlToDocument(xml))
  if (warnings.length) throw Error(warnings.join(', '))
  return svg
    .slice(svg.indexOf('>') + 1, svg.lastIndexOf('</svg>'))
    .replace(
      /<g id="((?:set|box)-[^"]+)"/g,
      '<g id="$1" data-motion-units="document"',
    )
}
const repeat = (n: number, draw: (i: number) => string) =>
  Array.from({ length: n }, (_, i) => draw(i)).join('')
const group = (body: string, props = '') => `<Group ${props}>${body}</Group>`
const at = (x: number, y: number, body: string, angle = 0, scale = 1) =>
  group(body, `translate="${x} ${y}" rotate="${angle}" scale="${scale}"`)
const part = (id: string, body: string, off = false) =>
  group(body, `id="${id}"${off ? ' opacity="0"' : ''}`)
const fade = (alpha: number, body: string) => group(body, `opacity="${alpha}"`)
const both = (body: string) => body + group(body, 'scale="-1 1"')
const paint = (c: string, t: number, s: string) =>
  `fill="${c}"${t ? ` stroke="${s}" strokeWidth="${t}"` : ''}`
const rect = (
  x: number,
  y: number,
  w: number,
  h: number,
  c: string,
  r = 0,
  t = 0,
  s = ink,
) =>
  `<Rect center="${x + w / 2} ${y + h / 2}" width="${w}" height="${h}" rx="${r}" ${paint(c, t, s)}/>`
const dot = (x: number, y: number, r: number, c: string, t = 0, s = ink) =>
  `<Circle center="${x} ${y}" r="${r}" ${paint(c, t, s)}/>`
const oval = (
  x: number,
  y: number,
  rx: number,
  ry: number,
  c: string,
  t = 0,
  s = ink,
) => `<Ellipse center="${x} ${y}" rx="${rx}" ry="${ry}" ${paint(c, t, s)}/>`
const poly = (p: string, c: string, t = 0, s = ink) =>
  `<Polygon points="${p}" ${paint(c, t, s)}/>`
const line = (p: string, c: string, t = 2) =>
  `<Polyline points="${p}" ${paint('none', t, c)}/>`
const path = (p: string, c: string, t = 0, s = ink) =>
  `<Path ${paint(c, t, s)}>${p}</Path>`
const m = (x: number, y: number) => `<M to="${x} ${y}"/>`,
  l = (x: number, y: number) => `<L to="${x} ${y}"/>`
const q = (x: number, y: number, u: number, v: number) =>
  `<Q c="${x} ${y}" to="${u} ${v}"/>`
const arc = (p: string, c: string, t = 2) => path(p, 'none', t, c)
const star = (x: number, y: number, r: number, c = paper) =>
  at(
    x,
    y,
    path(
      m(0, -10) +
        q(1, -1, 8, 0) +
        q(1, 1, 0, 10) +
        q(-1, 1, -8, 0) +
        q(-1, -1, 0, -10),
      c,
    ),
    0,
    r / 10,
  )
const gradient = (id: string, ...colors: string[]) =>
  `<LinearGradient id="${id}" from="0 0" to="0 1">${colors.map((c, i) => `<Stop offset="${i / (colors.length - 1)}" color="${c}"/>`).join('')}</LinearGradient>`

// The two grip sockets sit at x = ±60 and y = 0. The central chamber stays
// clear of the hinges so the little passenger is visible between the hands.
function sprout(speech?: string) {
  const rose = '#fa6883',
    peach = '#ffc2a2'
  const gills =
    path(
      m(-11, -7) +
        q(-21, -19, -22, -11) +
        q(-22, -8, -18, -7) +
        q(-28, -8, -23, -2) +
        q(-21, 0, -18, -1) +
        q(-24, 5, -18, 6) +
        l(-10, 2) +
        '<Z/>',
      rose,
      1.9,
    ) + line('-20 -11,-14 -6', peach, 1.4)
  const gaze = oval(-7, -2, 3.5, 4.4, ink) + dot(-8, -3.5, 1.25, ice)
  const body =
    oval(0, 10, 11, 8, rose, 1.8) +
    oval(0, 11, 8, 5, peach) +
    both(gills) +
    path(
      m(0, -15) +
        q(-13, -15, -15, -4) +
        q(-18, 10, 0, 10) +
        q(18, 10, 15, -4) +
        q(13, -15, 0, -15),
      peach,
      2,
    ) +
    path(
      m(-14, 2) + q(0, 11, 14, 2) + q(11, 11, 0, 9) + q(-11, 11, -14, 2),
      rose,
    ) +
    both(
      oval(-11, 2, 2.7, 1.6, rose) +
        dot(-4, -10, 1, rose) +
        oval(-9, 11, 3.5, 3, peach, 1.5),
    ) +
    star(0, -10, 3, paper) +
    (speech ?? arc(m(-2.5, 2) + q(0, 5, 2.5, 2), ink, 1.6))
  return part(
    'box-sprout',
    body +
      part('box-awake', both(gaze)) +
      part('box-blink', both(arc(m(-10, -1) + q(-7, 2, -4, -1), ink, 2)), true),
  )
}
function cargo(speech?: string) {
  const handle =
    rect(-64, -17, 18, 34, 'none', 4, 10) +
    rect(-60, -16, 16, 32, 'none', 3, 6, honey) +
    rect(-66, -11, 12, 22, navy, 3, 2) +
    rect(-63, -9, 6, 18, teal, 2) +
    line('-63 -6,-63 6', mint, 1)
  const caps =
    rect(-52, -32, 20, 64, orange, 7, 3) +
    rect(-49, -29, 10, 57, honey, 3) +
    rect(-53, -14, 16, 28, blue, 3, 2) +
    repeat(3, (i) => rect(-49, i * 6 - 7, 8, 2.5, i === 0 ? mint : lilac, 1)) +
    rect(-53, -27, 14, 9, orange, 2, 2) +
    rect(-53, 18, 14, 9, orange, 2, 2) +
    dot(-46, -23, 2, paper) +
    dot(-46, 22, 2, paper) +
    line('-35 -17,-35 17', mint, 2)
  return (
    both(handle) +
    rect(-51, -34, 102, 68, blue, 10, 3) +
    rect(-45, -32, 90, 64, navy, 7, 1.5) +
    both(caps) +
    rect(-32, -27, 64, 54, teal, 16, 2.4) +
    rect(-29, -23, 58, 45, 'url(box-water)', 13, 2, mint) +
    dot(-22, -13, 2, ice) +
    dot(20, 10, 2, ice) +
    star(22, -14, 4, ice) +
    dot(24, -8, 1.2, paper) +
    at(0, 1, sprout(speech)) +
    arc(m(-25, -14) + q(-23, -20, -15, -20) + l(1, -20), ice, 2.3) +
    rect(-13, -35, 26, 10, blue, 3, 2) +
    part('box-beacon', rect(-9, -32, 18, 4, mint, 1.7)) +
    rect(-16, 24, 32, 11, honey, 2, 2) +
    repeat(3, (i) => star(-8 + i * 8, 29, 4, ink))
  )
}
export function parcel(speech?: string) {
  return layer(
    cargo(speech),
    gradient('box-water', '#0d3b67', '#158f9d', '#6efcd4'),
  )
}
function stool() {
  const base =
    oval(195, 467, 86, 9, '#212349') +
    oval(200, 459, 63, 8, blue, 3) +
    rect(138, 448, 124, 12, blue, 6, 3) +
    rect(162, 447, 75, 6, mint, 3) +
    poly('154 447,178 427,220 427,244 447', teal, 3) +
    line('172 443,183 433,215 433', mint, 2) +
    rect(182, 380, 36, 55, navy, 5, 4) +
    rect(189, 382, 22, 50, blue) +
    rect(192, 385, 6, 43, lilac) +
    rect(177, 404, 46, 11, orange, 4, 3) +
    line('181 408,200 408', honey, 3)
  const back =
    path(
      m(125, 364) +
        l(100, 251) +
        q(96, 237, 112, 235) +
        l(144, 235) +
        q(159, 235, 161, 250) +
        l(171, 360) +
        '<Z/>',
      blue,
      4,
    ) +
    path(
      m(145, 240) +
        q(161, 240, 161, 258) +
        l(171, 360) +
        l(148, 360) +
        l(126, 251) +
        q(125, 240, 145, 240),
      teal,
      3,
    ) +
    line('130 248,141 286', mint, 3) +
    line('118 266,130 324', navy, 6) +
    at(121, 253, star(0, 0, 9, mint), -12)
  return (
    base +
    back +
    rect(130, 369, 124, 21, blue, 7, 4) +
    rect(138, 377, 80, 5, navy, 2) +
    rect(122, 359, 142, 17, teal, 8, 3) +
    line('133 363,248 363', mint, 2) +
    dot(142, 368, 12, navy, 3) +
    dot(142, 368, 6, orange, 2) +
    dot(140, 366, 2, honey)
  )
}
export function chair() {
  return layer(stool())
}

// The sunlit rim interrupts the rear ring. Only the near arc passes in front.
function aurelia() {
  const bands =
    path(
      m(-95, -8) +
        q(-18, 13, 97, -15) +
        l(90, 40) +
        q(-20, 66, -95, 37) +
        '<Z/>',
      '#e96785',
    ) +
    arc(m(-96, -36) + q(-10, -15, 90, -36), '#ffdfa2', 12) +
    arc(m(-92, -16) + q(20, 6, 88, -19), '#fff5c2', 2) +
    arc(m(-93, 0) + q(12, 26, 95, -5), '#ff9b78', 5) +
    arc(m(-84, 27) + q(-4, 42, 97, 16), '#feac88', 6) +
    arc(m(-84, 43) + q(-8, 57, 96, 31), '#f3a080', 3) +
    path(
      m(-70, -71) + q(-110, 56, 45, 53) + l(95, 77) + l(-90, 95) + '<Z/>',
      '#bc557b',
    )
  return at(
    502,
    111,
    oval(0, 0, 153, 19, 'none', 7, '#f2c2ba') +
      oval(0, 0, 171, 24, 'none', 1.5, '#ffe3b9') +
      dot(0, 0, 77, 'url(set-orb)', 2, '#fff4be') +
      group(bands, 'clip="set-planet"') +
      arc(m(-141, 6) + q(-67, 30, 141, 9), '#ffc38e', 9) +
      arc(m(-148, 4) + q(-52, 28, 148, 5), '#fff8be', 3) +
      arc(m(-128, 16) + q(-36, 36, 134, 16), '#fff2d1', 1.2) +
      dot(-109, 12, 6, '#ff8b74', 1, paper) +
      dot(113, -34, 11, '#f08d92', 1.3, paper) +
      arc(m(107, -40) + q(112, -45, 118, -41), honey, 2),
    -19,
  )
}
function shuttle() {
  const plum = '#575185'
  const tail = poly('-155 -2,-12 -5,-7 2', ice) + poly('-81 7,-18 3,-16 7', ice)
  const hull =
    poly('-28 -11,-18 -11,-9 -3,8 -3,21 3,-19 4', plum, 1.5, navy) +
    path(
      m(-20, -2) + l(5, -4) + q(21, -8, 31, 2) + q(8, 8, -21, 6) + '<Z/>',
      paper,
      1.4,
      navy,
    ) +
    poly('10 -3,18 -3,25 0,13 0', plum) +
    poly('-3 1,-18 12,-8 12,10 2', orange, 1.4, navy) +
    rect(-26, -3, 10, 10, plum, 3, 1, navy) +
    rect(-27, -1, 4, 6, mint, 2) +
    dot(-7, 0, 1.5, orange)
  return part('set-shuttle', at(324, 165, fade(0.56, tail) + hull, -7, 0.78))
}
function tram() {
  const car = (x: number) =>
    at(
      x,
      0,
      rect(-27, -8, 61, 17, '#5b5386', 5) +
        rect(-26, -9, 59, 5, '#ffe1bc', 2) +
        repeat(5, (i) => rect(i * 10 - 22, -3, 8, 5, '#ffc08d', 1)) +
        line('-19 6,23 6', '#a57590', 2),
    )
  return part(
    'set-tram',
    at(
      690,
      269,
      car(0) +
        car(63) +
        car(126) +
        path(
          m(-25, -9) + q(-40, -9, -57, 5) + q(-53, 10, -25, 9) + '<Z/>',
          '#5b5386',
        ) +
        line('-53 2,-40 -4,-30 -4', paper, 2) +
        dot(-50, 6, 1.5, honey),
    ),
  )
}
function cityRows() {
  // Three staggered layers of towers. Keep the silhouette below both faces.
  function row(y: number, n: number, color: string, light: string) {
    return repeat(n, (i) => {
      const h = 18 + ((i * 193) % 71),
        w = 17 + ((i * 19) % 21)
      return at(
        54 + i * (853 / (n - 1)),
        y - h,
        rect(-w / 2, 0, w, h + 6, color, 2) +
          rect(-w / 4, -7, w * 0.35, 9, color) +
          (i % 3 ? '' : line('0 2,0 -23', color, 2) + dot(0, -23, 1.6, light)) +
          (i % 2 === 0 ? rect(-w / 2, 2, 2, h - 2, light) : '') +
          repeat(3, (j) => rect(1, j * 6 + 6, 5 + j * 1.4, 2.2, light)),
      )
    })
  }
  function spire(x: number, y: number, s: number) {
    return at(
      x,
      y,
      line('0 0,0 -35', '#745082', 2) +
        dot(0, -36, 2.6, paper) +
        poly('-6 0,-14 118,16 118,7 0', '#61527d') +
        oval(0, 23, 21, 5, '#855689') +
        oval(0, 20, 17, 3, '#ffc587') +
        oval(0, 9, 27, 7, '#604e7e') +
        oval(0, 6, 21, 4, '#fda088') +
        line('-3 37,-6 92', '#fdb89c', 3),
      0,
      s,
    )
  }
  return {
    distant: row(311, 39, '#cf859f', '#ffc6a0'),
    towers:
      spire(285, 204, 0.95) +
      spire(769, 184, 1.1) +
      spire(448, 222, 0.67) +
      row(334, 28, '#966893', '#edb197'),
    rail:
      rect(59, 278, 850, 7, '#645386') +
      repeat(12, (i) => rect(68 + i * 75, 284, 5, 69, '#645386')) +
      tram(),
    near: row(362, 34, '#5e5988', '#e3ae9d'),
  }
}
function starscape(overscan = 0) {
  const stars = repeat(67, (i) =>
    dot(
      70 + ((103 * i) % 790),
      17 + ((37 * i) % 159),
      0.5 + (i % 4) * 0.32,
      i % 3 ? paper : mint,
    ),
  )
  return (
    rect(-overscan, 0, 960 + 2 * overscan, 363, 'url(set-dusk)') +
    stars +
    part('set-star-a', star(300, 76, 7)) +
    part('set-star-b', star(725, 45, 8)) +
    star(157, 89, 4) +
    star(827, 180, 6) +
    star(96, 153, 7) +
    star(690, 103, 5)
  )
}
function clouds() {
  return fade(
    0.36,
    repeat(9, (i) =>
      at(
        70 + ((207 * i) % 780),
        169 + ((67 * i) % 83),
        path(
          m(-80, 1) + q(-20, -7, 15, -3) + q(61, -2, 107, 1) + '<Z/>',
          paper,
        ),
      ),
    ),
  )
}
function glare() {
  return fade(
    0.07,
    poly('77 0,176 0,73 239', ice) +
      poly('718 0,774 0,610 354,549 354', ice) +
      poly('787 0,804 0,642 354,623 354', ice),
  )
}
function view() {
  const { distant, towers, rail, near } = cityRows()
  return (
    starscape() +
    aurelia() +
    clouds() +
    shuttle() +
    distant +
    towers +
    rail +
    near +
    glare()
  )
}
function pylon() {
  // The vertical frame doubles as a service panel. Keep detail at the wings.
  return (
    rect(-8, -5, 91, 395, blue, 11, 4, ink) +
    rect(61, -6, 19, 382, nightBlue) +
    rect(44, 10, 17, 305, navy, 7, 3) +
    rect(49, 18, 6, 289, '#4ac1c0', 3) +
    line('51 24,51 217', mint, 2) +
    rect(5, -9, 22, 292, navy, 9, 3) +
    rect(12, -3, 5, 282, '#546489', 2) +
    repeat(3, (i) =>
      at(
        0,
        58 + 116 * i,
        rect(-4, -11, 85, 21, '#425582', 4, 3) +
          rect(12, -6, 35, 12, navy, 3) +
          repeat(4, (j) => dot(17 + 8 * j, 0, 2.2, j < 2 ? honey : blue)) +
          dot(67, 0, 5, navy) +
          dot(66, -1, 1.7, lilac),
      ),
    ) +
    rect(0, 316, 50, 46, navy, 4, 3) +
    repeat(4, (i) => rect(6, 323 + 9 * i, 29, 3, '#445680', 1))
  )
}
const nightBlue = '#28274c'
function frame() {
  const edge = path(
    m(-8, -7) + l(965, -7) + l(965, 379) + l(-8, 379) + '<Z/>',
    'none',
    9,
    navy,
  )
  const side =
    poly('0 0,204 0,84 96,84 259,169 351,0 351', navy, 5) +
    poly('0 0,175 0,72 82,72 272,146 354,0 354', blue, 3) +
    line('157 4,79 68', lilac, 4) +
    line('169 17,94 80', mint, 3) +
    line('94 258,174 344', '#ffb48d', 4) +
    pylon()
  const transom =
    poly('0 0,960 0,960 12,583 12,572 23,388 23,377 12,0 12', navy, 2) +
    rect(406, 5, 148, 11, blue, 5) +
    rect(413, 8, 134, 5, mint, 2) +
    repeat(2, (i) => rect(213 + 423 * i, 2, 110, 4, '#6879a5', 2))
  return (
    edge +
    side +
    group(side, 'translate="960 0" scale="-1 1"') +
    rect(73, 335, 817, 51, navy, 10, 3) +
    rect(77, 342, 807, 28, blue, 5) +
    repeat(23, (i) => rect(86 + i * 34.7, 353, 25, 5, navy, 2)) +
    line('77 337,884 337', '#f79997', 3) +
    rect(-8, 377, 980, 13, '#29365b', 0, 3, navy) +
    repeat(8, (i) => rect(30 + i * 123, 380, 44, 4, mint, 2)) +
    transom
  )
}
function floor() {
  return (
    rect(-3, 390, 966, 157, 'url(set-floor)') +
    fade(0.27, poly('328 390,626 390,784 540,118 540', '#d9b3c5')) +
    fade(
      0.25,
      repeat(11, (i) =>
        line(`${105 * i - 42} 390,${193 * i - 482} 542`, navy, 1.7),
      ) +
        line('0 415,960 415', navy, 1.4) +
        line('0 486,960 486', navy, 2),
    ) +
    repeat(8, (i) =>
      fade(
        0.25,
        poly(
          `${30 + i * 123} 390,${74 + i * 123} 390,${35 + i * 137} 420,${-18 + i * 137} 420`,
          mint,
        ),
      ),
    ) +
    fade(0.44, oval(487, 459, 408, 56, '#5f7da0')) +
    oval(487, 459, 410, 57, 'none', 2.4, '#acd2db') +
    arc(m(214, 506) + q(480, 539, 756, 506), honey, 4) +
    at(
      480,
      0,
      both(
        line('-480 502,-384 502,-348 530,-196 530', '#3e587c', 4) +
          line('-480 508,-389 508,-355 537,-236 537', '#9cc3d5', 2),
      ),
    ) +
    repeat(5, (i) =>
      at(480 + (i - 2) * 27, 504, poly('-7 0,0 -3,8 0,0 3', '#afcee0')),
    )
  )
}
const defs = {
  sky: gradient('set-dusk', '#292654', '#8874bc', '#ffad93', '#ffc991'),
  planet: gradient('set-orb', '#ffe1a2', '#ff9e6c', '#dd6085'),
  deck: gradient('set-floor', '#779dba', '#547fa2', '#24375e'),
  mask: '<ClipPath id="set-planet">' + dot(0, 0, 77, paper) + '</ClipPath>',
}
export function room() {
  return layer(
    view() + frame() + floor(),
    defs.sky + defs.planet + defs.deck + defs.mask,
  )
}

// Reuse the same MoonXML drawings on separate depth planes in the spatial shot.
export const stationArt = {
  layer,
  dot,
  oval,
  star,
  gradient,
  path,
  part,
  l,
  defs,
  starscape,
  aurelia,
  clouds,
  shuttle,
  cityRows,
  glare,
  frame,
  stool,
  rect,
  line,
  poly,
  repeat,
  fade,
  at,
  arc,
  m,
  q,
}
