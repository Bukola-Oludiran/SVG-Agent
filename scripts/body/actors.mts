// Orbital Post · paper cutouts in local, y-down joint coordinates.
// Each drawing has its own pivot at (0, 0). The animator positions the
// pieces independently so a glove can turn without stretching a sleeve.
import { xmlToDocument } from '../../src/ir/xml'
import { compileToSvg } from '../../src/compile/resolve'
import { inspectSvg } from '../../src/project/artwork'
import { drawFaceView } from '../face/art.mts'

const ink = '#221932',
  navy = '#232542',
  blue = '#35446b',
  cool = '#536395'
const pearl = '#FFF9E2',
  cream = '#FFE6AA',
  amber = '#FFBB35',
  orange = '#FF772C',
  poppy = '#D53A38'
const deep = '#125871',
  ocean = '#057F90',
  lagoon = '#14B5AC',
  mint = '#77F3D4',
  ice = '#CEFFF1'
const purple = '#5C3372',
  violet = '#955396',
  wine = '#712351',
  pink = '#FF98A6'

// The square compile space converts one authoring unit to one document
// unit. Only the local art is returned. The shot owns all part transforms.
function compile(body: string, defs = '') {
  const xml = `<Document size="800">${defs ? '<Defs>' + defs + '</Defs>' : ''}<Root><Group translate="-1 1" scale=".0025 -.0025" strokeLinecap="round" strokeLinejoin="round">${body}</Group></Root></Document>`
  const { svg, warnings } = compileToSvg(xmlToDocument(xml))
  if (warnings.length) throw Error(warnings.join(', '))
  return svg
    .slice(svg.indexOf('>') + 1, svg.lastIndexOf('</svg>'))
    .replace(
      /<g id="(sol-face-[^"]+)"/g,
      '<g id="$1" data-motion-units="document"',
    )
}
const g = (body: string, attrs = '') => `<Group ${attrs}>${body}</Group>`
const group = (id: string, body: string, on = true) =>
  g(body, `id="${id}"${on ? '' : ' opacity="0"'}`)
const at = (x: number, y: number, body: string, rotation = 0, s = 1) =>
  g(body, `translate="${x} ${y}" rotate="${rotation}" scale="${s}"`)
const fill = (c: string, w: number, s = ink) =>
  `fill="${c}"${w ? ` stroke="${s}" strokeWidth="${w}"` : ''}`
const dot = (x: number, y: number, r: number, c: string, w = 0, s = ink) =>
  `<Circle center="${x} ${y}" r="${r}" ${fill(c, w, s)}/>`
const oval = (
  x: number,
  y: number,
  rx: number,
  ry: number,
  c: string,
  w = 0,
  s = ink,
) => `<Ellipse center="${x} ${y}" rx="${rx}" ry="${ry}" ${fill(c, w, s)}/>`
const box = (
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  c: string,
  t = 0,
  s = ink,
) =>
  `<Rect center="${x} ${y}" width="${w}" height="${h}" rx="${r}" ${fill(c, t, s)}/>`
const poly = (pts: string, c: string, t = 0, s = ink) =>
  `<Polygon points="${pts}" ${fill(c, t, s)}/>`
const join = (x: number, y: number) => `<M to="${x} ${y}"/>`
const line = (x: number, y: number) => `<L to="${x} ${y}"/>`
const arc = (a: number, b: number, x: number, y: number) =>
  `<Q c="${a} ${b}" to="${x} ${y}"/>`
const curve = (
  a: number,
  b: number,
  c: number,
  d: number,
  x: number,
  y: number,
) => `<C c1="${a} ${b}" c2="${c} ${d}" to="${x} ${y}"/>`
const path = (d: string, c: string, t = 0, s = ink) =>
  `<Path ${fill(c, t, s)}>${d}</Path>`
const stroke = (d: string, c = ink, t = 2) => path(d, 'none', t, c)
const seam = (pts: string, c = ink, t = 2) =>
  `<Polyline points="${pts}" ${fill('none', t, c)}/>`
