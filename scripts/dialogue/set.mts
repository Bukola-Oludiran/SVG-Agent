// Orbital Post, dispatch counter. Author the MoonXML on a stage-sized grid.
// The 800-unit square gives the compiler an exact 1/400 scale. The film
// clips the result to 640 by 360, including the edges of the counter.
import { xmlToDocument } from '../../src/ir/xml'
import { compileToSvg } from '../../src/compile/resolve'

const ink = '#231933',
  night = '#1d2551',
  marine = '#17496c',
  teal = '#138c95',
  aqua = '#6feeda',
  paper = '#fff3cb',
  gold = '#ffb536',
  orange = '#ff7031',
  clay = '#a24d38'
function layer(body: string, defs = '') {
  const xml = `<Document size="800">${defs ? '<Defs>' + defs + '</Defs>' : ''}<Root><Group translate="-1 1" scale=".0025 -.0025" strokeLinecap="round" strokeLinejoin="round">${body}</Group></Root></Document>`
  const { svg, warnings } = compileToSvg(xmlToDocument(xml))
  if (warnings.length) throw Error(warnings.join(', '))
  return svg
    .slice(svg.indexOf('>') + 1, svg.lastIndexOf('</svg>'))
    .replace(
      /<g id="(pip[^"]*|set-[^"]*)"/g,
      '<g id="$1" data-motion-units="document"',
    )
}

const group = (body: string, extra = '') => `<Group ${extra}>${body}</Group>`
const part = (id: string, body: string, visible = true) =>
  group(body, `id="${id}"${visible ? '' : ' opacity="0"'}`)
const at = (x: number, y: number, body: string, rotate = 0, scale = 1) =>
  group(body, `translate="${x} ${y}" rotate="${rotate}" scale="${scale}"`)
const fade = (alpha: number, body: string) => group(body, `opacity="${alpha}"`)
const paint = (fill: string, width: number, stroke: string) =>
  `fill="${fill}"${width ? ` stroke="${stroke}" strokeWidth="${width}"` : ''}`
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
const circle = (x: number, y: number, r: number, c: string, t = 0, s = ink) =>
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
const poly = (pts: string, c: string, t = 0, s = ink) =>
  `<Polygon points="${pts}" ${paint(c, t, s)}/>`
const line = (pts: string, c: string, t = 1.5) =>
  `<Polyline points="${pts}" ${paint('none', t, c)}/>`
const path = (segments: string, c: string, t = 0, s = ink) =>
  `<Path ${paint(c, t, s)}>${segments}</Path>`
const start = (x: number, y: number) => `<M to="${x} ${y}"/>`
const to = (x: number, y: number) => `<L to="${x} ${y}"/>`
const bend = (x: number, y: number, u: number, v: number) =>
  `<Q c="${x} ${y}" to="${u} ${v}"/>`
const curve = (
  x: number,
  y: number,
  u: number,
  v: number,
  a: number,
  b: number,
) => `<C c1="${x} ${y}" c2="${u} ${v}" to="${a} ${b}"/>`
const stroke = (segments: string, c = ink, t = 2) =>
  path(segments, 'none', t, c)
const repeat = (n: number, fn: (i: number) => string) =>
  Array.from({ length: n }, (_, i) => fn(i)).join('')
const glint = (x: number, y: number, r: number, c = paper) =>
  at(
    x,
    y,
    path(
      start(0, -10) +
        bend(1, -1, 8, 0) +
        bend(1, 1, 0, 10) +
        bend(-1, 1, -8, 0) +
        bend(-1, -1, 0, -10),
      c,
    ),
    0,
    r / 10,
  )
const gradient = (id: string, top: string, bottom: string) =>
  `<LinearGradient id="${id}" from="0 0" to="0 1"><Stop offset="0" color="${top}"/><Stop offset="1" color="${bottom}"/></LinearGradient>`