const close = '<Z/>'
const sparkle = (x: number, y: number, s: number, c: string) =>
  at(
    x,
    y,
    path(
      join(0, -9) +
        arc(1, -1, 8, 0) +
        arc(1, 1, 0, 9) +
        arc(-1, 1, -8, 0) +
        arc(-1, -1, 0, -9) +
        close,
      c,
    ),
    0,
    s,
  )

// Use the original jacket, satchel and facial drawing stack. The torso is
// the costume between the legs and the near arm in the M46 display list.
function mira() {
  const view = drawFaceView('front-right')
  const { byId } = inspectSvg(
    `<svg xmlns="http://www.w3.org/2000/svg">${view.svg}</svg>`,
  )
  const head = byId.get(view.face.head)!
  const jacket = byId.get('front-right-legR')!
  const near = byId.get('front-right-armR')!
  let art = ''
  for (
    let node = jacket.nextSibling;
    node && node !== near;
    node = node.nextSibling
  )
    art += node.toString()
  if (!art) throw Error('Missing Mira jacket')
  return {
    head: `<g transform="translate(-3 -161) scale(.925)">${head.toString().replace('id="front-right-head"', 'id="mira-skull"').replaceAll('front-right-', 'mira-')}</g>`,
    torso: `<g transform="translate(-3 -249) scale(.87 .8)">${art}</g>`,
  }
}

// Four fingers on the visible face of the glove and an opposing thumb.
// Keep the blue wrist gasket under the cuff, even in the release drawing.
function glove(
  sol: boolean,
  pose: 'open' | 'grip' | 'release' | 'relax',
  far = false,
) {
  const base = sol ? (far ? '#7E507C' : '#BD5E88') : far ? '#A7B2CB' : pearl
  const shade = sol ? (far ? '#4D2F67' : wine) : far ? '#6E799C' : '#DF9C66'
  const shine = sol ? (far ? '#D290B0' : pink) : far ? '#D4DAE9' : '#FFFDF5'
  const gasket = oval(-1, 0, 8.5, 10, navy, 2.6)
  const seamColor = sol ? purple : '#915650'
  const outline = (d: string, c = base) => path(d + close, c, 2.55)
  const joint = (d: string) => stroke(d, ink, 1.8)
  let hand = ''
  if (pose === 'grip') {
    // Fingers hook across the handle. Roll the thumb over the first two
    // knuckles. The prop remains behind the glove at its (18,0) socket.
    hand =
      outline(
        join(-4, -5) +
          arc(-2, -10, 5, -10) +
          arc(10, -18, 17, -16) +
          arc(22, -15, 22, -11) +
          arc(28, -13, 30, -7) +
          arc(31, -4, 28, -3) +
          line(21, -4) +
          arc(19, -3, 20, 0) +
          line(28, 1) +
          arc(31, 3, 28, 6) +
          arc(30, 9, 25, 11) +
          arc(25, 16, 19, 16) +
          line(9, 15) +
          arc(3, 14, -3, 8) +
          arc(-6, 3, -4, -5),
      ) +
      path(
        join(0, 4) +
          arc(5, 10, 14, 10) +
          arc(20, 10, 24, 12) +
          arc(23, 15, 19, 15) +
          line(8, 14) +
          arc(3, 13, 0, 8) +
          close,
        shade,
      ) +
      path(
        join(20, -10) +
          arc(16, -2, 23, 3) +
          arc(22, 10, 26, 10) +
          arc(23, 11, 20, 12) +
          arc(15, 10, 14, 4) +
          arc(12, -4, 20, -10),
        shade,
      ) +
      joint(
        join(21, 0) + arc(16, -1, 17, 2) + arc(18, 6, 21, 5) + line(28, 5),
      ) +
      joint(join(19, 5) + arc(17, 10, 21, 11) + line(25, 11)) +
      stroke(join(22, -9) + arc(25, -10, 27, -7), shine, 1.7) +
      stroke(join(21, 2) + line(26, 3), shine, 1.25) +
      outline(
        join(4, -9) +
          arc(6, -16, 13, -16) +
          arc(19, -18, 22, -12) +
          line(22, -6) +
          arc(22, -1, 17, -1) +
          arc(14, -1, 13, -7) +
          arc(9, -3, 6, -4),
      ) +
      stroke(join(7, -11) + arc(12, -15, 17, -13), shine, 1.9) +
      stroke(join(5, -4) + arc(10, -2, 11, 3), seamColor, 1.6)
  } else if (pose === 'open') {
    hand =
      outline(
        join(-4, -6) +
          arc(1, -10, 7, -15) +
          line(10, -21) +
          curve(12, -25, 18, -23, 17, -18) +
          line(14, -10) +
          line(29, -16) +
          curve(36, -19, 40, -12, 33, -9) +
          line(23, -4) +
          line(38, -6) +
          curve(44, -7, 46, 1, 39, 2) +
          line(26, 3) +
          line(35, 5) +
          curve(41, 6, 40, 14, 33, 13) +
          line(22, 10) +
          line(26, 14) +
          curve(31, 18, 27, 24, 22, 21) +
          line(11, 15) +
          arc(5, 14, -3, 7) +
          arc(-6, 1, -4, -6),
      ) +
      path(
        join(-1, 5) +
          arc(7, 10, 15, 9) +
          line(26, 17) +
          arc(26, 21, 22, 19) +
          line(11, 14) +
          arc(4, 12, -1, 6),
        shade,
      ) +
      joint(join(14, -10) + arc(14, -6, 10, -6)) +
      joint(join(23, -4) + line(20, -3)) +
      joint(join(26, 3) + line(21, 3)) +
      joint(join(22, 10) + line(18, 8)) +
      stroke(join(6, -3) + arc(10, -3, 12, 4), seamColor, 1.8) +
      stroke(
        join(22, -10) + line(31, -13) + join(28, -2) + line(39, -3),
        shine,
        1.8,
      )
  } else if (pose === 'release') {
    hand =
      outline(
        join(-3, -7) +
          arc(4, -8, 10, -16) +
          arc(13, -22, 18, -19) +
          arc(21, -16, 16, -11) +
          line(14, -7) +
          line(30, -10) +
          curve(38, -11, 39, -3, 32, -2) +
          line(23, 0) +
          line(35, 0) +
          curve(41, 0, 41, 8, 34, 8) +
          line(24, 7) +
          arc(32, 10, 29, 15) +
          arc(27, 19, 20, 15) +
          arc(19, 19, 14, 17) +
          line(7, 14) +
          line(-4, 8) +
          arc(-6, 3, -3, -7),
      ) +
      path(
        join(0, 3) +
          arc(6, 10, 14, 9) +
          line(22, 10) +
          line(18, 16) +
          arc(11, 16, 0, 7),
        shade,
      ) +
      joint(join(14, -7) + arc(11, -1, 8, 0)) +
      joint(join(23, 0) + line(19, 1)) +
      joint(join(24, 7) + arc(19, 5, 15, 6)) +
      joint(join(20, 15) + line(15, 11)) +
      stroke(join(3, -1) + arc(8, 0, 9, 5), seamColor, 1.8) +
      stroke(
        join(20, -5) + line(31, -7) + join(25, 3) + line(35, 3),
        shine,
        1.6,
      )
  } else {
    hand =
      outline(
        join(-3, -6) +
          arc(3, -12, 11, -12) +
          line(22, -9) +
          arc(27, -6, 28, -3) +
          arc(32, 5, 28, 8) +
          arc(24, 14, 19, 13) +
          arc(11, 16, 6, 12) +
          line(-4, 6) +
          arc(-5, -1, -3, -6),
      ) +
      path(
        join(-1, 4) +
          arc(12, 11, 20, 7) +
          arc(24, 4, 28, 1) +
          arc(29, 8, 23, 10) +
          arc(14, 15, 7, 11) +
          close,
        shade,
      ) +
      joint(join(9, -10) + line(16, -5) + arc(21, 1, 24, -3) + line(22, -8)) +
      joint(
        join(12, 11) +
          arc(14, 7, 13, 4) +
          join(19, 13) +
          line(20, 6) +
          join(26, 10) +
          line(26, 5),
      ) +
      stroke(join(6, -7) + arc(9, -6, 11, -3), shine, 1.7)
  }
  return compile(gasket + hand)
}