// The foreground tape wraps over the top seam and tears at the edge.
function carton() {
  const ochre = '#cf7639',
    honey = '#ffc762',
    light = '#ffe190'
  return (
    // Right fold, top, broad front.
    poly('494 140,525 120,535 252,531 263,502 287,486 250', ochre, 4) +
    poly('496 159,527 143,534 250,528 261,501 278', '#b85a37') +
    poly('356 144,382 122,520 117,526 121,500 142,399 175', light, 4) +
    poly('375 136,387 126,511 122,493 137', honey) +
    line('370 133,512 128', clay, 2) +
    line('389 131,480 128', paper, 1.8) +
    path(
      start(356, 144) +
        to(499, 138) +
        to(505, 275) +
        to(502, 287) +
        to(374, 286) +
        bend(360, 287, 360, 274) +
        to(357, 201) +
        to(359, 194) +
        to(356, 186) +
        '<Z/>',
      'url(pip-kraft)',
      4,
    ) +
    poly('358 146,497 140,497 147,367 153,364 170,360 187', light) +
    poly(
      '366 242,368 271,384 279,479 277,497 271,494 220,499 161,503 275,500 285,373 284,363 279',
      ochre,
    ) +
    line('362 176,361 149,460 144', paper, 2.2) +
    line('501 140,519 126', honey, 2) +
    // Tape, including the serrated end.
    poly(
      '410 143,435 121,460 120,434 142,434 157,429 154,426 159,421 155,418 160,414 156,410 158',
      gold,
      1.7,
      clay,
    ) +
    poly('410 143,435 121,456 121,432 142', paper) +
    line('411 143,433 142', clay, 1.2) +
    line('417 140,440 123', light, 4) +
    poly(
      '414 284,412 265,417 268,421 264,426 267,428 263,435 268,437 284',
      gold,
      1.5,
      clay,
    ) +
    line('419 272,420 281', paper, 2) +
    // Ink wear and handling creases, outside the facial features.
    line('365 271,373 266,378 257', clay, 1.8) +
    line('371 267,380 269', clay, 1.1) +
    line('495 269,487 266,485 259', clay, 1.8) +
    line('499 201,495 204,497 208,487 214', ochre, 1.4) +
    line('366 176,374 181,380 181', ochre, 1.2) +
    line('367 161,378 160', honey, 2) +
    line('490 150,474 151', paper, 2) +
    line('529 252,520 260,518 267', clay, 2) +
    line('526 221,523 153', ochre, 1.5) +
    // Tilted notice, arrows pointing up the narrow face.
    poly('503 155,524 141,526 180,505 195', paper, 1.3, clay) +
    poly('506 167,509 157,514 162,512 164,513 177,509 179,509 166', orange) +
    poly('515 161,519 151,523 156,521 158,522 171,518 173,517 160', orange) +
    line('508 185,523 175', '#d54635', 3) +
    repeat(7, (i) =>
      line(
        `510 ${213 + i * 4}, 527 ${202 + i * 4}`,
        ink,
        [1.6, 1, 3, 0.8][i % 4]!,
      ),
    )
  )
}

// Each visible aperture clips both the iris and the catchlight. Its two
// curves meet at the lid seam, leaving only a stroke on full closure.
function eyes() {
  let clips = ''
  const poses = repeat(5, (i) => {
    const t = i / 4
    let opening = '',
      outlines = '',
      pupils = ''
    for (const [x, y, r] of [
      [400, 192, 21],
      [459, 191, 23],
    ] as const) {
      const begin = start(x - r, y - 2)
      const upper =
        begin +
        curve(
          x - r * 0.4,
          y - 13 + t * 22,
          x + r * 0.55,
          y - 13 + t * 22,
          x + r,
          y - 2,
        )
      const lower = curve(
        x + r * 0.55,
        y + 24 - t * 15,
        x - r * 0.4,
        y + 24 - t * 15,
        x - r,
        y - 2,
      )
      if (i === 4) {
        outlines += stroke(upper, ink, 3.7)
        continue
      }
      opening += path(upper + lower + '<Z/>', paper)
      outlines += stroke(upper + lower, ink, 2.7) + stroke(upper, ink, 4)
      const u = x - 6,
        v = y
      pupils +=
        circle(u, v, 11.3, teal, 2.5) +
        circle(u, v - 1, 8.5, ink) +
        circle(u - 3.5, v - 4.3, 3.8, '#ffffff') +
        circle(u + 5, v + 1, 1.45, aqua)
    }
    let body = ''
    if (i !== 4) {
      const id = 'pip-open-' + i
      clips += `<ClipPath id="${id}">${group(opening)}</ClipPath>`
      body = group(
        rect(370, 170, 127, 52, paper) + part('pip-pupils-' + i, pupils),
        `clip="${id}"`,
      )
    }
    return part('pip-lid-' + i, body + outlines, i === 0)
  })
  const brow = (id: string, x: number, y: number, tip: number) =>
    part(
      id,
      at(
        x,
        y,
        path(
          start(-20, 1) +
            curve(-11, -7, 3, -5, 19, -3) +
            bend(23, -1, 21, 4) +
            bend(5, 2, -18, 6) +
            bend(-24, 7, -20, 1),
          ink,
          1.3,
        ) + stroke(start(-15, 1) + bend(-7, -3, 4, -2), '#644058', 1.6),
        tip,
      ),
    )
  const details =
    oval(382, 214, 11, 4.5, '#eb8341') +
    oval(479, 212, 11, 4.5, '#eb8341') +
    stroke(start(386, 208) + bend(395, 215, 406, 212), clay, 1.8) +
    stroke(start(451, 211) + bend(462, 215, 472, 207), clay, 1.8) +
    circle(378, 212, 1.5, clay) +
    circle(384, 215, 1.3, clay) +
    circle(390, 219, 1.2, clay) +
    circle(474, 213, 1.6, clay) +
    circle(481, 210, 1.7, clay) +
    circle(486, 214, 1.2, clay) +
    stroke(
      start(426, 196) + bend(423, 204, 416, 208) + bend(422, 215, 431, 210),
      ink,
      2.2,
    ) +
    path(
      start(420, 207) + to(425, 202) + to(431, 209) + bend(424, 212, 420, 207),
      '#db6635',
    ) +
    stroke(start(427, 191) + to(427, 188), clay, 1.8)
  return {
    body:
      details +
      poses +
      brow('pip-browL', 400, 169, 13) +
      brow('pip-browR', 459, 166, -12),
    clips,
  }
}

function mouths() {
  const lip = (shape: string) => path(shape, ink, 2)
  const folds = (x: number, y: number) =>
    stroke(start(x - 2, y + 3) + bend(x - 5, y, x + 2, y - 3), clay, 2)
  const tongue = (x: number, y: number) =>
    at(
      x,
      y,
      path(start(-7, 0) + bend(-4, -7, 6, -1) + bend(1, 4, -7, 0), '#ff7149'),
    )
  const shapes = {
    rest: folds(-15, 2) + stroke(start(-16, 2) + bend(-4, -2, 16, 0), ink, 3.4),
    round: oval(0, 0, 7, 9, ink) + tongue(1, 6),
    press:
      stroke(start(-17, 0) + bend(-11, -4, 0, 0) + bend(7, 3, 15, 0), ink, 4) +
      stroke(start(-6, 5) + bend(-2, 7, 4, 6), clay, 1.8),
    teeth:
      lip(
        start(-17, 1) +
          bend(-19, -5, -11, -5) +
          to(13, -5) +
          bend(19, -4, 17, 3) +
          bend(17, 7, 11, 6) +
          to(-14, 6) +
          bend(-18, 5, -17, 1),
      ) +
      rect(-15, -3.5, 30, 8, paper, 3) +
      line('-15 0,14 0', '#cc8e64', 1) +
      line('-5 -3,-5 0,2 0,2 4', '#cc8e64', 1),
    open:
      lip(
        start(-17, -3) +
          bend(-11, -9, 7, -7) +
          bend(20, -8, 17, 2) +
          bend(14, 13, -3, 12) +
          bend(-18, 11, -17, -3),
      ) +
      path(
        start(-14, -3) +
          bend(-4, -7, 14, -5) +
          to(13, -1) +
          bend(1, -3, -13, 0),
        paper,
      ) +
      path(start(-11, 8) + bend(-5, 0, 8, 7) + bend(2, 13, -11, 8), '#fa7049'),
    frown:
      folds(-17, 3) + stroke(start(-16, 4) + bend(-5, -6, 16, 3), ink, 3.3),
    smile:
      folds(-15, -3) + stroke(start(-15, -3) + bend(0, 11, 17, -5), ink, 3.2),
  }
  return (
    at(
      429,
      228,
      Object.entries(shapes)
        .map(([name, body]) => part('pip-mouth-' + name, body, name === 'rest'))
        .join(''),
    ) + stroke(start(421, 244) + bend(428, 247, 438, 243), clay, 1.8)
  )
}