// Segment lengths match the sockets in the performance. Broad rounded
// overlaps cover the inside of a bent elbow or knee without a mesh stretch.
function arm(sol: boolean, far: boolean) {
  const color = sol ? (far ? purple : violet) : far ? '#D54A25' : orange
  const dark = sol ? (far ? '#452651' : purple) : far ? '#AA3229' : poppy
  const light = sol ? (far ? ocean : lagoon) : far ? '#D8B079' : pearl
  const trim = sol ? (far ? '#BE7C39' : amber) : far ? '#ED8A38' : amber
  const shadow = sol ? (far ? deep : ocean) : far ? '#BB7655' : cream
  const seal =
    dot(0, 8, 10.5, sol ? amber : ocean, 2.4) +
    dot(0, 8, 7.5, navy) +
    sparkle(0, 8, 0.63, sol ? amber : pearl)
  const sleeve =
    path(
      join(-17, 0) +
        curve(-14, -24, 15, -24, 17, 0) +
        line(15, 57) +
        arc(14, 73, 0, 75) +
        arc(-15, 74, -15, 57) +
        close,
      color,
      3.3,
    ) +
    path(
      join(-15, 10) +
        line(-6, 47) +
        arc(0, 56, 14, 53) +
        arc(11, 71, 0, 72) +
        arc(-11, 70, -13, 58) +
        close,
      dark,
    ) +
    path(
      join(-17, 2) +
        curve(-16, -22, 15, -24, 17, 1) +
        line(17, 26) +
        arc(3, 31, -17, 26) +
        close,
      light,
      2.9,
    ) +
    path(
      join(-15, 2) +
        arc(-7, 25, 15, 20) +
        line(15, 25) +
        arc(-1, 29, -15, 25) +
        close,
      shadow,
    ) +
    stroke(join(-13, 32) + arc(0, 36, 14, 31), trim, 2.8) +
    stroke(join(-10, -7) + arc(-4, -14, 6, -11), sol ? mint : '#fffdf5', 2.2) +
    (far ? '' : seal)
  const forearm =
    path(
      join(-15, -1) +
        arc(-6, -13, 15, -2) +
        line(14, 29) +
        arc(18, 34, 13, 40) +
        line(11, 56) +
        arc(0, 61, -12, 56) +
        line(-15, 38) +
        arc(-20, 33, -15, 28) +
        close,
      color,
      3.2,
    ) +
    path(
      join(-13, 2) +
        line(-4, 26) +
        line(5, 31) +
        line(-5, 31) +
        arc(2, 37, 13, 35) +
        line(11, 42) +
        line(-12, 41) +
        line(-15, 33) +
        line(-11, 27) +
        close,
      dark,
    ) +
    stroke(join(-9, 27) + arc(-3, 30, 6, 29), dark, 3.2) +
    stroke(join(11, 5) + line(10, 22), sol ? pink : cream, 2.1) +
    path(
      join(-15, 39) +
        arc(-3, 43, 15, 39) +
        line(14, 56) +
        arc(0, 62, -14, 56) +
        close,
      sol ? deep : navy,
      3,
    ) +
    stroke(join(-12, 45) + arc(0, 48, 12, 45), trim, 3) +
    (far
      ? ''
      : box(0, 50, 13, 9, 2, sol ? amber : ocean, 2) +
        seam('-3 50,3 50', sol ? pearl : mint, 1.9))
  return { upperArm: compile(sleeve), forearm: compile(forearm) }
}
function leg(sol: boolean, far: boolean) {
  const color = sol ? (far ? '#442852' : purple) : far ? navy : blue
  const shade = sol ? '#381F49' : '#212040'
  const light = sol ? (far ? purple : violet) : far ? blue : cool
  const trim = sol ? amber : mint
  const bootColor = sol ? (far ? '#793549' : '#AD4353') : far ? '#203153' : blue
  const thigh =
    path(
      join(-18, -2) +
        curve(-13, -23, 14, -21, 18, -2) +
        line(15, 78) +
        arc(14, 91, -1, 93) +
        arc(-15, 93, -16, 78) +
        close,
      color,
      3.3,
    ) +
    path(
      join(-16, 3) +
        arc(-11, 42, -5, 65) +
        line(12, 72) +
        line(8, 86) +
        line(-10, 87) +
        line(-14, 76) +
        close,
      shade,
    ) +
    stroke(join(13, 14) + line(11, 64), light, 3) +
    (far
      ? ''
      : sol
        ? seam('-12 15,-10 61', amber, 2.5) + seam('-7 19,-5 49', violet, 1.8)
        : poly('-13 28,10 27,11 49,-8 52,-13 48', ocean, 2.4) +
          poly('-14 27,11 26,11 34,-2 39,-14 35', navy, 2.2) +
          seam('-8 31,-1 31', mint, 2.3))
  const shin =
    path(
      join(-15, -1) +
        arc(1, -16, 15, -1) +
        line(12, 72) +
        arc(1, 80, -11, 73) +
        close,
      color,
      3.1,
    ) +
    path(
      join(-13, 3) + line(-3, 34) + line(10, 40) + line(-10, 46) + close,
      shade,
    ) +
    path(
      join(-15, 0) +
        arc(-2, -14, 15, 0) +
        line(14, 13) +
        line(4, 19) +
        line(-10, 15) +
        close,
      sol ? deep : navy,
      2.4,
    ) +
    stroke(join(-9, 3) + arc(0, -3, 9, 3), light, 3.3) +
    path(
      join(-15, 35) + arc(0, 39, 15, 35) + line(13, 76) + line(-13, 76) + close,
      bootColor,
      3,
    ) +
    stroke(join(-10, 42) + arc(4, 45, 11, 41), sol ? amber : orange, 6) +
    stroke(join(-11, 48) + arc(-1, 51, 12, 48), trim, 2) +
    path(
      join(-13, 52) + line(-6, 55) + line(-6, 73) + line(-11, 73) + close,
      shade,
    ) +
    (far
      ? ''
      : box(3, 60, 13, 8, 1.4, sol ? wine : navy, 2.2) +
        seam('0 60,6 60', trim, 1.8))
  // Place the bottom boundary exactly at y=20 including the outsole.
  const boot =
    path(
      join(-14, -8) +
        arc(0, -12, 14, -7) +
        arc(18, -1, 29, 1) +
        curve(38, 2, 42, 9, 39, 16) +
        line(-16, 16) +
        arc(-18, 10, -14, -8) +
        close,
      bootColor,
      3.2,
    ) +
    path(
      join(15, -2) +
        line(26, 2) +
        curve(36, 1, 39, 8, 38, 11) +
        line(13, 11) +
        close,
      sol ? amber : pearl,
      2,
    ) +
    path(
      join(15, 3) + arc(23, 10, 37, 8) + line(37, 11) + line(13, 11) + close,
      sol ? orange : cream,
    ) +
    path(
      join(-16, 9) +
        line(38, 9) +
        arc(42, 9, 40, 20) +
        line(14, 20) +
        line(9, 17) +
        line(4, 20) +
        line(-16, 20) +
        arc(-19, 15, -16, 9) +
        close,
      ink,
    ) +
    seam('-12 13,36 13', sol ? amber : orange, 2.6) +
    seam('0 -4,10 1', pearl, 2.4) +
    seam('-3 1,7 5', pearl, 2.4) +
    dot(-9, 1, 3.3, trim, 1.8)
  return { thigh: compile(thigh), shin: compile(shin), boot: compile(boot) }
}