function stamps() {
  const seal = at(
    389,
    258,
    rect(-15, -9, 30, 18, paper, 2) +
      rect(-12, -7, 24, 14, marine, 2) +
      circle(-3, 0, 5.5, aqua) +
      at(-3, 0, oval(0, 0, 10.5, 2.1, 'none', 1.2, paper), -19) +
      glint(7, -3, 2.4),
    -11,
  )
  const cancel = fade(
    0.78,
    at(
      398,
      257,
      circle(0, 0, 10.5, 'none', 1.25, ink) +
        repeat(3, (i) =>
          stroke(
            start(10, i * 3 - 3) +
              bend(14, i * 3 - 6, 20, i * 3 - 4) +
              bend(24, i * 3 - 2, 28, i * 3 - 4),
            ink,
            1.15,
          ),
        ),
      2,
    ),
  )
  const label = at(
    470,
    266,
    rect(-22, -11, 44, 22, paper, 2, 1.3, clay) +
      rect(-19, -8, 14, 16, orange, 1) +
      circle(-12, -3, 3, paper) +
      poly('-18 6,-12 0,-7 6', paper) +
      line('0 -6,14 -6', ink, 2.5) +
      line('0 -1,10 -1', clay, 1.3) +
      line('0 3,18 3', clay, 1.3) +
      line('0 7,7 7', clay, 1.3),
    6,
  )
  return seal + cancel + label
}

export function parcel() {
  const eye = eyes()
  return layer(
    part(
      'pip-shadow',
      fade(0.38, oval(448, 293, 107, 9, night)) + oval(444, 288, 83, 5, night),
    ) + part('pip', carton() + stamps() + eye.body + mouths()),
    gradient('pip-kraft', '#ffd67c', '#f5a34f') + eye.clips,
  )
}

function planet() {
  const mauve = '#9272cf',
    heather = '#d697dd'
  const bands =
    rect(-56, -52, 110, 115, mauve) +
    path(
      start(-51, -52) + to(51, -52) + to(51, 2) + bend(-11, 18, -51, -6),
      heather,
    ) +
    path(
      start(-48, -29) +
        bend(-2, -15, 43, -31) +
        to(48, -14) +
        bend(3, 1, -51, -18),
      '#ffb7ad',
    ) +
    stroke(start(-46, -25) + bend(0, -8, 46, -25), paper, 3) +
    stroke(start(-51, 9) + bend(0, 23, 53, 9), heather, 5) +
    stroke(start(-51, 20) + bend(5, 30, 53, 16), '#7862be', 1.5) +
    circle(24, -14, 5, heather) +
    circle(30, -6, 1.75, heather) +
    path(
      start(-45, -45) +
        to(47, -45) +
        to(47, 45) +
        to(-45, 45) +
        to(-45, 34) +
        curve(12, 49, 46, -11, 13, -45),
      '#5f59ae',
    )
  const orbit = (c: string, t: number) =>
    stroke(start(-77, 0) + curve(-75, 15, 75, 15, 77, 0), c, t)
  return at(
    417,
    49,
    fade(0.14, circle(0, 0, 59, '#d697dd')) +
      circle(0, 0, 48, 'none', 1, '#7274bb') +
      oval(0, 0, 77, 11, 'none', 5, '#827abf') +
      oval(0, 0, 89, 15, 'none', 1.3, '#9d88ce') +
      circle(0, 0, 42, '#baa1ee', 3, '#b9b0ed') +
      group(bands, 'clip="set-disk"') +
      stroke(start(-39, -11) + bend(-29, -41, 2, -41), '#ffe4b8', 3) +
      orbit('#c89cec', 6) +
      orbit('#ffdebd', 2.2) +
      circle(-82, 6, 4.5, '#edaea9') +
      circle(-82, 4, 3, '#ffe0b1') +
      circle(-64, -25, 7, '#59b9cb') +
      stroke(start(-70, -26) + bend(-69, -31, -65, -31), aqua, 1.6),
    -19,
  )
}

function outside() {
  const blue = '#24678a',
    deep = '#275680'
  const stars = repeat(61, (i) =>
    circle(
      68 + ((i * 71) % 465),
      5 + ((i * i * 13 + i * 7) % 193),
      [0.6, 1, 1.25, 0.4][i % 4]!,
      i % 3 ? '#a1eae4' : '#9fbdf4',
    ),
  )
  const skyline = repeat(27, (i) => {
    const h = 34 + ((i * i * 17) % 39)
    return at(
      68 + i * 18,
      250 - h,
      rect(0, 0, 22, h + 4, i % 3 ? blue : deep, 3) +
        rect(4, -5, 11, 8, blue, 1) +
        repeat(3, (k) => rect(3 + k * 6, 7, 3, 2, '#4dacbe', 1)),
    )
  })
  const spire = (x: number, y: number, s: number) =>
    at(
      x,
      y,
      line('0 -30,0 84', deep, 3) +
        circle(0, -30, 2.6, '#ffbc72') +
        poly('-3 -15,3 -15,13 96,-12 96', deep) +
        oval(0, 0, 17, 5, deep) +
        oval(0, -2, 13, 3, '#5babbd') +
        oval(0, -4, 9, 4, deep) +
        oval(0, 7, 10, 3, deep) +
        repeat(3, (i) => rect(-3, 18 + i * 7, 6, 2, '#4798a9', 1)),
      0,
      s,
    )
  const ridge =
    start(34, 193) + bend(202, 121, 314, 148) + bend(462, 175, 577, 265)
  return (
    rect(0, 0, 640, 284, 'url(set-void)') +
    fade(0.35, rect(12, -86, 368, 352, 'url(set-halo)')) +
    fade(
      0.19,
      path(
        start(4, 99) +
          curve(216, -24, 381, 193, 586, 5) +
          to(596, 39) +
          curve(398, 221, 216, 6, 6, 169),
        '#54b4cb',
      ),
    ) +
    stars +
    stroke(start(47, 27) + bend(310, 187, 544, 15), '#628bc0', 1.1) +
    stroke(start(124, 58) + bend(342, 184, 584, 35), '#5b7eb5', 0.75) +
    glint(77, 115, 4.5) +
    part('set-star-a', glint(292, 40, 7, '#a7f9ed')) +
    glint(313, 108, 3.5) +
    part('set-star-b', glint(504, 69, 5.7)) +
    glint(479, 111, 4, '#b1e9fe') +
    part('set-planet', planet()) +
    stroke(ridge, '#75c3c8', 6) +
    path(ridge + to(17, 284), '#459fb2') +
    path(
      start(52, 222) + bend(321, 105, 591, 276) + to(591, 288) + to(35, 288),
      '#388ba6',
    ) +
    skyline +
    spire(298, 176, 1) +
    spire(326, 194, 0.62) +
    spire(79, 172, 0.85) +
    path(
      start(42, 248) + bend(312, 180, 565, 264) + to(620, 293) + to(10, 293),
      marine,
    ) +
    line('220 209,218 231,356 231', deep, 4)
  )
}