function waistcoat() {
  const neck = box(2, -102, 36, 34, 9, lagoon, 3.6)
  const body = path(
    join(-40, -69) +
      arc(-40, -105, 0, -101) +
      curve(33, -103, 42, -91, 42, -70) +
      arc(52, -43, 44, -5) +
      line(50, 10) +
      line(34, 15) +
      line(20, 2) +
      line(6, 17) +
      line(-49, 11) +
      arc(-35, -21, -40, -69) +
      close,
    purple,
    3.8,
  )
  const vest =
    path(
      join(-14, -99) +
        line(30, -95) +
        arc(48, -73, 45, -34) +
        line(43, -9) +
        line(31, -2) +
        line(24, -9) +
        line(11, -1) +
        line(-15, -12) +
        close,
      amber,
      3.2,
    ) +
    path(
      join(0, -77) +
        line(8, -12) +
        line(19, -8) +
        line(11, -4) +
        line(-13, -13) +
        line(-14, -63) +
        close,
      orange,
    ) +
    stroke(join(29, -66) + arc(30, -28, 24, -10)) +
    [0, 1, 2]
      .map((i) => dot(25 - i * 1.2, -50 + i * 14, 3.3, pearl, 1.8))
      .join('')
  const lapels =
    path(
      join(-39, -77) +
        arc(-38, -102, -16, -103) +
        line(13, -42) +
        line(-25, -66) +
        line(-14, -71) +
        line(-28, -76) +
        line(-30, -32) +
        line(3, -7) +
        line(-33, 0) +
        line(-44, -14) +
        close,
      violet,
      3,
    ) +
    seam('-23 -97,5 -52,-15 -67', pink, 2) +
    poly('35 -97,47 -78,39 -75,46 -65,31 -45', violet, 2.8)
  const cravat =
    poly('-14 -106,33 -107,36 -87,21 -70,-12 -91', pearl, 2.9) +
    path(
      join(12, -88) +
        arc(-13, -104, -9, -84) +
        curve(-14, -60, -8, -60, 10, -74) +
        line(29, -74) +
        arc(46, -56, 42, -83) +
        arc(42, -99, 26, -89) +
        close,
      poppy,
      3,
    ) +
    stroke(
      join(-5, -84) + line(10, -80) + join(27, -81) + line(38, -85),
      pink,
      2.8,
    ) +
    dot(18, -81, 11, amber, 2.6) +
    dot(18, -81, 7, ocean, 2) +
    sparkle(18, -81, 0.68, ice)
  const chain =
    stroke(join(-4, -36) + curve(10, -15, 4, -8, 26, -21), ink, 4.4) +
    stroke(join(-4, -36) + curve(10, -15, 4, -8, 26, -21), amber, 2.1) +
    dot(-3, -37, 9, amber, 2.4) +
    dot(-3, -37, 5.7, deep) +
    seam('-3 -41,-3 -37,0 -35', pearl, 1.7)
  return compile(neck + body + vest + lapels + chain + cravat)
}