// The window struts and edge shelving frame the two speaking silhouettes.
function windowFrame() {
  const window =
    start(69, -23) +
    to(69, 195) +
    bend(69, 240, 114, 240) +
    to(507, 240) +
    bend(551, 240, 551, 195) +
    to(551, -23)
  return (
    rect(-20, -10, 80, 305, night) +
    rect(553, -10, 118, 305, night) +
    stroke(window, night, 32) +
    stroke(window, marine, 25) +
    stroke(window, '#368797', 11) +
    stroke(window, '#66b9b9', 2) +
    rect(65, 238, 494, 49, night, 6, 3) +
    rect(68, 240, 498, 10, '#51678b', 3) +
    line('69 241,548 241', '#87acc0', 2) +
    repeat(
      4,
      (i) =>
        rect(79 + i * 125, 256, 112, 32, '#2b4567', 7, 2, night) +
        line(`${87 + i * 125} 260,${180 + i * 125} 260`, marine, 2),
    ) +
    repeat(9, (i) => rect(229 + i * 9, 266, 5, 14, night, 2)) +
    rect(24, -21, 50, 280, '#39638a', 12, 4, night) +
    rect(535, -19, 33, 271, '#345381', 12, 4, night) +
    rect(541, -17, 13, 235, marine, 6, 2, night) +
    rect(545, -17, 5, 227, '#5fc5c8', 3) +
    repeat(
      3,
      (i) =>
        rect(533, 25 + i * 80, 28, 17, '#476388', 4, 3, night) +
        circle(547, 33 + i * 80, 3, night),
    )
  )
}

function shelving() {
  const mails = repeat(5, (i) => {
    const colors = ['#8e5366', '#906b58', '#446d7e', '#9f6654', '#3a667c']
    const c = colors[i]!
    return at(
      0,
      7 + i * 53,
      rect(-10, 0, 67, 49, night, 5, 2, night) +
        rect(-13, 7, 61, 34, c, 4, 2, night) +
        rect(12, 8, 10, 34, '#bb8968') +
        rect(29, 20, 15, 10, '#e2b591', 1) +
        line('33 23,40 23', marine, 1.3) +
        line('-1 11,40 11', '#e2b591', 1.2) +
        rect(-8, 41, 69, 10, '#416282', 2, 2, night) +
        line('1 43,56 43', '#7393ac', 2),
    )
  })
  const pneumatic =
    rect(568, -11, 78, 283, '#1b3861', 6, 3, night) +
    rect(577, -15, 52, 282, '#277596', 8, 3, night) +
    rect(582, -15, 30, 280, '#3295ac', 7) +
    group(
      part(
        'set-tube',
        rect(584, 69, 38, 85, '#c06548', 15, 3, night) +
          rect(584, 82, 38, 59, '#ffc889', 7, 2, night) +
          rect(584, 93, 38, 10, '#627692', 1, 2, night) +
          rect(584, 121, 38, 10, '#627692', 1, 2, night) +
          rect(596, 106, 14, 11, marine, 2) +
          line('598 109,603 112,608 109', paper, 1.7),
      ),
      'clip="set-chute"',
    ) +
    fade(
      0.76,
      rect(587, -18, 5, 261, '#82d4d6', 3) +
        rect(596, 40, 2, 32, '#96e5db', 1) +
        poly('580 102,627 72,627 82,580 112', '#77ddd6') +
        poly('580 116,627 86,627 90,580 120', '#77ddd6'),
    ) +
    repeat(2, (i) =>
      at(
        574,
        4 + i * 172,
        rect(-4, -2, 68, 21, marine, 4, 4, night) +
          rect(-2, 0, 62, 10, '#6388a1', 3) +
          rect(6, 4, 19, 4, '#a6cad3', 2) +
          circle(51, 8, 4, night) +
          circle(51, 7, 2, '#e99e69'),
      ),
    ) +
    rect(564, 218, 90, 66, '#314973', 6, 3, night) +
    rect(570, 224, 82, 20, night, 4) +
    repeat(5, (i) =>
      rect(577 + i * 12, 228, 8, 6, i < 3 ? aqua : '#2b708c', 2),
    ) +
    rect(569, 255, 81, 22, marine, 5, 2, night)
  return mails + pneumatic
}
export function room() {
  return layer(
    part('set-station', outside() + windowFrame() + shelving()),
    gradient('set-void', '#191d4f', '#3792b3') +
      `<RadialGradient id="set-halo" center=".5 .5" r=".5"><Stop offset="0" color="#4dccde"/><Stop offset=".58" color="#4dccde" opacity=".75"/><Stop offset="1" color="#4dccde" opacity="0"/></RadialGradient><ClipPath id="set-chute">${rect(579, 0, 48, 220, paper)}</ClipPath><ClipPath id="set-disk">${circle(0, 0, 42, paper)}</ClipPath>`,
  )
}