// Sol's cap, feathers and watch use the dispatch office's turquoise and
// brass. The two eyes have different apertures in three-quarter view.
function sol() {
  const crest =
    path(
      join(-52, -84) +
        curve(-90, -87, -104, -112, -98, -129) +
        arc(-84, -113, -62, -120) +
        curve(-85, -125, -86, -156, -72, -163) +
        arc(-66, -146, -32, -144) +
        curve(-7, -144, 11, -133, 14, -97) +
        close,
      deep,
      4,
    ) +
    path(
      join(-89, -117) +
        arc(-81, -111, -52, -114) +
        arc(-30, -115, -28, -99) +
        arc(-72, -92, -89, -117),
      lagoon,
    ) +
    path(
      join(-72, -154) +
        curve(-65, -135, -7, -157, 6, -115) +
        arc(-24, -128, -55, -128) +
        arc(-71, -132, -72, -154),
      lagoon,
    ) +
    stroke(
      join(-66, -145) + arc(-60, -139, -39, -139) + arc(-18, -138, -11, -132),
      mint,
      4,
    )
  const skull =
    path(
      join(-67, -46) +
        curve(-72, -116, -7, -134, 47, -98) +
        curve(71, -86, 76, -61, 70, -33) +
        curve(70, -5, 37, 10, 4, 7) +
        arc(-37, 7, -56, -20) +
        line(-81, -22) +
        arc(-75, -29, -75, -38) +
        close,
      ocean,
      4.4,
    ) +
    path(
      join(-63, -64) +
        curve(-49, -114, 28, -128, 59, -79) +
        arc(78, -53, 65, -32) +
        line(47, -21) +
        line(-43, -14) +
        close,
      lagoon,
    ) +
    path(
      join(-65, -39) +
        arc(-51, -30, -43, -34) +
        curve(-51, -83, 0, -97, 20, -59) +
        curve(37, -92, 64, -78, 67, -52) +
        arc(70, -43, 67, -31) +
        curve(56, 5, 3, 17, -31, -9) +
        arc(-44, -12, -65, -39) +
        close,
      pearl,
    ) +
    path(
      join(-50, -23) +
        arc(-19, 14, 43, -1) +
        arc(11, 14, -25, 1) +
        arc(-42, -6, -50, -23),
      cream,
    ) +
    path(
      join(-69, -58) +
        arc(-84, -56, -91, -65) +
        arc(-92, -42, -68, -36) +
        line(-84, -32) +
        arc(-68, -12, -48, -31) +
        arc(-63, -36, -54, -66) +
        close,
      lagoon,
      3.4,
    ) +
    stroke(join(-82, -54) + arc(-76, -46, -68, -48), mint, 3.3) +
    oval(-31, -25, 13, 5, '#F29561') +
    oval(60, -27, 8, 4, '#F29561') +
    dot(-36, -26, 1.6, pearl) +
    dot(-30, -27, 1.6, pearl) +
    dot(-26, -23, 1.6, pearl)
  const hat = at(
    -9,
    -101,
    path(
      join(-42, -9) +
        curve(-72, -11, -73, -30, -42, -38) +
        curve(-7, -51, 33, -46, 56, -37) +
        arc(76, -28, 50, -13) +
        line(42, -4) +
        close,
      navy,
      4,
    ) +
      path(
        join(-60, -24) +
          curve(-58, -39, 23, -52, 53, -34) +
          line(46, -29) +
          arc(-8, -35, -53, -21),
        cool,
      ) +
      path(
        join(-46, -14) +
          arc(0, -33, 52, -18) +
          line(45, -1) +
          arc(0, -11, -39, 2) +
          close,
        ocean,
        3.3,
      ) +
      stroke(join(-40, -10) + arc(0, -28, 46, -15), amber, 3.2) +
      path(
        join(-32, 2) +
          arc(0, -13, 46, -3) +
          arc(72, 3, 68, 8) +
          arc(55, 12, 25, 8) +
          arc(0, 2, -32, 2) +
          close,
        ink,
        2,
      ) +
      stroke(join(6, 1) + arc(30, -1, 60, 7), violet, 3) +
      poly(
        '-20 -25,-3 -23,11 -36,21 -26,41 -27,32 -18,25 -18,19 -11,-4 -11,-9 -17',
        amber,
        2.4,
      ) +
      dot(10, -20, 13, amber, 2.7) +
      dot(10, -20, 8.5, deep, 1.8) +
      sparkle(10, -20, 0.86, pearl),
    -7,
  )
  let defs = ''
  function eye(side: 'L' | 'R', x: number, y: number, w: number) {
    const id = 'sol-face-eye' + side
    let drawings = ''
    for (let i = 0; i <= 8; i++) {
      const lid = id + '-lid-' + i,
        t = i / 8
      const upper =
        join(x - w, y - 2) +
        curve(
          x - w * 0.8,
          y - 26 + 35 * t,
          x + w * 0.76,
          y - 26 + 35 * t,
          x + w,
          y - 2,
        )
      const lower = curve(
        x + w * 0.77,
        y + 23 - 14 * t,
        x - w * 0.77,
        y + 23 - 14 * t,
        x - w,
        y - 2,
      )
      let inside = ''
      if (i < 8) {
        const clip = lid + '-clip'
        defs += `<ClipPath id="${clip}">${path(upper + lower + close, pearl)}</ClipPath>`
        const cx = x + (side === 'L' ? 2.7 : 4)
        const pupil = group(
          lid + '-pupil',
          oval(cx, y, w * 0.63, 15, deep, 2.5) +
            oval(cx, y + 2, w * 0.51, 11, lagoon) +
            oval(cx, y - 1, w * 0.43, 12, ink) +
            dot(cx - 3, y - 6, 4.7, '#ffffff') +
            dot(cx + 4, y + 4, 2, mint),
        )
        inside =
          g(box(x, y, 2 * w + 4, 50, 0, '#FFFEF6') + pupil, `clip="${clip}"`) +
          stroke(join(x + w, y - 2) + lower, ink, 2.6)
      }
      drawings += group(lid, inside + stroke(upper, ink, 4), i === 0)
    }
    return drawings
  }
  const eyes = eye('L', 50, -52, 15) + eye('R', -3, -51, 21)
  const brows =
    group(
      'sol-face-browR',
      path(
        join(-34, -80) +
          arc(-8, -87, 14, -72) +
          arc(17, -67, 11, -68) +
          arc(-4, -75, -26, -71) +
          line(-22, -76) +
          close,
        ink,
        2,
      ) + stroke(join(-22, -79) + arc(-8, -81, 1, -76), cool, 2.1),
    ) +
    group(
      'sol-face-browL',
      path(
        join(34, -76) +
          arc(50, -90, 69, -84) +
          line(62, -81) +
          line(67, -78) +
          arc(50, -79, 38, -72) +
          arc(34, -71, 34, -76),
        ink,
        2,
      ),
    )
  const frames =
    stroke(join(-37, -50) + arc(-53, 17, -30, 28), ink, 4.7) +
    stroke(join(-37, -50) + arc(-53, 17, -30, 28), amber, 2.6) +
    dot(-3, -51, 27, 'none', 7.6) +
    dot(-3, -51, 27, 'none', 3.5, amber) +
    dot(-31, -47, 4, amber, 2) +
    stroke(join(-27, -60) + arc(-24, -68, -17, -72), pearl, 2.9)
  const mandible = path(
    join(22, -25) +
      arc(38, -29, 75, -21) +
      arc(52, -15, 34, -8) +
      arc(27, -7, 22, -25) +
      close,
    orange,
    3,
  )
  const beak =
    path(
      join(18, -24) +
        arc(33, -54, 52, -40) +
        arc(83, -37, 89, -21) +
        arc(55, -27, 40, -20) +
        arc(32, -15, 18, -24) +
        close,
      amber,
      3.1,
    ) +
    path(
      join(22, -23) +
        arc(39, -26, 51, -36) +
        arc(55, -30, 78, -25) +
        arc(54, -26, 38, -21) +
        arc(29, -18, 22, -23),
      orange,
    ) +
    stroke(join(29, -34) + arc(39, -43, 46, -39), pearl, 3) +
    oval(55, -34, 3, 1.6, ink)
  const mouths =
    group('sol-face-mouth-rest', mandible + beak) +
    group(
      'sol-face-mouth-smile',
      mandible +
        path(
          join(14, -32) +
            curve(23, -16, 42, -25, 69, -21) +
            curve(39, -14, 28, -2, 14, -32),
          ink,
          2,
        ) +
        beak +
        stroke(join(13, -31) + arc(18, -23, 26, -21), ink, 3),
      false,
    ) +
    group(
      'sol-face-mouth-open',
      at(2, 6, mandible) +
        path(
          join(19, -29) +
            line(69, -18) +
            arc(45, -14, 36, -5) +
            arc(25, -3, 19, -29),
          ink,
          2,
        ) +
        oval(34, -11, 6, 3, poppy) +
        beak,
      false,
    )
  return {
    torso: waistcoat(),
    head: compile(crest + skull + hat + eyes + frames + brows + mouths, defs),
  }
}

export function actor(who: 'mira' | 'sol') {
  const client = who === 'sol',
    farArm = arm(client, true),
    farLeg = leg(client, true)
  return {
    ...(client ? sol() : mira()),
    pelvis: compile(
      path(
        join(-35, -14) +
          line(35, -14) +
          arc(45, 15, 12, 22) +
          line(-15, 22) +
          arc(-41, 13, -35, -14) +
          close,
        client ? purple : navy,
        3.4,
      ) +
        box(0, -9, 73, 14, 4, navy, 2.8) +
        box(17, -9, 17, 12, 2, amber, 2.2) +
        box(17, -9, 9, 5, 1, navy),
    ),
    ...arm(client, false),
    ...leg(client, false),
    farUpperArm: farArm.upperArm,
    farForearm: farArm.forearm,
    farThigh: farLeg.thigh,
    farShin: farLeg.shin,
    farBoot: farLeg.boot,
    open: glove(client, 'open'),
    grip: glove(client, 'grip'),
    release: glove(client, 'release'),
    relax: glove(client, 'relax'),
    farRelax: glove(client, 'relax', true),
  }
}

// Use the same MoonXML path helpers, palette and wrist pivot for the
// additional views in the spatial handoff.
export {
  compile,
  box,
  g,
  oval,
  join,
  line,
  arc,
  curve,
  path,
  stroke,
  close,
  ink,
  navy,
  pearl,
  wine,
  pink,
  glove,
}