function letters() {
  const one = (color: string) =>
    rect(-51, -15, 102, 30, color, 3, 2.3) +
    line('-49 14,-13 -3', clay, 1.8) +
    line('49 14,12 -3', clay, 1.8) +
    poly('-49 -14,49 -14,2 4,-5 4', paper, 2, clay) +
    repeat(10, (i) =>
      poly(
        `${-48 + i * 10} 13,${-44 + i * 10} 13,${-42 + i * 10} 10,${-46 + i * 10} 10`,
        i % 2 ? marine : orange,
      ),
    ) +
    circle(0, 3, 5, orange, 1.2, clay) +
    oval(0, 2, 3.5, 1.5, gold)
  return (
    fade(0.3, oval(49, 319, 66, 5, night)) +
    at(47, 302, one('#ff9167'), 4) +
    at(50, 299, one('#ffb264'), -6)
  )
}

function stamper() {
  const base =
    oval(597, 311, 44, 7, marine) +
    rect(561, 294, 75, 18, ink, 6) +
    rect(563, 291, 71, 13, '#985037', 5, 2.5) +
    rect(567, 292, 62, 7, '#e7954d', 3) +
    line('576 294,600 294', paper, 2)
  const grip =
    path(
      start(583, 291) +
        bend(596, 269, 584, 262) +
        curve(568, 252, 577, 231, 598, 233) +
        curve(619, 233, 628, 252, 612, 262) +
        bend(602, 268, 614, 291) +
        '<Z/>',
      '#bf3d3b',
      3.3,
    ) +
    path(
      start(585, 258) +
        bend(570, 239, 594, 235) +
        bend(624, 234, 612, 253) +
        bend(595, 251, 594, 276),
      orange,
    ) +
    stroke(start(583, 247) + bend(586, 240, 594, 240), paper, 3.2) +
    rect(588, 266, 22, 9, gold, 3, 2.6) +
    line('592 269,602 269', paper, 2)
  return part('set-stamp', base + grip)
}

export function counter() {
  return layer(
    part(
      'set-counter',
      rect(-9, 283, 661, 80, marine, 3, 3, night) +
        rect(-9, 286, 661, 40, 'url(set-top)') +
        line('-8 287,654 287', paper, 2.2) +
        line('47 287,2 326', teal, 2) +
        line('574 287,626 326', teal, 2) +
        line('119 298,327 298', '#6bc0bf', 1.7) +
        line('225 305,293 305', '#5aacb3', 1.7) +
        rect(-4, 324, 650, 50, '#213456', 2, 3, night) +
        rect(-4, 327, 650, 10, '#4e7c93') +
        line('-4 327,646 327', '#8ad3d0', 2) +
        rect(-5, 340, 650, 22, '#26395c', 0, 3, night) +
        repeat(2, (i) =>
          at(
            i * 584,
            344,
            rect(-8, 0, 80, 19, marine, 3, 2, night) +
              repeat(4, (j) =>
                poly(
                  `${j * 19} 2,${10 + j * 19} 2,${2 + j * 19} 16,${-8 + j * 19} 16`,
                  gold,
                ),
              ),
          ),
        ) +
        letters() +
        stamper(),
    ),
    gradient('set-top', '#4eb1b5', '#237890'),
  )
}
